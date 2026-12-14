<!-- 订单列表 -->
<template>
  <s-layout title="我的订单">
    <su-sticky bgColor="#fff">
      <su-tabs
        :key="state.tabsKey"
        :list="tabMaps"
        :scrollable="false"
        :itemStyle="{ padding: '0 3px', height: '44px' }"
        :activeStyle="{ color: 'var(--ui-BG-Main)', fontWeight: 600, fontSize: '13px' }"
        :inactiveStyle="{ color: 'var(--ui-TC-1)', fontSize: '13px' }"
        @change="onTabsChange"
        :current="state.currentTab"
      />
    </su-sticky>
    <s-empty v-if="state.pagination.total === 0" icon="/static/order-empty.png" text="暂无订单" />
    <view v-if="state.pagination.total > 0">
      <view
        class="order-list-card-box"
        v-for="order in state.pagination.list"
        :key="order.id"
        @tap="onOrderDetail(order.id)"
      >
        <view class="order-card-header ss-flex ss-col-center ss-row-between">
          <view class="order-meta">
            <view v-if="order.merchantLabel" class="order-merchant">
              <text class="cicon-home-o" /> {{ order.merchantLabel }}
            </view>
            <view class="order-no" @tap.stop>
              <text>订单号：</text>
              <text @longpress.stop="sheep.$helper.copyOrderNo(order.no)">{{ order.no }}</text>
              <button class="ss-reset-button copy-label" @tap.stop="sheep.$helper.copyOrderNo(order.no)">复制</button>
            </view>
          </view>
          <view class="order-state ss-font-26" :class="order.status === 0 ? 'warning-color' : formatOrderColor(order)">
            {{ formatOrderStatus(order) }}{{ combinationStatusLabel(order) && combinationStatusLabel(order) !== formatOrderStatus(order) ? " · " + combinationStatusLabel(order) : "" }}
          </view>
        </view>
        <view class="list-product" v-for="(item, index) in order.items" :key="item.id">
          <image class="list-picture" :src="sheep.$url.cdn(item.picUrl)" mode="aspectFill" />
          <view class="list-info">
            <view class="ss-line-2 list-title">{{ item.spuName }}</view>
            <view class="list-sku">{{ item.properties?.length ? item.properties.map((property) => property.valueName).join(' ') : '' }}</view>
            <view class="list-line">
              <text class="unit-price">¥{{ fen2yuan(item.price) }}</text>
              <text class="product-count">×{{ item.count }}</text>
              <text class="return-label">7天无理由退货</text>
              <text v-if="order.singleItem && order.preSaleDays > 0" class="presale">
                预售 · 付款后{{ order.preSaleDays }}天内发货
              </text>
              <text v-if="item.afterSaleStatus === 10">售后中</text>
              <text v-else-if="item.afterSaleStatus === 20">已退款</text>
              <text v-if="index === 0 && secondsLeft[order.id] != null" class="payment-countdown">
                {{ paymentCountdownText(secondsLeft[order.id], true) }}
              </text>
            </view>
          </view>
        </view>
        <view v-if="!order.singleItem && order.preSaleDays > 0" class="order-presale">
          <text class="presale">预售 · 付款后{{ order.preSaleDays }}天内发货</text>
        </view>
        <view v-for="(parcel, index) in order.subOrders" :key="parcel.id">
          <view v-if="order.deliveryType === 1 && (order.parcelCount ?? order.subOrders.length) > 1" class="parcel-tracking-card">
            <view class="parcel-info">
              <text class="parcel-number">包裹 {{ parcel.parcelIndex ?? index + 1 }}</text>
              <text v-if="parcel.senderCity" class="parcel-origin">{{ parcel.senderCity }}发货</text>
              <text class="parcel-status">{{ parcelStatus(order, parcel) }}</text>
            </view>
            <button v-if="parcel.logisticsNo" class="ss-reset-button parcel-logistics-button"
              @tap.stop="openOrderLogistics(order.id, parcel.id)">
              查看物流<text class="cicon-forward" />
            </button>
          </view>
        </view>
        <view v-if="order.userRemark" class="order-remark ss-m-t-10">
          <text class="order-remark-label">订单留言：</text>{{ order.userRemark }}
        </view>
        <view class="pay-box ss-flex ss-col-center ss-row-between">
          <text class="order-quantity">整单共 {{ order.productCount }} 件商品</text>
          <text v-if="order.status === 0" class="amount-due">
            应付金额 <text class="total-price">¥{{ fen2yuan(order.payPrice) }}</text>
          </text>
          <text v-else-if="order.payStatus ?? (order.status !== 40)" class="amount-paid">
            实付金额 <text class="total-price">¥{{ fen2yuan(order.payPrice) }}</text>
          </text>
        </view>
        <view
          class="order-card-footer ss-flex ss-col-center"
          :class="order.buttons.length > 3 ? 'ss-row-between' : 'ss-row-right'"
        >
          <view class="order-actions">
            <button v-if="order.canApply" class="tool-btn ss-reset-button"
              @tap.stop="applyAfterSale(order)">申请售后</button>
            <button v-if="order.canReorder" class="tool-btn ss-reset-button"
              @tap.stop="buyAgain(order)">再来一单</button>
            <button
              v-if="order.buttons.includes('combination')"
              class="tool-btn ss-reset-button"
              @tap.stop="onOrderGroupon(order)"
            >
              拼团详情
            </button>
            <button
              v-if="order.status !== 0 || !order.buttons.length"
              class="tool-btn detail-btn ss-reset-button"
              @tap.stop="onOrderDetail(order.id)"
            >
              查看详情
            </button>
            <button
              v-if="order.buttons.includes('confirm')"
              class="tool-btn primary-btn ss-reset-button"
              @tap.stop="onConfirm(order)"
            >
              确认收货
            </button>
            <button
              v-if="order.deliveryType === 1 && (order.footerTracking || ((order.parcelCount ?? order.subOrders?.length ?? 0) <= 1 && order.buttons.includes('express')))"
              class="tool-btn ss-reset-button"
              @tap.stop="openOrderLogistics(order.id, order.footerTracking?.subOrderId)"
            >
              查看物流
            </button>
            <button
              v-if="order.buttons.includes('cancel')"
              class="tool-btn ss-reset-button"
              @tap.stop="onCancel(order.id)"
            >
              取消订单
            </button>
            <button
              v-if="order.buttons.includes('comment')"
              class="tool-btn ss-reset-button"
              @tap.stop="onComment(order.id)"
            >
              去评价
            </button>
            <button
              v-if="order.buttons.includes('delete')"
              class="delete-btn ss-reset-button"
              @tap.stop="onDelete(order.id)"
            >
              删除订单
            </button>
            <button
              v-if="order.buttons.includes('pay') && secondsLeft[order.id] !== 0"
              class="tool-btn ss-reset-button primary-btn"
              @tap.stop="onPay(order)"
            >
              继续支付
            </button>
          </view>
        </view>
      </view>
    </view>

    <!-- 加载更多 -->
    <uni-load-more
      v-if="state.pagination.total > 0"
      :status="state.loadStatus"
      :content-text="{
        contentdown: '上拉加载更多',
      }"
      @tap="loadMore"
    />
  </s-layout>
</template>

<script setup>
  import { afterSaleCandidates, combinationStatusLabel, loadReorderItems, orderAfterSaleTracking, paymentCountdownText, remainingPaymentSeconds, reorderItems } from '@/sheep/helper/orderStatus.mjs';
  import { computed, reactive } from 'vue';
  import { usePaymentClock } from './hooks/usePaymentClock';
  import { onLoad, onReachBottom, onPullDownRefresh, onShow } from '@dcloudio/uni-app';
  import {
    fen2yuan,
    formatOrderColor,
    formatOrderStatus,
    handleOrderButtons,
  } from '@/sheep/hooks/useGoods';
  import sheep from '@/sheep';
  import { concat } from '@/sheep/helper/lodash';
  // #ifdef MP-WEIXIN
  import { startWechatReceipt } from '@/sheep/helper/wechatOrderReceipt.mjs';
  // #endif
  import OrderApi from '@/sheep/api/trade/order';
  import { resetPagination } from '@/sheep/helper/utils';
  import { openOrderLogistics } from './hooks/useOrderLogistics';

  // 数据
  function parcelStatus(order, parcel) {
    return formatOrderStatus(
      { ...parcel, commentStatus: order.commentStatus },
      order.items.filter((item) => item.subOrderId === parcel.id),
    );
  }

  const state = reactive({
    currentTab: 0, // 选中的 tabMaps 下标
    tabsKey: 0,
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 5,
    },
    loadStatus: '',
  });

  const tabMaps = [
    {
      name: '全部',
    },
    {
      name: '待付款',
      value: 0,
    },
    {
      name: '待发货',
      value: 10,
    },
    {
      name: '待收货',
      value: 20,
    },
    {
      name: '待评价',
      value: 30,
    },
    {
      name: '退款/售后',
      path: '/pages/order/aftersale/list',
    },
  ];
  let hasLoaded = false;
  let orderListRequest = 0;

  const now = usePaymentClock(() => state.pagination.list);
  const unpaidOrders = computed(() => state.pagination.list.filter((order) => order.status === 0));
  const secondsLeft = computed(() => {
    const seconds = {};
    for (const order of unpaidOrders.value) {
      seconds[order.id] = remainingPaymentSeconds(order, now.value);
    }
    return seconds;
  });
  function applyAfterSale(order) {
    const items = afterSaleCandidates(order);
    if (items.length !== 1) return onOrderDetail(order.id);
    sheep.$router.go('/pages/order/aftersale/apply', { orderId: order.id, itemId: items[0].id });
  }

  let reordering = false;
  async function buyAgain(order) {
    if (reordering) return;
    reordering = true;
    const request = orderListRequest;
    try {
      const items = await loadReorderItems(order, (id) =>
        OrderApi.getOrderDetail(id, undefined, { showError: false }));
      if (request !== orderListRequest) return;
      if (!items.length) return sheep.$helper.toast('订单商品信息不完整，请刷新后重试');
      sheep.$router.go('/pages/order/confirm', { data: JSON.stringify({ items }) });
    } catch {
      if (request === orderListRequest) sheep.$helper.toast('订单加载失败，请重试');
    } finally {
      reordering = false;
    }
  }

  // 切换选项卡
  function onTabsChange(e) {
    if (tabMaps[e.index].path) {
      sheep.$router.go(tabMaps[e.index].path);
      return;
    }
    if (state.currentTab === e.index) {
      return;
    }
    // 重头加载代码
    resetPagination(state.pagination);
    state.currentTab = e.index;
    getOrderList();
  }

  // 订单详情
  function onOrderDetail(id) {
    sheep.$router.go('/pages/order/detail', {
      id,
    });
  }

  // 跳转拼团记录的详情
  function onOrderGroupon(order) {
    sheep.$router.go('/pages/activity/groupon/detail', {
      id: order.combinationRecordId,
    });
  }

  // 继续支付
  function onPay(order) {
    if (remainingPaymentSeconds(order, Date.now()) === 0) {
      now.value = Date.now();
      return;
    }
    sheep.$router.go('/pages/pay/index', {
      id: order.payOrderId,
    });
  }

  // 评价
  function onComment(id) {
    sheep.$router.go('/pages/goods/comment/add', {
      id,
    });
  }

  // 确认收货
  async function onConfirm(order) {
    async function refreshAfterReceipt() {
      resetPagination(state.pagination);
      await sheep.$store('user').refreshOrderCount();
      await getOrderList();
    }

    async function receiveAndRefresh() {
      const { code, data } = await OrderApi.receiveOrder(order.id);
      if (code === 0 && data === true) {
        await refreshAfterReceipt();
      }
    }

    if (order.wechatReceipt?.required) {
      // #ifdef MP-WEIXIN
      if (startWechatReceipt(order, wx, refreshAfterReceipt, () => {
        sheep.$helper.toast('无法打开微信收货组件，请从微信服务通知确认收货');
      })) {
        return;
      }
      // #endif
      await receiveAndRefresh();
      return;
    }

    uni.showModal({
      title: '提示',
      content: '确认收货吗？',
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        await receiveAndRefresh();
      },
    });
  }

  // 取消订单
  async function onCancel(orderId) {
    uni.showModal({
      title: '提示',
      content: '确定要取消订单吗?',
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await OrderApi.cancelOrder(orderId);
        if (code === 0) {
          await sheep.$store('user').refreshOrderCount();
          // 修改数据的状态
          let index = state.pagination.list.findIndex((order) => order.id === orderId);
          const orderInfo = state.pagination.list[index];
          orderInfo.status = 40;
          handleOrderButtons(orderInfo);
          orderInfo.canReorder = reorderItems(orderInfo).length > 0;
        }
      },
    });
  }

  // 删除订单
  function onDelete(orderId) {
    uni.showModal({
      title: '提示',
      content: '确定要删除订单吗?',
      success: async function (res) {
        if (res.confirm) {
          const { code } = await OrderApi.deleteOrder(orderId);
          if (code === 0) {
            await sheep.$store('user').refreshOrderCount();
            // 删除数据
            let index = state.pagination.list.findIndex((order) => order.id === orderId);
            state.pagination.list.splice(index, 1);
          }
        }
      },
    });
  }

  // 获取订单列表
  async function getOrderList() {
    const request = ++orderListRequest;
    state.loadStatus = 'loading';
    let { code, data } = await OrderApi.getOrderPage({
      pageNo: state.pagination.pageNo,
      pageSize: state.pagination.pageSize,
      status: tabMaps[state.currentTab].value,
      commentStatus: tabMaps[state.currentTab].value === 30 ? false : null,
    });
    if (request !== orderListRequest || code !== 0) {
      return;
    }
    data.list.forEach((order) => {
      handleOrderButtons(order);
      // 待发货页可能只剩一行，混合订单的预售承诺仍应归属于整单。
      order.singleItem = order.items?.length === 1 && order.items[0].count === order.productCount;
      order.canApply = afterSaleCandidates(order).length > 0;
      const singleParcel = (order.parcelCount ?? order.subOrders?.length ?? 0) <= 1;
      const parcel = singleParcel && order.subOrders?.find((parcel) => parcel.logisticsNo);
      order.footerTracking = parcel ? { subOrderId: parcel.id } : orderAfterSaleTracking(order);
      if (!singleParcel && order.footerTracking?.subOrderId != null) order.footerTracking = null;
      order.canReorder = order.status !== 0 && reorderItems(order).length > 0;
      order.merchantLabel = [...new Set(order.subOrders?.map((parcel) => parcel.merchantName).filter(Boolean))].join('、');
    });
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  onLoad(async (options) => {
    if (options.type) {
      state.currentTab = options.type;
    }
    await getOrderList();
    hasLoaded = true;
  });

  onShow(async () => {
    if (!hasLoaded) {
      return;
    }
    state.tabsKey += 1;
    await sheep.$store('user').refreshOrderCount();
    resetPagination(state.pagination);
    await getOrderList();
  });

  // 加载更多
  function loadMore() {
    if (state.loadStatus !== 'more') {
      return;
    }
    state.pagination.pageNo++;
    getOrderList();
  }

  // 上拉加载更多
  onReachBottom(() => {
    loadMore();
  });

  // 下拉刷新
  onPullDownRefresh(() => {
    resetPagination(state.pagination);
    getOrderList();
    setTimeout(function () {
      uni.stopPullDownRefresh();
    }, 800);
  });
</script>

<style lang="scss" scoped>
  .order-remark {
    color: #666;
    font-size: 24rpx;
    line-height: 1.6;
  }

  .order-remark-label {
    color: #333;
    font-weight: 500;
  }

  .order-list-card-box {
    padding: 14px;
    margin: 10px 12px;
    border-radius: 8px;
    background: var(--ui-BG);
    font-size: 13px;
    line-height: 20px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  .order-card-header {
    align-items: flex-start;
    gap: 8px;
  }

  .order-meta, .list-info {
    flex: 1;
    min-width: 0;
  }

  .order-merchant {
    font-size: 15px;
    font-weight: 600;
    margin-bottom: 4px;
  }

  .order-no, .list-line, .order-actions, .parcel-info, .parcel-tracking-card {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .order-no {
    gap: 0;
    color: var(--ui-TC-2);
    font-size: 12px;
  }

  .copy-label {
    margin-left: 6px;
    padding: 0 6px;
    background: var(--ui-BG-1);
    color: var(--ui-TC-1);
    border-radius: 4px;
    font-size: 12px;
    line-height: 22px;
  }

  .order-state {
    max-width: 38%;
    text-align: right;
    font-size: 14px;
    font-weight: 600;
  }

  .list-product {
    display: flex;
    gap: 12px;
    margin-top: 14px;
  }

  .list-picture {
    width: 82px;
    height: 82px;
    border-radius: 8px;
    background: var(--ui-BG-1);
  }

  .list-info {
    display: flex;
    flex-direction: column;
  }

  .list-title {
    font-size: 14px;
    font-weight: 500;
  }

  .list-sku, .product-count {
    color: var(--ui-TC-2);
    font-size: 12px;
  }

  .list-sku {
    margin: 3px 0 5px;
    line-height: 17px;
  }

  .list-line {
    margin-top: auto;
    color: var(--ui-BG-Main);
    font-size: 12px;
  }

  .unit-price {
    font-size: 15px;
    font-weight: 600;
    color: var(--ui-TC);
  }

  .return-label, .presale {
    padding: 0 5px;
    border-radius: 4px;
    font-size: 11px;
    line-height: 18px;
  }

  .return-label {
    margin-left: auto;
    background: #f0f7f3;
    color: #357456;
  }

  .presale {
    background: #fff5e8;
    color: #995413;
  }

  .order-presale {
    margin-top: 10px;
  }

  .parcel-tracking-card {
    justify-content: space-between;
    padding: 8px 10px;
    margin-top: 6px;
    border-radius: 6px;
    background: #f7f8f9;
    font-size: 12px;
  }

  .parcel-info {
    gap: 10px;
  }

  .parcel-number {
    font-weight: 600;
  }

  .parcel-origin, .order-quantity {
    color: var(--ui-TC-2);
  }

  .parcel-status {
    color: var(--ui-TC-1);
  }

  .parcel-logistics-button {
    color: var(--ui-BG-Main);
    line-height: 26px;
    font-size: 12px;
  }

  .pay-box {
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 14px;
    border-top: 1px solid var(--ui-BG-2);
    padding-top: 12px;
  }

  .total-price {
    color: var(--ui-BG-Main);
    font-size: 18px;
    font-weight: 600;
  }

  .order-actions {
    width: 100%;
    gap: 8px;
    padding-top: 12px;
    justify-content: flex-end;
  }

  .score-img {
    width: 36rpx;
    height: 36rpx;
    margin: 0 4rpx;
  }

  .tool-btn, .delete-btn {
    padding: 0 14px;
    height: 34px;
    border: 1px solid var(--ui-BG-3);
    border-radius: 18px;
    font-size: 13px;
  }

  .detail-btn {
    color: var(--ui-BG-Main);
    border-color: var(--ui-BG-Main-opacity-4);
  }

  .primary-btn {
    color: var(--ui-BG-Main-TC);
    background: var(--ui-BG-Main);
    border-color: var(--ui-BG-Main);
  }

  .swiper-box {
    flex: 1;

    .swiper-item {
      height: 100%;
      width: 100%;
    }
  }

  .order-list-card-box {
    .order-card-footer {
      .more-item-box {
        padding: 20rpx;

        .more-item {
          height: 60rpx;

          .title {
            font-size: 26rpx;
          }
        }
      }

      .more-btn {
        color: $dark-9;
        font-size: 24rpx;
      }

      .content {
        width: 154rpx;
        color: #333333;
        font-size: 26rpx;
        font-weight: 500;
      }
    }
  }

  :deep(.uni-tooltip-popup) {
    background: var(--ui-BG);
  }

  .warning-color {
    color: var(--ui-BG-Main);
  }

  .danger-color {
    color: var(--ui-TC-2);
  }

  .success-color {
    color: #267455;
  }

  .info-color {
    color: #999999;
  }
</style>
