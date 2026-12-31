<!-- 售后详情 -->
<template>
  <s-layout :title="state.info?.way === 30 ? '换货详情' : '售后详情'" navbarBackgroundColor="#fff1ec">
    <view class="content_box" v-if="!isEmpty(state.info) && state.loading">
      <sale-status :info="state.info" :pickup-status="pickupStatus" />
      <view class="progress" @tap="sheep.$router.go('/pages/order/aftersale/log', { id: state.id })">
        <view class="section-title ss-flex ss-row-between">
          <text>售后进度</text>
          <view class="all">查看全部 <text class="cicon-forward" /></view>
        </view>
        <view class="latest">{{ state.latest?.content || formatAfterSaleStatusDescription(state.info) }}</view>
        <view class="time">{{ sheep.$helper.timeFormat(state.latest?.createTime || state.info.updateTime, 'yyyy-mm-dd hh:MM:ss') }}</view>
      </view>

      <!-- 退款金额 -->
      <view class="aftersale-money ss-flex ss-col-center ss-row-between">
        <view class="aftersale-money--title">{{ state.info.way === 30 ? '换货金额' : '退款总额' }}</view>
        <view class="aftersale-money--num">
          {{ state.info.way === 30 ? '不涉及退款' : `￥${fen2yuan(state.info.refundPrice)}` }}
        </view>
      </view>
      <!-- 服务商品 -->
      <view class="order-shop">
        <s-goods-item
          :img="state.info.picUrl"
          :title="state.info.spuName"
          :titleWidth="480"
          :skuText="(state.info.properties || []).map((property) => property.valueName).join(' ')"
          :num="state.info.count"
        />
      </view>

      <!-- 服务内容 -->
      <view class="aftersale-content">
        <view class="section-title">售后信息</view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">服务单号</view>
          <view class="item-content ss-m-r-16">{{ state.info.no }}</view>
          <button class="ss-reset-button copy-btn" @tap="onCopy">复制</button>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">申请时间</view>
          <view class="item-content">
            {{ sheep.$helper.timeFormat(state.info.createTime, 'yyyy-mm-dd hh:MM:ss') }}
          </view>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">售后类型</view>
          <view class="item-content">{{ state.info.way === 10 ? '仅退款' : state.info.way === 30 ? '换货' : '退货退款' }}</view>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ state.info.way === 30 ? '换货原因' : state.info.way === 20 ? '退货原因' : '退款原因' }}</view>
          <view class="item-content">{{ state.info.applyReason }}</view>
        </view>
        <view v-if="state.info.applyDescription" class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">相关描述</view>
          <view class="item-content">{{ state.info.applyDescription }}</view>
        </view>
      </view>

      <view v-if="pickupStatus" class="return-shipment-card">
        <view class="return-shipment-header">
          <view class="return-shipment-title">
            <view class="return-shipment-icon"><text class="cicon-location-on-o" /></view>
            <text>{{ state.info.way === 30 ? '旧件上门取件' : '上门取件' }}</text>
          </view>
          <text class="return-shipment-status">
            {{ state.returnShipment.status === 'PICKUP_PENDING' ? '待取件' : pickupStatus }}
          </text>
        </view>
        <view class="return-shipment-content">
          <view v-if="state.returnShipment.waybillNo" class="return-shipment-row">
            <text class="return-shipment-label">运单号</text>
            <text class="return-shipment-value">{{ state.returnShipment.waybillNo }}</text>
          </view>
          <view v-if="state.returnShipment.appointmentTime" class="return-shipment-row">
            <text class="return-shipment-label">预约时间</text>
            <text class="return-shipment-value">
              {{ sheep.$helper.timeFormat(state.returnShipment.appointmentTime, 'yyyy-mm-dd hh:MM') }}
            </text>
          </view>
          <view v-if="state.returnShipment.returnAddress" class="return-shipment-row">
            <text class="return-shipment-label">退货地址</text>
            <text class="return-shipment-value">
              {{ state.returnShipment.warehouseName ? `${state.returnShipment.warehouseName}，` : '' }}{{ state.returnShipment.returnAddress }}
            </text>
          </view>
          <view class="return-shipment-row">
            <text class="return-shipment-label">费用承担</text>
            <text class="return-shipment-value">
              {{ state.returnShipment.feePayerName || feePayerText(state.returnShipment.feePayer) }}
            </text>
          </view>
        </view>
        <button class="ss-reset-button return-shipment-link" @tap="openReturnShipment">
          <text>查看取件详情和物流轨迹</text><text class="cicon-forward" />
        </button>
      </view>

      <view v-if="state.info.way === 30 && state.info.exchangeLogisticsNo" class="return-shipment-card">
        <view class="return-shipment-header">
          <view class="return-shipment-title">商家补发</view>
          <text class="return-shipment-status">{{ state.info.status === 50 ? '已完成' : '运输中' }}</text>
        </view>
        <view class="return-shipment-content">
          <view class="return-shipment-row">
            <text class="return-shipment-label">承运商</text>
            <text class="return-shipment-value">{{ state.info.exchangeLogisticsName || '线下发货' }}</text>
          </view>
          <view class="return-shipment-row">
            <text class="return-shipment-label">运单号</text>
            <text class="return-shipment-value">{{ state.info.exchangeLogisticsNo }}</text>
          </view>
          <view v-if="state.info.exchangeDeliveryTime" class="return-shipment-row">
            <text class="return-shipment-label">发货时间</text>
            <text class="return-shipment-value">{{ sheep.$helper.timeFormat(state.info.exchangeDeliveryTime, 'yyyy-mm-dd hh:MM:ss') }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 操作区 -->
    <s-empty
      v-if="isEmpty(state.info) && state.loading"
      icon="/static/order-empty.png"
      text="暂无该订单售后详情"
    />
    <su-fixed bottom placeholder bg="bg-white" v-if="!isEmpty(state.info)">
      <view class="foot_box">
        <button
          class="ss-reset-button btn"
          v-if="state.info.buttons?.includes('cancel')"
          @tap="onApply(state.info.id)"
        >
          取消售后
        </button>
        <button
          class="ss-reset-button btn pickup-btn"
          v-if="state.info.buttons?.includes('delivery')"
          @tap="openReturnShipment"
        >
          {{ pickupStatus ? '查看取件详情' : state.info.way === 30 ? '预约上门取件' : '一键退货/自行寄回' }}
        </button>
        <button
          v-if="state.info.buttons?.includes('exchange-receive')"
          class="ss-reset-button btn pickup-btn"
          @tap="confirmExchangeReceipt"
        >确认收到换货商品</button>
        <button
          v-if="state.info.status === 62 && state.info.orderId"
          class="ss-reset-button btn"
          @tap="sheep.$router.go('/pages/order/detail', { id: state.info.orderId })"
        >
          返回订单查看售后选项
        </button>
        <button class="ss-reset-button btn contact" @tap="onContactKefu">
          <uni-icons type="headphones" size="16" /> 联系客服
        </button>
      </view>
    </su-fixed>
  </s-layout>
</template>

<script setup>
  import sheep from '@/sheep';
  import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app';
  import { computed, reactive } from 'vue';
  import SaleStatus from './sale-status.vue';
  import { isEmpty } from '@/sheep/helper/lodash';
  import {
    fen2yuan,
    formatAfterSaleStatusDescription,
    handleAfterSaleButtons,
  } from '@/sheep/hooks/useGoods';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';
  import { showKefuModal } from '@/sheep/hooks/useModal';

  const state = reactive({
    id: 0, // 售后编号
    info: {}, // 收货信息
    loading: false,
    latest: null,
    returnShipment: null,
  });
  const pickupStatus = computed(() => {
    const status = state.returnShipment?.status;
    return status && !['CREATE_FAILED', 'CANCELLED'].includes(status) ? returnShipmentStatus(status) : '';
  });
  let hasShown = false;
  let pageVisible = true;
  let refundTimer;
  function pauseRefundRefresh() {
    pageVisible = false;
    clearTimeout(refundTimer);
  }
  onHide(pauseRefundRefresh);
  onUnload(pauseRefundRefresh);

  function onContactKefu() {
    void showKefuModal({}, sheep.$router);
  }

  function onApply(id) {
    uni.showModal({
      title: '提示',
      content: '确定要取消此申请吗？',
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AfterSaleApi.cancelAfterSale(id);
        if (code === 0) {
          await sheep.$store('user').refreshOrderCount();
          await getDetail(id);
        }
      },
    });
  }

  // 复制
  const onCopy = () => {
    sheep.$helper.copyText(state.info.no);
  };

  function returnShipmentStatus(status) {
    return (
      {
        CREATING: '创建中',
        UNKNOWN: '处理中',
        PICKUP_PENDING: '运单已生成，等待顺丰更新物流',
        PICKED_UP: '已揽收',
        IN_TRANSIT: '运输中',
        DELIVERED: '已签收',
        CREATE_FAILED: '创建失败',
        CANCEL_REQUESTED: '取消中',
        CANCELLED: '已取消',
        EXCEPTION: '异常',
      }[status] ||
      status ||
      '未知'
    );
  }

  function feePayerText(value) {
    return (
      {
        MERCHANT: '商家承担',
        BUYER_PAY_ON_DELIVERY: '用户到付',
        BUYER_DEDUCT_REFUND: '从退款扣除',
        USER_PAY: '用户到付',
        REFUND_DEDUCT: '从退款扣除',
      }[value] ||
      value ||
      '以实际结算为准'
    );
  }

  function openReturnShipment() {
    sheep.$router.go('/pages/order/aftersale/return-delivery', { id: state.id });
  }

  function confirmExchangeReceipt() {
    uni.showModal({
      title: '确认收货',
      content: '确认已收到与原订单 SKU 规格、数量一致的替换商品吗？',
      success: async ({ confirm }) => {
        if (!confirm) return;
        const { code } = await AfterSaleApi.receiveExchangeAfterSale(state.id);
        if (code === 0) {
          await sheep.$store('user').refreshOrderCount();
          await getDetail(state.id);
        }
      },
    });
  }

  async function getDetail(id, refreshRefund = false) {
    clearTimeout(refundTimer);
    state.loading = true;
    const { code, data } = await AfterSaleApi.getAfterSale(id);
    if (code !== 0) {
      state.info = null;
      return;
    }
    if (pageVisible && data.status === 40) {
      refundTimer = setTimeout(() => getDetail(id, true), 5000);
      if (refreshRefund) return;
    }
    if (refreshRefund && data.status === 50) {
      void sheep.$store('user').refreshOrderCount();
    }
    state.info = data;
    handleAfterSaleButtons(state.info);
    try {
      const shipmentRes = await AfterSaleApi.getReturnShipment(id);
      state.returnShipment = shipmentRes.code === 0 ? shipmentRes.data : null;
    } catch {
      state.returnShipment = null;
    }

    const logs = await AfterSaleApi.getAfterSaleLogList(id).catch(() => null);
    state.latest = logs?.code === 0 ? logs.data?.[0] : null;
  }

  onLoad((options) => {
    if (!options.id) {
      sheep.$helper.toast(`缺少订单信息，请检查`);
      return;
    }
    state.id = options.id;
    getDetail(options.id);
  });

  onShow(async () => {
    pageVisible = true;
    if (!hasShown) {
      hasShown = true;
      return;
    }
    if (!state.id) {
      return;
    }
    await getDetail(state.id);
    await sheep.$store('user').refreshOrderCount();
  });
</script>

<style lang="scss" scoped>
  .content_box {
    background: #f6f6f7;
    color: #1c1c24;
    padding-bottom: 24rpx;
    font-size: 28rpx;
  }
  .progress, .aftersale-content, .order-shop {
    background: white;
    padding: 28rpx 38rpx;
    margin-bottom: 16rpx;
  }
  .section-title { font-weight: 600; font-size: 30rpx; margin-bottom: 24rpx; }
  .all, .time { font-size: 24rpx; font-weight: 400; color: #858590; }
  .time { margin: 12rpx 0 0 42rpx; }
  .latest { padding-left: 42rpx; position: relative; font-weight: 500; }
  .latest::before {
    content: '';
    position: absolute;
    left: 6rpx;
    top: 14rpx;
    width: 14rpx;
    height: 14rpx;
    background: #df1535;
    border-radius: 50%;
    box-shadow: 0 0 0 8rpx #ffe8ec;
  }
  .aftersale-money {
    background: white;
    padding: 0 38rpx;
    height: 104rpx;
    font-size: 30rpx;
    font-weight: 600;
    border-bottom: 1rpx solid #ededf1;
  }
  .aftersale-money--num { font-size: 44rpx; color: #df1535; font-variant-numeric: tabular-nums; }
  .aftersale-item { min-height: 70rpx; }
  .item-title { color: #797985; margin-right: 32rpx; flex-shrink: 0; }
  .item-content { flex: 1; text-align: right; word-break: break-all; }
  .copy-btn { font-size: 24rpx; color: #777783; line-height: 60rpx; margin: 0; }

  .return-shipment-card {
    margin: 16rpx 20rpx 0;
    padding: 24rpx 28rpx 0;
    border: 1rpx solid #f4e2de;
    border-radius: 20rpx;
    background: #fff;
  }

  .return-shipment-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20rpx;
    padding-bottom: 22rpx;
    border-bottom: 1rpx solid #f8e8e3;
  }

  .return-shipment-title {
    display: flex;
    align-items: center;
    gap: 12rpx;
    flex-shrink: 0;
    color: #292932;
    font-size: 30rpx;
    font-weight: 600;
  }

  .return-shipment-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44rpx;
    height: 44rpx;
    border-radius: 14rpx;
    background: #fff0eb;
    color: #c12e35;
    font-size: 26rpx;
  }

  .return-shipment-status {
    max-width: 58%;
    padding: 6rpx 14rpx;
    border-radius: 999rpx;
    background: #fff0eb;
    color: #c12e35;
    font-size: 24rpx;
    line-height: 32rpx;
    text-align: right;
  }

  .return-shipment-content {
    padding: 14rpx 0 6rpx;
  }

  .return-shipment-row {
    display: flex;
    align-items: flex-start;
    gap: 24rpx;
    padding: 10rpx 0;
    font-size: 26rpx;
    line-height: 38rpx;
  }

  .return-shipment-label {
    flex: 0 0 112rpx;
    color: #797985;
  }

  .return-shipment-value {
    flex: 1;
    min-width: 0;
    color: #3d3b45;
    text-align: right;
    word-break: break-all;
  }

  .return-shipment-link {
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    width: 100%;
    min-height: 80rpx;
    margin: 0;
    padding: 0;
    border-radius: 0;
    border-top: 1rpx solid #f8e8e3;
    color: #c12e35;
    font-size: 26rpx;
    font-weight: 500;
  }

  .foot_box {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 14rpx;
    padding: 18rpx 26rpx;
    background: #fff;
    border-top: 1rpx solid #ededf1;
    .btn {
      margin: 0;
      padding: 0 24rpx;
      border: 1rpx solid #dedee5;
      border-radius: 44rpx;
      line-height: 80rpx;
      font-size: 26rpx;
      color: #262631;
      white-space: nowrap;
    }
    .pickup-btn {
      flex: 1;
      color: #fff;
      font-weight: 600;
      background: linear-gradient(105deg, #d90d30, #ee435b);
      border: none;
      padding: 0 8rpx;
    }
    .contact { border: none; padding: 0 8rpx; }
  }
</style>
