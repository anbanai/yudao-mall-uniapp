<!-- 物流追踪 -->
<template>
  <s-layout title="物流信息" class="log-page">
    <view class="log-wrap">
      <view v-if="state.info.subOrders?.length > 1" class="parcel-options">
        <button v-for="(parcel, index) in state.info.subOrders" :key="parcel.id"
          class="ss-reset-button parcel-option" :class="{ active: selectedParcel?.id === parcel.id }"
          @tap="selectParcel(parcel)">包裹 {{ parcel.parcelIndex ?? index + 1 }}{{ parcel.senderCity ? ' · ' + parcel.senderCity : '' }}</button>
      </view>
      <!-- 商品信息 -->
      <view class="log-card" v-if="state.info.id">
        <view v-if="goodsImages.length" class="product-gallery">
          <swiper class="swiper-box">
            <swiper-item v-for="item in goodsImages" :key="item.id">
              <image class="log-card-img" :src="sheep.$url.cdn(item.picUrl)" mode="aspectFill" />
            </swiper-item>
          </swiper>
        </view>
        <view class="log-card-msg">
          <view v-if="state.info.subOrders?.length > 1 && selectedParcel?.senderCity" class="log-meta">{{ selectedParcel.senderCity }}发货</view>
          <view v-if="state.info.subOrders?.length > 1 && selectedParcel" class="log-meta">{{ parcelNames }}</view>
          <view class="log-status">{{
            shipmentStatus(shipment, state.tracks)
          }}</view>
          <view v-if="shipment.logisticsName" class="log-meta">承运来源：{{ shipment.logisticsName || '待更新' }}</view>
          <view class="log-meta log-number-row">
            <text>运单编号：{{ shipment.logisticsNo || '待更新' }}</text>
            <button
              v-if="shipment.logisticsNo"
              class="ss-reset-button log-copy-button"
              @tap="sheep.$helper.copyText(shipment.logisticsNo, '请长按物流单号选择复制')"
            >
              复制
            </button>
          </view>
        </view>
      </view>

      <view class="log-address" v-if="state.info.receiverAreaId > 0">
        <DeliverySummary :order="state.info" />
      </view>

      <!-- 物流轨迹 -->
      <view class="log-content">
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
            class="log-content-box"
            :class="{ current: index === 0 }"
            v-for="(item, index) in visibleTracks"
            :key="index"
          >
            <view class="log-icon">
              <text class="cicon-title track-dot" :class="{ 'activity-color': index === 0 }" />
            </view>
            <view class="log-content-msg">
              <view class="log-msg-desc">
                <highlight-number :content="item.content" @phone-click="handlePhoneClick" />
              </view>
              <view class="log-msg-date">
                {{ sheep.$helper.timeFormat(item.time, 'yyyy-mm-dd hh:MM:ss') }}
              </view>
            </view>
          </view>
          <button
            v-if="state.tracks.length > 2"
            class="ss-reset-button expand-track-button"
            @tap="trackExpanded = !trackExpanded"
          >
            {{ trackExpanded ? '收起' : '展开全部' }}
            <text
              class="cicon-forward track-chevron"
              :class="{ 'expand-track-button-up': trackExpanded }"
            />
          </button>
        </view>
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import { computed, reactive, ref } from 'vue';
  import OrderApi from '@/sheep/api/trade/order';
  import DeliverySummary from '../components/DeliverySummary.vue';
  import HighlightNumber from '../components/HighlightNumberText.vue';
  import { createExpressTrackLoader, loadOrderInfo, shipmentStatus } from '@/sheep/helper/orderLogistics.mjs';

  const state = reactive({
    orderId: undefined,
    subOrderId: undefined,
    info: {},
    tracks: [],
    trackStatus: 'loading',
    trackError: '',
  });
  const trackExpanded = ref(false);
  const visibleTracks = computed(() =>
    trackExpanded.value ? state.tracks : state.tracks.slice(0, 2),
  );

  const selectedParcel = computed(() =>
    (state.info.subOrders || []).find(
      (parcel) => String(parcel.id) === String(state.subOrderId),
    ),
  );
  const shipment = computed(() => selectedParcel.value || state.info);
  const parcelItems = computed(() => (state.info.items || []).filter((item) =>
    state.subOrderId === null ? item.subOrderId == null
      : !state.subOrderId || String(item.subOrderId) === String(state.subOrderId),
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
    trackExpanded.value = false;
    state.subOrderId = parcel.id;
    getExpressDetail(state.orderId, state.subOrderId);
  }

  async function getOrderDetail(id) {
    state.info = await loadOrderInfo(
      (orderId) => OrderApi.getOrderDetail(orderId, undefined, { showError: false }),
      id,
    );
    if (state.subOrderId === undefined) {
      const parcels = state.info.subOrders || [];
      if (parcels.length) selectParcel(parcels.find((parcel) => parcel.logisticsNo) || parcels[0]);
      else getExpressDetail(state.orderId);
    }
  }

  onLoad((options) => {
    state.orderId = options.id;
    state.subOrderId = String(options.legacy) === '1' ? null : options.subOrderId || undefined;
    if (state.subOrderId !== undefined) getExpressDetail(state.orderId, state.subOrderId);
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

  .log-page {
    font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif;
  }
  .log-wrap {
    background: #f7f9fa;
    min-height: calc(100vh - 44px);
  }
  .log-card {
    display: flex;
    gap: 26rpx;
    box-sizing: border-box;
    min-height: 182rpx;
    padding: 26rpx 30rpx;
    background: white;
  }
  .product-gallery {
    flex: 0 0 116rpx;
    width: 116rpx;
  }
  .swiper-box,
  .log-card-img {
    width: 116rpx;
    height: 116rpx;
    display: block;
  }
  .log-card-msg {
    flex: 1;
    min-width: 0;
  }
  .log-status {
    color: #b7353e;
    font-size: 28rpx;
    font-weight: 600;
    line-height: 36rpx;
    margin-bottom: 10rpx;
  }
  .log-meta {
    color: #999;
    font-size: 23rpx;
    line-height: 36rpx;
  }
  .log-number-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 24rpx;
  }
  .log-copy-button {
    color: #333;
    font-size: 23rpx;
    line-height: 36rpx;
  }
  .log-address {
    margin: 14rpx 0;
  }
  .log-content {
    background: #fff;
    padding: 38rpx 30rpx 30rpx;
    box-sizing: border-box;
  }
  .log-content-box {
    display: flex;
    gap: 20rpx;
    color: #999;
  }
  .log-content-box.current {
    color: #222;
  }
  .log-icon {
    position: relative;
    width: 36rpx;
    flex-shrink: 0;
    display: flex;
    justify-content: center;
  }
  .log-icon::before {
    position: absolute;
    content: '';
    top: 0;
    bottom: 0;
    width: 1px;
    background: #e4e4e4;
  }
  .current .log-icon::before {
    top: 20rpx;
  }
  .track-dot {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24rpx;
    height: 24rpx;
    margin-top: 10rpx;
    color: #ddd;
    font-size: 22rpx;
    line-height: 1;
  }
  .track-dot.activity-color {
    color: #c32f3d;
    background: white;
    width: 29rpx;
    height: 29rpx;
    margin-top: 5rpx;
    border: 2rpx solid #b3373e;
    border-radius: 50%;
    font-size: 44rpx;
  }
  .log-content-msg {
    flex: 1;
    min-width: 0;
  }
  .log-msg-desc {
    font-size: 28rpx;
    line-height: 39rpx;
    letter-spacing: 0.5rpx;
  }
  .log-msg-desc :deep(.phone-number),
  .log-msg-desc :deep(.highlight-number) {
    color: inherit;
    font-weight: inherit;
    text-decoration: none;
    white-space: nowrap;
  }
  .log-msg-date {
    font-size: 28rpx;
    line-height: 38rpx;
    margin: 16rpx 0 36rpx;
  }
  .log-content-box:last-of-type .log-msg-date {
    margin-bottom: 16rpx;
  }
  .expand-track-button {
    width: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 8rpx;
    color: #999;
    font-size: 24rpx;
    line-height: 48rpx;
  }
  .track-chevron {
    transform: rotate(90deg);
  }
  .expand-track-button-up {
    transform: rotate(-90deg);
  }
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
    font-size: 23rpx;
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
</style>
