<!-- 物流追踪 -->
<template>
  <s-layout title="物流追踪">
    <view class="log-wrap">
      <view v-if="state.info.subOrders?.length > 1" class="parcel-options">
        <button v-for="(parcel, index) in state.info.subOrders" :key="parcel.id"
          class="ss-reset-button parcel-option" :class="{ active: selectedParcel?.id === parcel.id }"
          @tap="selectParcel(parcel)">包裹 {{ index + 1 }}{{ parcel.senderCity ? ' · ' + parcel.senderCity : '' }}</button>
      </view>
      <!-- 商品信息 -->
      <view class="log-card ss-flex ss-m-20 ss-r-10" v-if="state.info.id">
        <uni-swiper-dot v-if="goodsImages.length" :info="goodsImages" :current="state.current" mode="round">
          <swiper class="swiper-box">
            <swiper-item v-for="(item, index) in goodsImages" :key="index">
              <image class="log-card-img" :src="sheep.$url.cdn(item.picUrl)" />
            </swiper-item>
          </swiper>
        </uni-swiper-dot>
        <view class="log-card-msg">
          <view v-if="selectedParcel?.senderCity" class="ss-m-b-8">{{ selectedParcel.senderCity }}发货</view>
          <view v-if="selectedParcel" class="ss-m-b-8">{{ parcelNames }}</view>
          <view class="ss-m-b-8">快递单号：{{ shipment.logisticsNo || '待发货' }}</view>
          <view v-if="shipment.logisticsName">快递公司：{{ shipment.logisticsName }}</view>
        </view>
      </view>

      <!-- 物流轨迹 -->
      <view class="log-content ss-m-20 ss-r-10">
        <view
          v-if="state.trackStatus === 'loading'"
          class="track-state ss-flex-col ss-col-center ss-row-center"
        >
          <uni-load-more status="loading" />
          <text class="track-state-text">物流信息加载中</text>
        </view>
        <view
          v-else-if="state.trackStatus === 'empty'"
          class="track-state ss-flex-col ss-col-center ss-row-center"
        >
          <image
            class="track-state-image"
            :src="sheep.$url.static('/static/data-empty.png')"
            mode="widthFix"
          />
          <text class="track-state-title">暂无物流轨迹</text>
          <text class="track-state-text">快递揽收后，物流信息会同步显示在这里</text>
        </view>
        <view
          v-else-if="state.trackStatus === 'error'"
          class="track-state ss-flex-col ss-col-center ss-row-center"
        >
          <image
            class="track-state-image"
            :src="sheep.$url.static('/static/internet-empty.png')"
            mode="widthFix"
          />
          <text class="track-state-title">物流查询失败</text>
          <text class="track-state-text">{{ state.trackError }}</text>
          <button
            class="ss-reset-button retry-button ss-flex ss-col-center"
            @tap="retryExpressDetail"
          >
            <text class="cicon-refresh retry-button-icon" />
            <text>重新查询</text>
          </button>
        </view>
        <view v-else>
          <view
            class="log-content-box ss-flex"
            v-for="(item, index) in state.tracks"
            :key="item.time || index"
          >
            <view class="log-icon ss-flex-col ss-col-center ss-m-r-20">
              <text class="cicon-title" :class="{ 'activity-color': index === 0 }" />
              <view v-if="state.tracks.length - 1 !== index" class="line" />
            </view>
            <view class="log-content-msg">
              <view class="log-msg-desc ss-m-b-16">
                <highlight-number :content="item.content" @phone-click="handlePhoneClick" />
              </view>
              <view class="log-msg-date ss-m-b-40">
                {{ sheep.$helper.timeFormat(item.time, 'yyyy-mm-dd hh:MM:ss') }}
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import { computed, reactive } from 'vue';
  import OrderApi from '@/sheep/api/trade/order';
  import HighlightNumber from '../components/HighlightNumberText.vue';
  import { createExpressTrackLoader, loadOrderInfo } from '@/sheep/helper/orderLogistics.mjs';

  const state = reactive({
    orderId: undefined,
    subOrderId: undefined,
    info: {},
    tracks: [],
    trackStatus: 'loading',
    trackError: '',
  });

  const selectedParcel = computed(() =>
    (state.info.subOrders || []).find(
      (parcel) => String(parcel.id) === String(state.subOrderId),
    ),
  );
  const shipment = computed(() => selectedParcel.value || state.info);
  const parcelItems = computed(() => (state.info.items || []).filter((item) =>
    !state.subOrderId || String(item.subOrderId) === String(state.subOrderId),
  ));
  const goodsImages = computed(() => parcelItems.value.filter((item) => item.picUrl));
  const parcelNames = computed(() => parcelItems.value.map((item) => item.spuName).join('、'));

  const loadExpressTracks = createExpressTrackLoader({
    getOrderExpressTrackList: (id, subOrderId) =>
      OrderApi.getOrderExpressTrackList(id, subOrderId),
    onStateChange: ({ status, tracks, message }) => {
      state.trackStatus = status;
      state.tracks = tracks;
      state.trackError = message;
    },
  });

  async function getExpressDetail(id, subOrderId) {
    await loadExpressTracks(id, subOrderId);
  }

  function retryExpressDetail() {
    getExpressDetail(state.orderId, state.subOrderId);
  }

  function selectParcel(parcel) {
    state.subOrderId = parcel.id;
    getExpressDetail(state.orderId, state.subOrderId);
  }

  async function getOrderDetail(id) {
    state.info = await loadOrderInfo(
      (orderId) => OrderApi.getOrderDetail(orderId, undefined, { showError: false }),
      id,
    );
    if (!state.subOrderId) {
      const parcels = state.info.subOrders || [];
      if (parcels.length) selectParcel(parcels.find((parcel) => parcel.logisticsNo) || parcels[0]);
      else getExpressDetail(state.orderId);
    }
  }

  onLoad((options) => {
    state.orderId = options.id;
    state.subOrderId = options.subOrderId;
    if (state.subOrderId) getExpressDetail(state.orderId, state.subOrderId);
    getOrderDetail(state.orderId);
  });

  function handlePhoneClick(data) {
    handleClick(data);
  }

  function handleClick(data) {
    const phoneNumber = data.phoneNumber;

    if (!phoneNumber) return;

    // 获取当前平台
    const platform = uni.getSystemInfoSync().platform.toLowerCase();

    if (platform === 'devtools') {
      uni.showToast({ title: '真机才可拨打电话', icon: 'none' });
      handleCopy(phoneNumber);
      return;
    }

    if (platform === 'wechat') {
      uni.showToast({ title: '请手动拨打', icon: 'none' });
      handleCopy(phoneNumber);
      return;
    }

    uni.makePhoneCall({
      phoneNumber: phoneNumber,
      success: () => {
        console.log('拨打电话成功');
      },
      fail: (err) => {
        console.error('拨打电话失败', err);
        uni.showToast({ title: '拨号失败，请手动拨打', icon: 'none' });
        handleCopy(phoneNumber);
      },
    });
  }
  function handleCopy(text) {
    uni.setClipboardData({
      data: text,
      success: () => {
        uni.showToast({ title: '已复制到剪贴板', icon: 'success' });
      },
      fail: () => {
        uni.showToast({ title: '复制失败', icon: 'none' });
      },
    });
  }
</script>

<style lang="scss" scoped>
  .parcel-options { display: flex; flex-wrap: wrap; gap: 12rpx; margin: 16rpx 0; }
  .parcel-option { padding: 12rpx 20rpx; color: #555; background: #fff; border-radius: 12rpx; }
  .parcel-option.active { color: var(--ui-BG-Main); font-weight: 600; }
  .highlight {
    color: red; /* 高亮颜色 */
    font-weight: bold;
  }

  .swiper-box {
    width: 200rpx;
    height: 200rpx;
  }

  .log-card {
    border-top: 2rpx solid rgba(#dfdfdf, 0.5);
    padding: 20rpx;
    background: #fff;
    margin-bottom: 20rpx;

    .log-card-img {
      width: 200rpx;
      height: 200rpx;
      margin-right: 20rpx;
    }

    .log-card-msg {
      font-size: 28rpx;
      font-weight: 500;
      width: 490rpx;
      color: #333333;

      .warning-color {
        color: #999;
      }
    }
  }

  .log-content {
    box-sizing: border-box;
    min-height: 260rpx;
    padding: 34rpx 20rpx 0rpx 20rpx;
    background: #fff;

    .track-state {
      box-sizing: border-box;
      min-height: 226rpx;
      padding: 24rpx 20rpx 44rpx;
      text-align: center;
    }

    .track-state-image {
      width: 160rpx;
    }

    .track-state-title {
      margin-top: 12rpx;
      color: #333;
      font-size: 28rpx;
      font-weight: 500;
      line-height: 40rpx;
    }

    .track-state-text {
      margin-top: 8rpx;
      color: #888;
      font-size: 24rpx;
      line-height: 36rpx;
    }

    .retry-button {
      justify-content: center;
      width: 224rpx;
      height: 64rpx;
      margin-top: 24rpx;
      color: #333;
      font-size: 26rpx;
      border: 1rpx solid #b8b8b8;
      border-radius: 8rpx;

      .retry-button-icon {
        margin-right: 10rpx;
        font-size: 28rpx;
      }
    }

    .log-content-box {
      align-items: stretch;
    }

    .log-icon {
      height: inherit;

      .cicon-title {
        color: #ccc;
        font-size: 40rpx;
      }

      .activity-color {
        color: #f0c785;
        font-size: 40rpx;
      }

      .info-color {
        color: #ccc;
        font-size: 40rpx;
      }

      .line {
        width: 1px;
        height: 100%;
        background: #d8d8d8;
      }
    }

    .log-content-msg {
      .log-msg-title {
        font-size: 28rpx;
        font-weight: bold;
        color: #333333;
      }

      .log-msg-desc {
        font-size: 24rpx;
        font-weight: 400;
        color: #333333;
        line-height: 36rpx;
      }

      .log-msg-date {
        font-size: 24rpx;
        font-weight: 500;
        color: #000000;
      }
    }
  }
</style>
