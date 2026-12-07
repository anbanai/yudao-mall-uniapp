<template>
  <s-layout title="优惠券" :bgStyle="{ color: '#f4f4f4' }">
    <view class="coupon-tabs">
      <view
        v-for="(tab, index) in tabMaps"
        :key="tab.value"
        class="coupon-tab"
        :class="{ 'coupon-tab--active': state.currentTab === index }"
        @tap="onTabsChange(index)"
      >
        <text>{{ tab.name }}({{ state.counts[tab.value] || 0 }})</text>
        <view v-if="state.currentTab === index" class="coupon-tab-indicator" />
      </view>
    </view>

    <view v-if="state.pagination.list.length" class="coupon-list">
      <view
        v-for="item in state.pagination.list"
        :key="item.id"
        class="coupon-card"
        :class="{ 'coupon-card--inactive': item.status !== 1 }"
      >
        <view class="coupon-main">
          <view class="coupon-ticket">
            <view class="coupon-ticket-value">
              <text class="coupon-currency">{{ item.discountType === 1 ? '￥' : '' }}</text>
              <text>{{ couponValue(item) }}</text>
              <text v-if="item.discountType === 2" class="coupon-unit">折</text>
            </view>
            <view class="coupon-ticket-separator" />
            <text class="coupon-ticket-limit">满{{ yuan(item.usePrice) }}元使用</text>
          </view>
          <view class="coupon-copy">
            <view class="coupon-title-row">
              <text class="coupon-title">{{ item.name }}</text>
              <text v-if="item.status === 2" class="coupon-status">已使用</text>
              <text v-else-if="item.status === 3" class="coupon-status">已过期</text>
            </view>
            <text class="coupon-validity">
              有效期至 {{ sheep.$helper.timeFormat(item.validEndTime, 'yyyy.mm.dd hh:MM') }}
            </text>
          </view>
        </view>

        <view class="coupon-actions">
          <view class="coupon-rule-toggle" @tap="toggleRule(item.id)">
            <text>线上商城专用</text>
            <text class="coupon-rule-divider">|</text>
            <text>使用规则</text>
            <text class="coupon-rule-arrow" :class="{ 'coupon-rule-arrow--open': state.expandedCouponId === item.id }" />
          </view>
          <view class="coupon-buttons">
            <button class="coupon-code-button" @tap="openCoupon(item)">核销码</button>
            <button
              class="coupon-use-button"
              :class="{ 'coupon-use-button--disabled': item.status !== 1 }"
              :disabled="item.status !== 1"
              @tap="useCoupon(item)"
            >
              {{ item.status === 1 ? '去使用' : item.status === 2 ? '已使用' : '已过期' }}
            </button>
          </view>
        </view>

        <view v-if="state.expandedCouponId === item.id" class="coupon-rules">
          <text class="coupon-rules-title">使用说明</text>
          <text class="coupon-rules-copy">{{ item.description || fallbackDescription(item) }}</text>
        </view>
      </view>
      <uni-load-more v-if="state.pagination.total > state.pagination.list.length" :status="state.loadStatus" @tap="loadMore" />
    </view>
    <view v-else-if="!state.loading" class="coupon-empty">暂无优惠券</view>
  </s-layout>
</template>

<script setup>
  import { reactive } from 'vue';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import CouponApi from '@/sheep/api/promotion/coupon';

  const tabMaps = [
    { name: '全部', value: 'all' },
    { name: '已使用', value: 'used', status: 2 },
    { name: '未使用', value: 'unused', status: 1 },
    { name: '已过期', value: 'expired', status: 3 },
  ];

  const state = reactive({
    currentTab: 0,
    counts: { all: 0, used: 0, unused: 0, expired: 0 },
    expandedCouponId: null,
    loading: true,
    requestToken: 0,
    pagination: { list: [], total: 0, pageNo: 1, pageSize: 10 },
    loadStatus: 'more',
  });

  const activeTab = () => tabMaps[state.currentTab] || tabMaps[0];

  function couponValue(coupon) {
    return coupon.discountType === 1
      ? yuan(coupon.discountPrice)
      : Number(coupon.discountPercent || 0) / 10;
  }

  function yuan(fen = 0) {
    return (Number(fen || 0) / 100).toFixed(0);
  }

  function fallbackDescription(coupon) {
    const threshold = Number(coupon.usePrice || 0) > 0 ? `满${yuan(coupon.usePrice)}元可用，` : '';
    const discount = coupon.discountType === 1
      ? `减免${yuan(coupon.discountPrice)}元优惠券。`
      : `可享${Number(coupon.discountPercent || 0) / 10}折优惠。`;
    return `线上商城${threshold}${discount}`;
  }

  async function loadCounts() {
    const requests = tabMaps.map(async (tab) => {
      const params = { pageNo: 1, pageSize: 1 };
      if (tab.status) params.status = tab.status;
      const { code, data } = await CouponApi.getCouponPage(params);
      if (code === 0) state.counts[tab.value] = Number(data.total || 0);
    });
    await Promise.allSettled(requests);
  }

  async function loadCoupons(reset = false) {
    if (state.loading && !reset) return;
    if (reset) {
      state.pagination.list = [];
      state.pagination.total = 0;
      state.pagination.pageNo = 1;
      state.expandedCouponId = null;
    }
    state.loading = true;
    state.loadStatus = 'loading';
    const requestToken = ++state.requestToken;
    const tab = activeTab();
    const params = { pageNo: state.pagination.pageNo, pageSize: state.pagination.pageSize };
    if (tab.status) params.status = tab.status;
    try {
      const { code, data } = await CouponApi.getCouponPage(params);
      if (requestToken !== state.requestToken) return;
      if (code !== 0) return;
      state.pagination.list = [...state.pagination.list, ...(data.list || [])];
      state.pagination.total = Number(data.total || 0);
      state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
    } finally {
      if (requestToken === state.requestToken) state.loading = false;
    }
  }

  function onTabsChange(index) {
    if (state.currentTab === index) return;
    state.currentTab = index;
    void loadCoupons(true);
  }

  function loadMore() {
    if (state.loading || state.loadStatus === 'noMore') return;
    state.pagination.pageNo++;
    void loadCoupons();
  }

  function toggleRule(id) {
    state.expandedCouponId = state.expandedCouponId === id ? null : id;
  }

  function openCoupon(coupon) {
    sheep.$router.go('/pages/coupon/detail', { couponId: coupon.id });
  }

  function useCoupon(coupon) {
    if (coupon.status === 1) sheep.$router.go('/pages/index/index');
  }

  onLoad((options = {}) => {
    const tabValue = options.type === 'geted' ? 'unused'
      : options.type === 'used' ? 'used'
        : options.type === 'invalid' || options.type === 'expired' ? 'expired'
          : 'all';
    state.currentTab = Math.max(0, tabMaps.findIndex((tab) => tab.value === tabValue));
    void loadCounts();
    void loadCoupons(true);
  });

  onReachBottom(loadMore);
</script>

<style lang="scss" scoped>
  .coupon-tabs {
    display: flex;
    height: 72rpx;
    background: #fff;
  }
  .coupon-tab {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    color: #222;
    font-size: 24rpx;
  }
  .coupon-tab--active { color: #795334; }
  .coupon-tab-indicator {
    position: absolute;
    bottom: 7rpx;
    width: 60rpx;
    height: 6rpx;
    border-radius: 6rpx;
    background: #795334;
  }
  .coupon-list { padding: 20rpx 21rpx 26rpx; }
  .coupon-card {
    margin-bottom: 20rpx;
    padding: 10rpx 11rpx 0;
    overflow: hidden;
    border-radius: 20rpx;
    background: #fff;
  }
  .coupon-main { display: flex; align-items: center; min-height: 104rpx; padding-bottom: 10rpx; }
  .coupon-ticket {
    position: relative;
    display: flex;
    width: 104rpx;
    height: 104rpx;
    flex: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-radius: 16rpx;
    color: #fff;
    background: linear-gradient(135deg, #ffd080 0%, #ff9f1d 100%);
  }
  .coupon-ticket::before,
  .coupon-ticket::after {
    position: absolute;
    top: 50%;
    width: 28rpx;
    height: 28rpx;
    border-radius: 50%;
    background: #fff;
    content: '';
  }
  .coupon-ticket::before { left: -14rpx; }
  .coupon-ticket::after { right: -14rpx; }
  .coupon-ticket-value { display: flex; align-items: baseline; height: 60rpx; font-size: 54rpx; font-weight: 600; line-height: 1; }
  .coupon-currency { margin-right: 2rpx; font-size: 24rpx; font-weight: 400; }
  .coupon-unit { margin-left: 3rpx; font-size: 18rpx; font-weight: 400; }
  .coupon-ticket-separator { width: 82rpx; margin: 1rpx 0 5rpx; border-top: 2rpx dashed rgba(255, 255, 255, 0.85); }
  .coupon-ticket-limit { font-size: 17rpx; }
  .coupon-copy { min-width: 0; flex: 1; padding-left: 27rpx; }
  .coupon-title-row { display: flex; align-items: center; gap: 8rpx; }
  .coupon-title { overflow: hidden; color: #262626; font-size: 32rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .coupon-status { flex: none; color: #aaa; font-size: 22rpx; }
  .coupon-validity { display: block; margin-top: 10rpx; color: #999; font-size: 24rpx; line-height: 1.4; }
  .coupon-card--inactive .coupon-ticket { background: linear-gradient(135deg, #c9c9c9, #aaa); }
  .coupon-actions { display: flex; min-height: 47rpx; align-items: center; justify-content: space-between; border-top: 1rpx solid #eee; }
  .coupon-rule-toggle { display: flex; align-items: center; color: #999; font-size: 20rpx; white-space: nowrap; }
  .coupon-rule-divider { margin: 0 6rpx; color: #ddd; }
  .coupon-rule-arrow { width: 0; height: 0; margin-left: 6rpx; border-top: 7rpx solid #888; border-right: 5rpx solid transparent; border-left: 5rpx solid transparent; transition: transform 0.15s; }
  .coupon-rule-arrow--open { transform: rotate(180deg); }
  .coupon-buttons { display: flex; align-items: center; gap: 11rpx; }
  .coupon-buttons button { margin: 0; padding: 0 17rpx; height: 36rpx; border-radius: 23rpx; font-size: 20rpx; line-height: 36rpx; }
  .coupon-code-button { border: 1rpx solid #eee; color: #222; background: #fff; }
  .coupon-use-button { color: #fff; background: #ff9f1d; }
  .coupon-use-button--disabled { background: #ccc; }
  .coupon-rules { padding: 0 3rpx 16rpx; }
  .coupon-rules-title { display: block; margin-bottom: 8rpx; color: #292929; font-size: 24rpx; font-weight: 600; }
  .coupon-rules-copy { display: block; color: #999; font-size: 22rpx; line-height: 1.7; }
  .coupon-empty { padding: 100rpx 0; color: #999; font-size: 28rpx; text-align: center; }
</style>
