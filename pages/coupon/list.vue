<template>
  <s-layout :title="state.couponId ? '优惠券适用商品' : '优惠券'" navbar="none" :bgStyle="{ color: '#f4f4f4' }">
    <s-redemption-navbar :title="state.couponId ? '优惠券适用商品' : '优惠券'" />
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
            <view v-if="item.couponType === 2" class="coupon-ticket-value coupon-ticket-exchange">兑换券</view>
            <view v-else class="coupon-ticket-value">
              <text v-if="item.discountType === 1" class="coupon-currency">¥</text>
              <text class="coupon-number" :style="amountStyle(item)">{{ couponValue(item) }}</text>
              <text v-if="item.discountType === 2" class="coupon-unit">折</text>
            </view>
            <view class="coupon-ticket-separator" />
            <text class="coupon-ticket-limit">{{ item.usePrice > 0 ? '满' + fen2yuanSimple(item.usePrice) + '元使用' : '无门槛' }}</text>
          </view>
          <view class="coupon-copy">
            <view class="coupon-title-row">
              <text class="coupon-title">{{ item.name }}</text>
              <text v-if="item.status === 2" class="coupon-status">已使用</text>
              <text v-else-if="item.status === 3" class="coupon-status">已过期</text>
            </view>
            <text v-if="item.validEndTime" class="coupon-validity">
              {{ validityText(item) }}
            </text>
          </view>
        </view>

        <view class="coupon-actions">
          <view class="coupon-rule-toggle" role="button" :aria-expanded="state.expandedCouponId === item.id" @tap="toggleRule(item.id)">
            <text>线上商城专用</text>
            <text class="coupon-rule-divider">|</text>
            <text>使用规则</text>
            <text
              class="coupon-rule-arrow"
              :class="{ 'coupon-rule-arrow--open': state.expandedCouponId === item.id }"
            />
          </view>
          <view class="coupon-buttons">
            <button class="ss-reset-button coupon-code-button" @tap="openCoupon(item)"
              >核销码</button
            >
            <button
              class="ss-reset-button coupon-use-button"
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
          <text class="coupon-rules-copy">{{ couponProductRange(item).label }}</text>
          <text class="coupon-rules-copy">{{ item.description || fallbackDescription(item) }}</text>
        </view>
      </view>
      <view v-if="state.couponId && state.pagination.list[0].status === 1" id="applicable-products">
        <s-redemption-grid :items="state.products" />
        <view v-if="state.productError" class="coupon-empty" @tap="loadMore">加载失败，点击重试</view>
        <view v-else-if="!state.products.length && !state.loading" class="coupon-empty">暂无适用商品</view>
        <uni-load-more v-else-if="state.loadStatus !== 'noMore'" :status="state.loadStatus" @tap="loadMore" />
      </view>
      <uni-load-more
        v-else-if="state.pagination.total > state.pagination.list.length"
        :status="state.loadStatus"
        @tap="loadMore"
      />
    </view>
    <view v-else-if="state.loadFailed" class="coupon-empty" role="button" @tap="loadCoupons(true)">加载失败，点击重试</view>
    <view v-else-if="!state.loading" class="coupon-empty">暂无优惠券</view>
  </s-layout>
</template>

<script setup>
  import { reactive } from 'vue';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import SpuApi from '@/sheep/api/product/spu';
  import { couponProductRange, couponProducts } from './products.mjs';
  import CouponApi from '@/sheep/api/promotion/coupon';

  import { fen2yuanSimple } from '@/sheep/hooks/useGoods';

  const tabMaps = [
    { name: '全部', value: 'all' },
    { name: '已使用', value: 'used', status: 2 },
    { name: '未使用', value: 'unused', status: 1 },
    { name: '已过期', value: 'expired', status: 3 },
  ];

  const state = reactive({
    currentTab: 0,
    couponId: '',
    templateId: '',
    products: [],
    productError: false,
    counts: { all: 0, used: 0, unused: 0, expired: 0 },
    expandedCouponId: null,
    loading: true,
    loadFailed: false,
    requestToken: 0,
    pagination: { list: [], total: 0, pageNo: 0, pageSize: 10 },
    loadStatus: 'more',
  });

  const activeTab = () => tabMaps[state.currentTab] || tabMaps[0];

  function couponValue(coupon) {
    return coupon.discountType === 1
      ? fen2yuanSimple(coupon.discountPrice)
      : Number(coupon.discountPercent || 0) / 10;
  }

  // 为多位数面额留出货币符号或折扣单位的空间。
  function amountStyle(coupon) {
    const length = String(couponValue(coupon)).length;
    return length > 2 ? { fontSize: Math.min(64, 162 / length) + 'rpx' } : {};
  }

  function validityText(coupon) {
    const format = (time) => sheep.$helper.timeFormat(time, 'yyyy.mm.dd hh:MM');
    return coupon.validStartTime
      ? `${format(coupon.validStartTime)} 至 ${format(coupon.validEndTime)}`
      : `有效期至 ${format(coupon.validEndTime)}`;
  }

  function fallbackDescription(coupon) {
    if (coupon.couponType === 2) return '可兑换指定商品。';
    const threshold = Number(coupon.usePrice || 0) > 0 ? `满${fen2yuanSimple(coupon.usePrice)}元可用，` : '';
    const discount =
      coupon.discountType === 1
        ? `减免${fen2yuanSimple(coupon.discountPrice)}元优惠券。`
        : `可享${Number(coupon.discountPercent || 0) / 10}折优惠。`;
    return `线上商城${threshold}${discount}`;
  }

  async function loadCounts() {
    const templateId = state.templateId;
    const requests = tabMaps.map(async (tab) => {
      const params = { pageNo: 1, pageSize: 1 };
      if (templateId) params.templateId = templateId;
      if (tab.status) params.status = tab.status;
      const { code, data } = await CouponApi.getCouponPage(params);
      if (code === 0 && !state.couponId && templateId === state.templateId) state.counts[tab.value] = Number(data.total || 0);
    });
    await Promise.allSettled(requests);
  }

  async function loadApplicable(requestToken, tab, coupon) {
    if (!state.pagination.pageNo) {
      if (!coupon) {
        const response = await CouponApi.getCoupon(state.couponId);
        if (requestToken !== state.requestToken) return;
        if (response?.code !== 0) throw new Error('优惠券加载失败');
        coupon = response.data;
      }
      for (const entry of tabMaps) {
        state.counts[entry.value] = coupon && (!entry.status || entry.status === coupon.status) ? 1 : 0;
      }
      state.pagination.list = state.counts[tab.value] ? [coupon] : [];
      state.pagination.total = state.pagination.list.length;
      if (!state.pagination.total || coupon.status !== 1) {
        state.loadStatus = 'noMore';
        return;
      }
    }
    state.productError = false;
    try {
      // 跳过整页下架或不在券范围内的商品，失败重试从当前页继续。
      while (requestToken === state.requestToken) {
        const result = await couponProducts(SpuApi, state.pagination.list[0], state.pagination.pageNo + 1);
        if (requestToken !== state.requestToken) return;
        state.pagination.pageNo++;
        state.products.push(...result.list);
        state.loadStatus = result.more ? 'more' : 'noMore';
        if (result.list.length || !result.more) break;
      }
    } catch {
      if (requestToken === state.requestToken) {
        state.productError = true;
        state.loadStatus = 'more';
      }
    }
  }

  async function loadCoupons(reset = false) {
    if (state.loading && !reset) return;
    if (reset) {
      state.products = [];
      state.pagination.list = [];
      state.pagination.total = 0;
      state.pagination.pageNo = 0;
      state.expandedCouponId = null;
    }
    state.loadFailed = false;
    state.loading = true;
    state.loadStatus = 'loading';
    const requestToken = ++state.requestToken;
    const tab = activeTab();
    const params = { pageNo: state.pagination.pageNo + 1, pageSize: state.pagination.pageSize };
    if (tab.status) params.status = tab.status;
    if (state.templateId) params.templateId = state.templateId;
    try {
      if (state.couponId) {
        await loadApplicable(requestToken, tab);
        return;
      }
      const { code, data } = await CouponApi.getCouponPage(params);
      if (requestToken !== state.requestToken) return;
      if (code !== 0) {
        state.loadFailed = true;
        return;
      }
      if (state.templateId) {
        // 首页只有模板编号。仅在该会员恰好拥有一张匹配的未使用券时直接展示商品。
        if (data.list?.some((item) => String(item.templateId) !== String(state.templateId))) {
          throw new Error('优惠券模板不匹配');
        }
        const coupon = data.list?.[0];
        if (data.total === 1 && coupon?.status === 1 && coupon.couponType !== 2 && !coupon.useUrl) {
          state.couponId = coupon.id;
          state.templateId = '';
          state.currentTab = 0;
          await loadApplicable(requestToken, activeTab(), coupon);
          return;
        }
      }
      state.pagination.pageNo = params.pageNo;
      state.pagination.list = [...state.pagination.list, ...(data.list || [])];
      state.pagination.total = Number(data.total || 0);
      state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
    } catch {
      if (requestToken === state.requestToken) state.loadFailed = true;
    } finally {
      if (requestToken === state.requestToken) {
        state.loading = false;
        if (state.loadFailed) state.loadStatus = 'more';
      }
    }
  }

  function onTabsChange(index) {
    if (state.currentTab === index) return;
    state.currentTab = index;
    void loadCoupons(true);
  }

  function loadMore() {
    if (state.loading || state.loadStatus === 'noMore') return;
    return loadCoupons();
  }

  function toggleRule(id) {
    state.expandedCouponId = state.expandedCouponId === id ? null : id;
  }

  function openCoupon(coupon) {
    sheep.$router.go('/pages/coupon/detail', { couponId: coupon.id });
  }

  function useCoupon(coupon) {
    if (coupon.status !== 1) return;
    if (coupon.useUrl) {
      sheep.$router.go(coupon.useUrl);
      return;
    }
    if (coupon.couponType === 2) return openCoupon(coupon);
    if (state.couponId) {
      uni.pageScrollTo({ selector: '#applicable-products', duration: 250 });
      return;
    }
    sheep.$router.go('/pages/coupon/list', { couponId: coupon.id });
  }

  onLoad((options = {}) => {
    const aliases = { geted: 'unused', invalid: 'expired' };
    const tabValue = aliases[options.type] || options.type;
    state.currentTab = Math.max(
      0,
      tabMaps.findIndex((tab) => tab.value === tabValue),
    );
    state.couponId = options.couponId || '';
    state.templateId = state.couponId ? '' : options.templateId || '';
    if (!state.couponId) void loadCounts();
    void loadCoupons(true);
  });

  onReachBottom(loadMore);
</script>

<style lang="scss" scoped>
  .coupon-tabs {
    display: flex;
    height: 82rpx;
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
  .coupon-tab--active {
    color: #795334;
  }
  .coupon-tab-indicator {
    position: absolute;
    bottom: 10rpx;
    width: 66rpx;
    height: 6rpx;
    border-radius: 6rpx;
    background: #795334;
  }
  .coupon-list {
    padding: 28rpx 30rpx 26rpx;
  }
  .coupon-card {
    margin-bottom: 20rpx;
    padding: 14rpx 15rpx 0;
    overflow: hidden;
    border-radius: 20rpx;
    background: #fff;
  }
  .coupon-main {
    display: flex;
    align-items: center;
    min-height: 144rpx;
    padding-bottom: 14rpx;
  }
  .coupon-ticket {
    position: relative;
    width: 144rpx;
    height: 144rpx;
    flex: none;
    overflow: hidden;
    border-radius: 14rpx;
    color: #fff;
    background: linear-gradient(135deg, #ffcd8c, #ff9b1c);
  }
  .coupon-ticket-value {
    position: absolute;
    top: 6rpx;
    right: 4rpx;
    left: 0;
    height: 76rpx;
    display: flex;
    justify-content: center;
    align-items: baseline;
    white-space: nowrap;
    font-family: Arial, sans-serif;
    line-height: 76rpx;
  }
  .coupon-ticket-exchange {
    font-size: 32rpx;
    font-weight: 600;
  }
  .coupon-number {
    font-family: Arial, sans-serif;
    font-size: 72rpx;
    font-weight: 700;
  }
  .coupon-currency,
  .coupon-unit {
    font-size: 28rpx;
    font-weight: 400;
    line-height: 1;
  }
  .coupon-currency { margin-right: 3rpx; }
  .coupon-unit { margin-left: 2rpx; font-size: 20rpx; }

  // 虚线与两侧缺口共用一条中心线。
  .coupon-ticket-separator {
    position: absolute;
    top: 85rpx;
    left: 0;
    right: 0;
    height: 2rpx;
    margin: 0 16rpx;
    background: repeating-linear-gradient(
      to right, #fff 0, #fff 8rpx, transparent 8rpx, transparent 15rpx
    );
  }
  .coupon-ticket-separator::before,
  .coupon-ticket-separator::after {
    position: absolute;
    top: 50%;
    width: 18rpx;
    height: 18rpx;
    transform: translateY(-50%);
    border-radius: 50%;
    background: #fff;
    content: '';
  }
  .coupon-ticket-separator::before { left: -25rpx; }
  .coupon-ticket-separator::after { right: -25rpx; }
  .coupon-ticket-limit {
    position: absolute;
    top: 91rpx;
    bottom: 0;
    left: 2rpx;
    right: 2rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20rpx;
    line-height: 24rpx;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .coupon-copy {
    min-width: 0;
    flex: 1;
    padding: 6rpx 0 0 38rpx;
  }
  .coupon-title-row {
    display: flex;
    align-items: center;
    gap: 8rpx;
  }
  .coupon-title {
    overflow: hidden;
    color: #262626;
    font-size: 36rpx;
    line-height: 46rpx;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .coupon-status {
    flex: none;
    color: #aaa;
    font-size: 22rpx;
  }
  .coupon-validity {
    display: block;
    margin-top: 10rpx;
    color: #999;
    font-size: 24rpx;
    line-height: 32rpx;
    font-family: 'Times New Roman', 'PingFang SC', sans-serif;
  }
  .coupon-card--inactive .coupon-ticket {
    background: linear-gradient(135deg, #c9c9c9, #aaa);
  }
  .coupon-actions {
    display: flex;
    min-height: 63rpx;
    align-items: center;
    justify-content: space-between;
    border-top: 1rpx solid #eee;
  }
  .coupon-rule-toggle {
    display: flex;
    align-items: center;
    min-height: 63rpx;
    padding-left: 4rpx;
    color: #999;
    font-size: 16rpx;
    line-height: 24rpx;
    white-space: nowrap;
  }
  .coupon-rule-divider {
    margin: 0 4rpx;
    color: #aaa;
  }
  .coupon-rule-arrow {
    width: 0;
    height: 0;
    margin-left: 5rpx;
    border-top: 5rpx solid transparent;
    border-bottom: 5rpx solid transparent;
    border-left: 6rpx solid #666;
    transition: transform 0.15s;
  }
  .coupon-rule-arrow--open {
    transform: rotate(90deg);
  }
  .coupon-buttons {
    display: flex;
    align-items: center;
    gap: 18rpx;
  }
  .coupon-buttons button {
    margin: 0;
    min-width: 90rpx;
    padding: 0 12rpx;
    height: 42rpx;
    border-radius: 23rpx;
    font-size: 20rpx;
    line-height: 42rpx;
  }
  .coupon-code-button {
    border: 1rpx solid #eee;
    color: #222;
    background: #fff;
  }
  .coupon-use-button {
    color: #fff;
    background: #ff9f1d;
  }
  .coupon-use-button--disabled {
    color: #aaa;
    background: #eee;
  }
  .coupon-rules {
    padding: 0 4rpx 24rpx;
  }
  .coupon-rules-title {
    display: block;
    margin-bottom: 8rpx;
    color: #292929;
    font-size: 24rpx;
    font-weight: 600;
  }
  .coupon-rules-copy {
    display: block;
    color: #999;
    font-size: 20rpx;
    line-height: 30rpx;
    white-space: pre-line;
  }
  .coupon-empty {
    padding: 100rpx 0;
    color: #999;
    font-size: 28rpx;
    text-align: center;
  }
</style>
