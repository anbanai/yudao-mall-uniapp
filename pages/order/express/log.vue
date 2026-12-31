<!-- 物流追踪 -->
<template>
  <s-layout title="物流信息" :navbar="state.info.id ? 'inner' : 'normal'">
    <view class="log-wrap">
      <view v-if="state.info.id && shipment" class="order-banner">
        <view
          class="status-summary"
          :style="{
            '--nav-height': sheep.$platform.navbar + 'px',
            '--order-bg': sheep.$url.css('/static/img/shop/order/order_bg.png'),
          }"
        >
          <view class="status-info">
            <view class="status-title">{{ shipmentStatus(shipment, state.tracks) }}</view>
            <view v-if="shipment.logisticsName" class="status-description">{{ shipment.logisticsName }}</view>
          </view>
          <text class="status-icon sicon-delivery" aria-hidden="true" />
        </view>
        <view class="number-row">
          <text class="number-label">运单编号</text>
          <text class="serial">{{ shipment.logisticsNo || '待更新' }}</text>
          <button
            v-if="shipment.logisticsNo"
            class="ss-reset-button number-copy _icon-copy-o"
            @tap="sheep.$helper.copyText(shipment.logisticsNo, '请长按物流单号选择复制')"
          >复制</button>
        </view>
      </view>
      <view v-if="state.info.subOrders?.length > 1" class="parcel-options">
        <button
          v-for="(parcel, index) in state.info.subOrders"
          :key="parcel.id"
          class="ss-reset-button parcel-option"
          :class="{ active: selectedParcel?.id === parcel.id }"
          @tap="selectParcel(parcel)"
        >
          包裹 {{ parcel.parcelIndex ?? index + 1 }}{{ parcel.senderCity ? ' · ' + parcel.senderCity : '' }}
        </button>
      </view>
      <view v-if="reshipments.length || state.reshipmentId" class="parcel-options">
        <button
          class="ss-reset-button parcel-option"
          :class="{ active: !state.reshipmentId }"
          @tap="selectShipment()"
        >原件</button>
        <button
          v-for="(row, index) in reshipments"
          :key="row.id"
          class="ss-reset-button parcel-option"
          :class="{ active: state.reshipmentId && shipment?.id === row.id }"
          @tap="selectShipment(row.id)"
        >补寄包裹 {{ index + 1 }}</button>
      </view>
      <DeliverySummary v-if="state.info.receiverAreaId > 0" :order="state.info" />

      <!-- 物流轨迹 -->
      <view class="order-section">
        <view class="section-title">物流轨迹</view>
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
          <view class="empty-art">
            <text v-if="!emptyImageReady" class="sicon-transport" />
            <image
              class="track-state-image"
              :src="sheep.$url.static('/static/data-empty.png')"
              mode="aspectFit"
              @load="emptyImageReady = true"
            />
          </view>
          <text class="track-state-title">暂无物流轨迹</text>
          <text class="track-state-text">快递揽收后，物流进度将在这里更新</text>
        </view>
        <view
          v-else-if="state.trackStatus === 'error'"
          class="track-state ss-flex-col ss-col-center ss-row-center"
        >
          <image
            class="track-state-image"
            :src="sheep.$url.static('/static/internet-empty.png')"
            mode="aspectFit"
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
        <view v-else class="timeline">
          <view
            class="log-content-box"
            :class="{ current: index === 0, last: index === visibleTracks.length - 1 }"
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
      <view v-if="parcelItems.length" class="order-section">
        <view class="section-title">包裹商品</view>
        <view class="parcel-goods">
          <swiper v-if="goodsImages.length" class="product-gallery">
            <swiper-item v-for="item in goodsImages" :key="item.id">
              <image class="log-card-img" :src="sheep.$url.cdn(item.picUrl)" mode="aspectFill" />
            </swiper-item>
          </swiper>
          <view class="parcel-info">
            <view>{{ parcelNames }}</view>
            <text v-if="state.info.subOrders?.length > 1 && selectedParcel?.senderCity" class="parcel-city">
              {{ selectedParcel.senderCity }}发货
            </text>
          </view>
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
  import { createExpressTrackLoader, loadOrderInfo, parcelReshipments, shipmentStatus } from '@/sheep/helper/orderLogistics.mjs';

  const state = reactive({
    orderId: undefined,
    subOrderId: undefined,
    reshipmentId: undefined,
    info: {},
    tracks: [],
    trackStatus: 'loading',
    trackError: '',
  });
  const trackExpanded = ref(false);
  const emptyImageReady = ref(false);
  const visibleTracks = computed(() =>
    trackExpanded.value ? state.tracks : state.tracks.slice(0, 2),
  );

  const selectedParcel = computed(() =>
    (state.info.subOrders || []).find(
      (parcel) => String(parcel.id) === String(state.subOrderId),
    ),
  );
  const reshipments = computed(() => parcelReshipments(state.info, state.subOrderId));
  const shipment = computed(() => state.reshipmentId
    ? reshipments.value.find((row) => String(row.id) === String(state.reshipmentId))
    : selectedParcel.value || state.info,
  );
  const parcelItems = computed(() => state.reshipmentId ? [] : (state.info.items || []).filter((item) =>
    state.subOrderId === null ? item.subOrderId == null
      : !state.subOrderId || String(item.subOrderId) === String(state.subOrderId),
  ));
  const goodsImages = computed(() => parcelItems.value.filter((item) => item.picUrl));
  const parcelNames = computed(() => parcelItems.value.map((item) => item.spuName).join('、'));

  const loadExpressTracks = createExpressTrackLoader({
    getOrderExpressTrackList: OrderApi.getOrderExpressTrackList,
    onStateChange: ({ status, tracks, message }) => {
      state.trackStatus = status;
      state.tracks = tracks;
      state.trackError = message;
    },
  });

  function retryExpressDetail() {
    loadExpressTracks(state.orderId, state.subOrderId, state.reshipmentId);
  }

  function selectShipment(reshipmentId) {
    trackExpanded.value = false;
    state.reshipmentId = reshipmentId;
    retryExpressDetail();
  }

  function selectParcel(parcel) {
    state.subOrderId = parcel.id;
    selectShipment();
  }

  async function getOrderDetail(id) {
    state.info = await loadOrderInfo(
      (orderId) => OrderApi.getOrderDetail(orderId, undefined, { showError: false }),
      id,
    );
    if (state.subOrderId === undefined) {
      const parcels = state.info.subOrders || [];
      if (parcels.length) selectParcel(parcels.find((parcel) => parcel.logisticsNo) || parcels[0]);
      else retryExpressDetail();
    }
  }

  onLoad((options) => {
    state.orderId = options.id;
    state.subOrderId = String(options.legacy) === '1' ? null : options.subOrderId || undefined;
    state.reshipmentId = options.reshipmentId || undefined;
    if (state.subOrderId !== undefined) retryExpressDetail();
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
  @import '../order-summary.scss';

  .log-wrap {
    padding-bottom: calc(16px + env(safe-area-inset-bottom));
  }
  .parcel-options {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 18px;
    background: var(--ui-BG);
  }
  .parcel-option {
    padding: 0 12px;
    line-height: 32px;
    font-size: 14px;
    color: var(--ui-TC-1);
    background: var(--ui-BG-1);
    border-radius: 6px;
    white-space: normal;
  }
  .parcel-option.active {
    background: var(--ui-BG-Main-opacity-1);
    color: var(--ui-BG-Main);
    font-weight: 600;
  }
  .parcel-goods {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 4px 0;
  }
  .product-gallery, .log-card-img {
    width: 56px;
    height: 56px;
    border-radius: 6px;
    overflow: hidden;
  }
  .parcel-info {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .parcel-city, .log-msg-date, .track-state-text {
    display: block;
    margin-top: 5px;
    color: var(--ui-TC-2);
    font-size: 13px;
    line-height: 20px;
  }
  .timeline {
    padding-top: 7px;
  }
  .log-content-box {
    display: flex;
    gap: 12px;
    color: var(--ui-TC-1);
  }
  .log-icon {
    position: relative;
    width: 18px;
    flex-shrink: 0;
    display: flex;
    justify-content: center;
  }
  .log-icon::before {
    position: absolute;
    content: '';
    top: 11px;
    bottom: -11px;
    width: 1px;
    background: var(--ui-BG-3);
  }
  .last .log-icon::before {
    display: none;
  }
  .track-dot {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: 5px;
    text-align: center;
    line-height: 12px;
    font-size: 16px;
    background: var(--ui-BG);
    color: var(--ui-TC-4);
    height: 12px;
    width: 12px;
    border-radius: 50%;
  }
  .track-dot.activity-color {
    color: var(--ui-BG-Main);
    box-shadow: 0 0 0 3px var(--ui-BG-Main-opacity-1);
    font-size: 22px;
  }
  .log-content-msg {
    min-width: 0;
    flex: 1;
    padding-bottom: 22px;
  }
  .last .log-content-msg {
    padding-bottom: 5px;
  }
  .log-msg-desc {
    line-height: 22px;
    overflow-wrap: anywhere;
  }
  .current .log-msg-desc {
    color: var(--ui-TC);
    font-weight: 600;
    font-size: 15px;
  }
  .log-msg-desc :deep(.highlight-number) {
    color: inherit;
    font-weight: inherit;
  }
  .log-msg-desc :deep(.phone-number) {
    color: var(--ui-BG-Main);
    white-space: nowrap;
    text-decoration: underline;
  }
  .expand-track-button {
    width: 100%;
    border-radius: 0;
    gap: 6px;
    color: var(--ui-TC-1);
    font-size: 13px;
    line-height: 38px;
    border-top: 1px solid var(--ui-BG-2);
    margin-top: 10px;
  }
  .track-chevron {
    transform: rotate(90deg);
  }
  .expand-track-button-up {
    transform: rotate(-90deg);
  }
  .track-state {
    padding: 10px 0 22px;
    text-align: center;
  }
  .empty-art, .track-state-image {
    width: 82px;
    height: 60px;
  }
  .empty-art {
    position: relative;
  }
  .sicon-transport {
    position: absolute;
    left: 14px;
    top: 3px;
    width: 54px;
    line-height: 54px;
    font-size: 28px;
    color: var(--ui-BG-Main);
    background: var(--ui-BG-Main-opacity-1);
    border-radius: 50%;
  }
  .track-state-title {
    margin-top: 8px;
    font-size: 15px;
    font-weight: 500;
  }
  .retry-button {
    gap: 6px;
    margin-top: 14px;
    padding: 0 18px;
    color: var(--ui-BG-Main);
    font-size: 14px;
    line-height: 34px;
    border: 1px solid var(--ui-BG-Main-opacity-4);
    border-radius: 20px;
  }
</style>
