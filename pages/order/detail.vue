<!-- 订单详情 -->
<template>
  <s-layout title="订单详情" :navbar="state.orderInfo.id ? 'inner' : 'normal'">
    <view v-if="!state.orderInfo.id" class="detail-loading">
      <uni-load-more v-if="!state.loadError" status="loading" />
      <text v-else>{{ state.loadError }}</text>
    </view>
    <template v-else>
      <view class="order-banner">
        <view
          class="status-summary"
          :style="{ '--nav-height': sheep.$platform.navbar + 'px' }"
        >
          <view class="status-info">
            <view class="status-line">
              <text class="status-title">{{ formatOrderStatus(state.orderInfo) }}</text>
              <text
                v-if="
                  combinationStatusLabel(state.orderInfo) &&
                  combinationStatusLabel(state.orderInfo) !== formatOrderStatus(state.orderInfo)
                "
              >
                {{ combinationStatusLabel(state.orderInfo) }}
              </text>
            </view>
            <view class="status-description">
              {{ secondsLeft != null ? paymentCountdownText(secondsLeft) :
                state.orderInfo.status === 0 ? '买家未付款，请及时付款' :
                state.orderInfo.status === 20 && formatOrderStatus(state.orderInfo) === '待收货'
                  ? '商品已发货，请及时签收' : formatOrderStatusDescription(state.orderInfo) }}
            </view>
          </view>
          <text class="status-icon sicon-orders" aria-hidden="true" />
        </view>
        <view v-if="state.orderInfo.no" class="number-row">
          <text class="number-label">订单编号</text>
          <text class="serial" @tap.stop="onCopy" @longpress.stop="onCopy">{{ state.orderInfo.no }}</text>
          <button class="ss-reset-button number-copy _icon-copy-o" @tap.stop="onCopy">复制</button>
        </view>
      </view>
      <DeliverySummary v-if="state.orderInfo.receiverAreaId > 0" :order="state.orderInfo" />

      <view v-for="(group, index) in merchantGroups" :key="group.key" class="order-section">
        <view class="merchant-heading" @tap="showFulfillment(group)">
          <text class="cicon-home-o" />
          <text>{{ group.name }}</text>
          <text v-if="group.subOrder" class="cicon-forward" />
        </view>
        <view
          v-if="multipleParcels && group.subOrder"
          class="merchant-logistics-row"
        >
          <text>包裹 {{ group.subOrder.parcelIndex ?? index + 1 }}{{ group.subOrder.senderCity ? ' · ' + group.subOrder.senderCity + '发货' : '' }} · 运费 ¥{{ fen2yuan(group.subOrder.deliveryPrice) }}</text>
          <button
            v-if="group.subOrder.logisticsNo"
            class="ss-reset-button copy-btn"
            @tap.stop="openOrderLogistics(state.orderInfo.id, group.subOrder.id)"
          >查看物流</button>
        </view>
        <view v-for="(row, rowIndex) in group.reshipments" :key="row.id" class="reshipment">
          <view class="reshipment-title">
            <text>补寄包裹 {{ rowIndex + 1 }}</text>
            <button
              class="ss-reset-button copy-btn"
              @tap.stop="openOrderLogistics(state.orderInfo.id, row.subOrderId ?? null, row.id)"
            >查看物流 <text class="cicon-forward" /></button>
          </view>
          <view class="reshipment-number">
            <text>{{ row.logisticsName }} {{ row.logisticsNo }}</text>
            <button
              class="ss-reset-button copy-btn"
              @tap.stop="sheep.$helper.copyText(row.logisticsNo, '请长按物流单号选择复制')"
            >复制</button>
          </view>
        </view>
        <view v-for="item in group.items" :key="item.id" class="product">
          <view class="product-body" @tap="onGoodsDetail(item.spuId)">
            <image class="product-image" :src="sheep.$url.cdn(item.picUrl)" mode="aspectFill" />
            <view class="product-main">
              <view class="product-title">{{ item.spuName }}</view>
              <view class="product-spec">{{ itemProperties(item) }}</view>
              <view class="product-terms">
                <text class="unit-price">¥{{ fen2yuan(item.price) }}</text>
                <text class="product-count">×{{ item.count }}</text>
                <text class="return-label">7天无理由退货</text>
                <text v-if="singlePresale">{{ singlePresale }}</text>
              </view>
            </view>
          </view>
          <view class="product-actions">
            <button
              v-if="!isCompletedOrder && showItemTracking(group)"
              class="ss-reset-button action-button"
              @tap="openOrderLogistics(state.orderInfo.id, group.subOrder?.id)"
            >查看物流</button>
            <button
              v-if="afterSaleAction(item)"
              class="ss-reset-button action-button"
              @tap="onApplyAfterSale(item)"
            >{{ afterSaleAction(item) }}</button>
            <template v-if="isCompletedOrder">
              <button
                v-if="canCommentOnOrderItem(state.orderInfo, item)"
                class="ss-reset-button action-button"
                @tap="onComment(state.orderInfo.id)"
              >去评价</button>
              <button
                v-else-if="isItemInAfterSale(item) && showItemTracking(group) && (group.subOrder || item.subOrderId == null)"
                class="ss-reset-button action-button"
                @tap="openOrderLogistics(state.orderInfo.id, group.subOrder?.id ?? null)"
              >查看物流</button>
              <button class="ss-reset-button action-button buy-button" @tap="onAddToCart(item)">
                加入购物车
              </button>
            </template>
            <button
              v-else-if="state.orderInfo.type === 0 && [0, 10, 20].includes(state.orderInfo.status)"
              class="ss-reset-button action-button buy-button"
              @tap="onBuyAgain(item)"
            >再来一单</button>
          </view>
        </view>
        <view v-if="group.remark" class="remark-row">
          <text class="remark-label">订单备注</text>
          <text class="remark-content" :class="{ 'is-empty': !group.remark.text }">
            {{ group.remark.text || '暂未填写' }}
          </text>
          <button
            v-if="group.remark.editable"
            class="ss-reset-button remark-action"
            @tap.stop="openBuyerRemark(group.remark)"
          >{{ group.remark.text ? '修改' : '添加' }}</button>
        </view>
      </view>
      <!--  自提核销  -->
      <PickUpVerify
        v-show="state.orderInfo.deliveryType === 2"
        :order-info="state.orderInfo"
        :systemStore="systemStore"
        ref="pickUpVerifyRef"
      ></PickUpVerify>

      <!-- 价格信息 -->
      <view class="order-section order-price-box">
        <view class="section-title">费用明细</view>
        <view class="info-row">
          <text class="title">商品总额</text>
          <view class="ss-flex">
            <text class="detail">¥{{ fen2yuan(state.orderInfo.totalPrice) }}</text>
          </view>
        </view>
        <view class="info-row">
          <text class="title">运费</text>
          <text class="detail">¥{{ fen2yuan(state.orderInfo.deliveryPrice) }}</text>
        </view>
        <view class="info-row" v-if="state.orderInfo.couponPrice > 0">
          <text class="title">优惠券金额</text>
          <text class="detail">-¥{{ fen2yuan(state.orderInfo.couponPrice) }}</text>
        </view>
        <view class="info-row" v-if="state.orderInfo.pointPrice > 0">
          <text class="title">积分抵扣</text>
          <text class="detail">-¥{{ fen2yuan(state.orderInfo.pointPrice) }}</text>
        </view>
        <view class="info-row" v-if="state.orderInfo.givePoint > 0">
          <text class="title">赠送积分</text>
          <text class="detail">
            {{ state.orderInfo.pointGiveTiming === 2 ? '收货后到账' : '支付后到账' }}
            {{ state.orderInfo.givePoint }} 分
          </text>
        </view>
        <view class="info-row" v-if="state.orderInfo.discountPrice > 0">
          <text class="title">商品优惠</text>
          <text class="detail">−¥{{ fen2yuan(state.orderInfo.discountPrice) }}</text>
        </view>
        <view class="info-row" v-if="state.orderInfo.vipPrice > 0">
          <text class="title">会员优惠</text>
          <text class="detail">-¥{{ fen2yuan(state.orderInfo.vipPrice) }}</text>
        </view>
        <view class="info-row total-row">
          <text class="title">{{ state.orderInfo.payStatus ? '实付金额' : '需付款' }}</text>
          <text class="paid-summary"
            >{{ state.orderInfo.productCount || state.orderInfo.items?.length || 0 }} 件商品
            <text class="all-price">¥{{ fen2yuan(state.orderInfo.payPrice) }}</text></text
          >
        </view>
        <view
          class="info-row total-row"
          v-if="state.orderInfo.refundPrice > 0"
        >
          <text class="title">已退款</text>
          <text class="detail all-price">¥{{ fen2yuan(state.orderInfo.refundPrice) }}</text>
        </view>
      </view>

      <view class="order-section order-info">
        <view class="section-title">订单信息</view>
        <view class="info-row">
          <text class="title">创建时间</text>
          <text>{{ formatOrderTime(state.orderInfo.createTime) }}</text>
        </view>
        <view v-if="state.orderInfo.payTime" class="info-row">
          <text class="title">付款时间</text>
          <text>{{ formatOrderTime(state.orderInfo.payTime) }}</text>
        </view>
        <view v-if="state.orderInfo.payStatus && state.orderInfo.payChannelName" class="info-row">
          <text class="title">支付方式</text>
          <text>{{ state.orderInfo.payChannelName }}</text>
        </view>
        <view v-if="state.orderInfo.deliveryTime" class="info-row">
          <text class="title">发货时间</text>
          <text>{{ formatOrderTime(state.orderInfo.deliveryTime) }}</text>
        </view>
        <view v-if="isCompletedOrder" class="info-row">
          <text class="title">完成时间</text>
          <text>{{ formatOrderTime(state.orderInfo.finishTime || state.orderInfo.receiveTime) }}</text>
        </view>
        <view v-if="isCompletedOrder" class="info-row">
          <text class="title">售后申请截止时间</text>
          <text>{{ state.orderInfo.afterSaleExpireTime > now ? formatOrderTime(state.orderInfo.afterSaleExpireTime) : '已超过售后期' }}</text>
        </view>
        <view v-if="state.orderInfo.userRemark" class="info-row remark">
          <text class="title">订单备注</text>
          <text>{{ state.orderInfo.userRemark }}</text>
        </view>
        <view v-if="isCompletedOrder" class="info-row snapshot" @tap="snapshotOpen = true">
          <text class="title">交易快照</text>
          <text>查看快照 <text class="cicon-forward" /></text>
        </view>
      </view>

      <view v-if="isCompletedOrder" class="order-section services">
        <view class="info-row" @tap="onContactKefu">
          <text>退货包运费</text>
          <text>{{ state.orderInfo.returnFreightStatusText || '咨询客服' }} <text class="cicon-forward" /></text>
        </view>
        <view v-if="state.orderInfo.deliveryType === 1" class="info-row protection">
          <view>
            <view>号码保护 <text class="cicon-info-o" /></view>
            <view class="hint">隐藏收货人真实手机号，保护隐私</view>
          </view>
          <text>{{ state.orderInfo.numberProtectionStatusText || '状态待核实' }}</text>
        </view>
      </view>

      <!-- 底部按钮 -->
      <su-fixed bottom placeholder bg="bg-white">
        <view class="footer-box">
          <button class="ss-reset-button contact-service" @tap="onContactKefu">
            <uni-icons type="headphones" size="19" color="var(--ui-TC)" />
            <text>联系客服</text>
          </button>
          <button
            class="ss-reset-button cancel-btn"
            v-if="state.orderInfo.buttons?.includes('cancel')"
            @tap="onCancel(state.orderInfo.id)"
          >
            取消订单
          </button>
          <button
            class="ss-reset-button pay-btn ui-BG-Main-Gradient"
            v-if="state.orderInfo.buttons?.includes('pay') && secondsLeft !== 0"
            @tap="onPay(state.orderInfo.payOrderId)"
          >
            继续支付
          </button>
          <button
            class="ss-reset-button cancel-btn"
            v-if="state.orderInfo.buttons?.includes('combination')"
            @tap="
              sheep.$router.go('/pages/activity/groupon/detail', {
                id: state.orderInfo.combinationRecordId,
              })
            "
          >
            拼团详情
          </button>
          <button
            class="ss-reset-button cancel-btn"
            v-if="showFooterTracking"
            @tap="onExpress(state.orderInfo.id)"
          >
            查看物流
          </button>
          <button
            class="ss-reset-button pay-btn ui-BG-Main-Gradient"
            v-if="state.orderInfo.buttons?.includes('confirm')"
            @tap="onConfirm(state.orderInfo)"
          >
            确认收货
          </button>
          <button
            class="ss-reset-button cancel-btn"
            v-if="!isCompletedOrder && state.orderInfo.buttons?.includes('comment')"
            @tap="onComment(state.orderInfo.id)"
          >
            评价
          </button>
          <button
            v-if="state.orderInfo.buttons?.includes('delete')"
            class="ss-reset-button cancel-btn"
            @tap="onDelete(state.orderInfo.id)"
          >
            删除订单
          </button>
          <button
            v-if="isCompletedOrder && (state.orderInfo.buttons?.includes('comment') || allItemsCommented)"
            class="ss-reset-button cancel-btn"
            :class="{ 'ui-BG-Main-Gradient': !allItemsCommented }"
            :disabled="allItemsCommented"
            @tap="onComment(state.orderInfo.id)"
          >
            {{ allItemsCommented ? '已晒单' : '我要晒单' }}
          </button>
        </view>
      </su-fixed>
      <su-popup
        :show="snapshotOpen"
        type="bottom"
        round="16"
        showClose
        @close="snapshotOpen = false"
      >
        <view class="sheet-title">交易快照</view>
        <view class="snapshot-hint">发生交易争议时，可作为判断依据</view>
        <scroll-view scroll-y class="order-information-sheet">
          <view v-for="item in state.orderInfo.items" :key="item.id" class="snapshot-item">
            <view>{{ item.spuName }}</view
            ><view>{{ itemProperties(item) }}</view>
            <view>¥ {{ fen2yuan(item.price) }} × {{ item.count }}</view>
          </view>
        </scroll-view>
      </su-popup>
      <su-popup
        :show="!!remarkEditor"
        type="center"
        round="16"
        @close="closeBuyerRemark"
      >
        <view v-if="remarkEditor" class="remark-editor">
          <view class="section-title">订单备注 · {{ remarkEditor.name }}</view>
          <textarea
            v-model="remarkEditor.text"
            maxlength="200"
            placeholder="给该商家留言（选填）"
            :disabled="savingRemark"
          />
          <view class="remark-counter">{{ remarkEditor.text.length }}/200</view>
          <view v-if="state.orderInfo.userRemark" class="hint">原整单备注仍会保留，装箱明细只打印本商家的订单备注</view>
          <view class="remark-actions">
            <button class="ss-reset-button action-button" :disabled="savingRemark" @tap="closeBuyerRemark">取消</button>
            <button class="ss-reset-button action-button buy-button" :loading="savingRemark" :disabled="savingRemark" @tap="saveBuyerRemark">保存</button>
          </view>
        </view>
      </su-popup>
      <su-popup
        :show="!!selectedFulfillment"
        type="bottom"
        round="16"
        showClose
        @close="selectedFulfillment = null"
      >
        <view class="sheet-title">履约信息</view>
        <view v-if="selectedFulfillment" class="snapshot-item">
          <view>{{ selectedFulfillment.name }}</view>
          <view>履约单号：{{ selectedFulfillment.subOrder.no }}</view>
          <view
            >状态：{{
              formatOrderStatus(selectedFulfillment.subOrder, selectedFulfillment.items)
            }}</view
          >
          <view>实付：¥ {{ fen2yuan(selectedFulfillment.subOrder.payPrice) }}</view>
          <view v-if="selectedFulfillment.subOrder.buyerRemark"
            >订单备注：{{ selectedFulfillment.subOrder.buyerRemark }}</view
          >
          <view v-if="subOrder.logisticsNo" class="merchant-logistics-row">
            <text>物流单号：{{ subOrder.logisticsNo }}</text>
            <button
              class="ss-reset-button copy-btn"
              @tap.stop="openOrderLogistics(state.orderInfo.id, subOrder.id)"
            >
              查看物流
            </button>
            <button
              class="ss-reset-button copy-btn"
              @tap.stop="sheep.$helper.copyText(subOrder.logisticsNo, '请长按物流单号选择复制')"
            >
              复制
            </button>
          </view>
        </view>
      </su-popup>
    </template>
  </s-layout>
</template>

<script setup>
  import { usePaymentClock } from './hooks/usePaymentClock';
  import { canApplyAfterSale, canCommentOnOrderItem, combinationStatusLabel, isItemInAfterSale, paymentCountdownText, remainingPaymentSeconds } from '@/sheep/helper/orderStatus.mjs';
  import { orderFulfillmentGroups } from '@/sheep/helper/orderMerchant.mjs';
  import sheep from '@/sheep';
  import { onLoad, onShow } from '@dcloudio/uni-app';
  import { computed, nextTick, reactive, ref } from 'vue';
  // #ifdef MP-WEIXIN
  import { startWechatReceipt } from '@/sheep/helper/wechatOrderReceipt.mjs';
  // #endif
  import {
    fen2yuan,
    formatOrderStatus,
    formatOrderStatusDescription,
    handleOrderButtons,
  } from '@/sheep/hooks/useGoods';
  import OrderApi from '@/sheep/api/trade/order';
  import DeliveryApi from '@/sheep/api/trade/delivery';
  import PayOrderApi from '@/sheep/api/pay/order';
  import DeliverySummary from './components/DeliverySummary.vue';
  import PickUpVerify from '@/pages/order/pickUpVerify.vue';
  import { showKefuModal } from '@/sheep/hooks/useModal';
  import { openOrderLogistics } from './hooks/useOrderLogistics';
  import { parcelReshipments } from '@/sheep/helper/orderLogistics.mjs';

  const state = reactive({
    orderInfo: {},
    loadError: '',
  });

  const now = usePaymentClock(() => [state.orderInfo]);
  const secondsLeft = computed(() => remainingPaymentSeconds(state.orderInfo, now.value));
  const isCompletedOrder = computed(() => state.orderInfo.status === 30);
  const merchantGroups = computed(() =>
    orderFulfillmentGroups(state.orderInfo).map((group, index) => ({
      ...group,
      // 历史订单可能按商品商家展示多组，主单补寄只展示一次。
      reshipments: group.subOrder || index === 0
        ? parcelReshipments(state.orderInfo, group.subOrder?.id) : [],
    })),
  );
  const allItemsCommented = computed(
    () => !state.orderInfo.items?.some((item) => !item.commentStatus),
  );
  const snapshotOpen = ref(false);
  const selectedFulfillment = ref(null);
  const subOrder = computed(() => selectedFulfillment.value?.subOrder || {});

  const remarkEditor = ref(null);
  const savingRemark = ref(false);

  function openBuyerRemark(remark) {
    if (remark?.editable && !savingRemark.value) remarkEditor.value = { ...remark };
  }

  function closeBuyerRemark() {
    if (!savingRemark.value) remarkEditor.value = null;
  }

  async function saveBuyerRemark() {
    const remark = remarkEditor.value;
    if (!remark?.editable || savingRemark.value) return;
    const id = state.orderInfo.id;
    savingRemark.value = true;
    try {
      const response = await OrderApi.updateBuyerRemark({
        id,
        merchantId: remark.merchantId,
        buyerRemark: remark.text.trim(),
      });
      if (response?.code === 0) remarkEditor.value = null;
      if (response && state.orderInfo.id === id) await getOrderDetail(id);
    } catch {
      sheep.$helper.toast('备注保存失败，请稍后重试');
    } finally {
      savingRemark.value = false;
    }
  }

  function showFulfillment(group) {
    if (group.subOrder) selectedFulfillment.value = group;
  }

  function afterSaleAction(item) {
    if (item.afterSaleStatus === 10) return '售后中';
    if (item.afterSaleStatus === 20) return '退款成功';
    return canApplyAfterSale(state.orderInfo, item, now.value) ? '申请售后' : '';
  }

  const singlePresale = computed(() => {
    const order = state.orderInfo;
    return order.items?.length === 1 && order.preSaleDays > 0
      ? `预售 · 付款后${order.preSaleDays}天内发货` : '';
  });

  const multipleParcels = computed(
    () => state.orderInfo.deliveryType === 1 && state.orderInfo.subOrders?.length > 1,
  );

  function showItemTracking(group) {
    if (multipleParcels.value && group.subOrder) return false;
    const order = state.orderInfo;
    const parcel = group.subOrder || order;
    return order.deliveryType === 1 && order.status !== 0 && Boolean(parcel.logisticsNo);
  }

  const showFooterTracking = computed(() => {
    if (!state.orderInfo.buttons?.includes('express')) return false;
    return !merchantGroups.value.some((group) => {
      if (multipleParcels.value && group.subOrder?.logisticsNo) return true;
      if (!showItemTracking(group)) return false;
      return !isCompletedOrder.value || group.items.some(
        (item) => isItemInAfterSale(item) && (group.subOrder || item.subOrderId == null),
      );
    });
  });

  function onBuyAgain(item) {
    sheep.$router.go('/pages/order/confirm', {
      data: JSON.stringify({ items: [{ skuId: item.skuId, count: item.count }] }),
    });
  }

  // ========== 门店自提（核销） ==========
  const systemStore = ref({}); // 门店信息

  // 复制
  const onCopy = () => {
    sheep.$helper.copyText(state.orderInfo.no, '复制失败，请重试');
  };

  function itemProperties(item) {
    return (item.properties || []).map((property) => property.valueName).join(' · ');
  }

  function formatOrderTime(value) {
    return value ? sheep.$helper.timeFormat(value, 'yyyy-mm-dd hh:MM:ss') : '-';
  }

  function onApplyAfterSale(item) {
    if (item.afterSaleStatus === 10 || item.afterSaleStatus === 20) {
      sheep.$router.go('/pages/order/aftersale/detail', { id: item.afterSaleId });
      return;
    }
    sheep.$router.go('/pages/order/aftersale/apply', {
      orderId: state.orderInfo.id,
      itemId: item.id,
    });
  }

  async function onAddToCart(item) {
    await sheep.$store('cart').add({
      id: item.skuId,
      goods_num: item.count || 1,
    });
  }

  function onContactKefu() {
    void showKefuModal({}, sheep.$router);
  }

  function onDelete(orderId) {
    if (!state.orderInfo.buttons?.includes('delete')) {
      sheep.$helper.toast('目前仅支持删除已取消的订单');
      return;
    }
    uni.showModal({
      title: '提示',
      content: '确定要删除订单吗?',
      success: async (result) => {
        if (!result.confirm) return;
        const { code } = await OrderApi.deleteOrder(orderId);
        if (code === 0) {
          await sheep.$store('user').refreshOrderCount();
          sheep.$router.back();
        }
      },
    });
  }

  // 去支付
  function onPay(payOrderId) {
    now.value = Date.now();
    if (secondsLeft.value === 0) return;
    sheep.$router.go('/pages/pay/index', {
      id: payOrderId,
    });
  }

  // 查看商品
  function onGoodsDetail(id) {
    sheep.$router.go('/pages/goods/index', {
      id,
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
          await getOrderDetail(orderId);
        }
      },
    });
  }

  // 查看物流
  async function onExpress(id) {
    await openOrderLogistics(id);
  }

  // 确认收货
  async function onConfirm(order) {
    async function refreshAfterReceipt() {
      await sheep.$store('user').refreshOrderCount();
      await getOrderDetail(order.id);
    }

    async function receiveAndRefresh() {
      const { code, data } = await OrderApi.receiveOrder(order.id);
      if (code === 0 && data === true) {
        await refreshAfterReceipt();
      }
    }

    if (order.wechatReceipt?.required) {
      // #ifdef MP-WEIXIN
      if (
        startWechatReceipt(order, wx, refreshAfterReceipt, () => {
          sheep.$helper.toast('无法打开微信收货组件，请从微信服务通知确认收货');
        })
      ) {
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

  // 评价
  function onComment(id) {
    sheep.$router.go('/pages/goods/comment/add', {
      id,
    });
  }

  const pickUpVerifyRef = ref();
  let orderDetailRequest = 0;

  async function getOrderDetail(id) {
    const request = ++orderDetailRequest;
    // 对详情数据进行适配
    let res;
    try {
      if (state.comeinType === 'wechat') {
        // TODO 芋艿：【微信物流】微信场景下
        res = await OrderApi.getOrderDetail(id, {
          merchant_trade_no: state.merchantTradeNo,
        });
      } else {
        // 主动同步服务端可能异步更新的支付、发货状态
        res = await OrderApi.getOrderDetail(id, true);
      }
    } catch {
      if (request !== orderDetailRequest) return;
      state.orderInfo = {};
      state.loadError = '订单加载失败，请返回重试';
      return;
    }
    if (request !== orderDetailRequest) {
      return;
    }
    if (res?.code === 0 && res.data?.id) {
      state.loadError = '';
      state.orderInfo = res.data;
      if (remarkEditor.value && !merchantGroups.value.some(
        (group) => group.remark?.editable && group.remark.merchantId === remarkEditor.value.merchantId,
      )) {
        remarkEditor.value = null;
      }
      handleOrderButtons(state.orderInfo);
      systemStore.value = {};
      // 配送方式：门店自提
      if (res.data.pickUpStoreId) {
        let store;
        try {
          store = await DeliveryApi.getDeliveryPickUpStore(res.data.pickUpStoreId);
        } catch {
          // 门店资料查询失败时仍展示订单和核销码。
        }
        if (request !== orderDetailRequest) return;
        systemStore.value = store?.code === 0 ? store.data || {} : {};
      }
      if (state.orderInfo.deliveryType === 2 && state.orderInfo.payStatus) {
        await nextTick();
        if (request !== orderDetailRequest) return;
        pickUpVerifyRef.value && pickUpVerifyRef.value.markCode(res.data.pickUpVerifyCode);
      }
    } else {
      state.orderInfo = {};
      state.loadError = res?.code === 0 ? '订单不存在或已删除' : '订单加载失败，请返回重试';
    }
  }

  onShow(async () => {
    // 初次加载由 onLoad 负责，从售后或评价页返回时刷新详情。
    if (state.orderInfo.id) {
      await getOrderDetail(state.orderInfo.id);
      await sheep.$store('user').refreshOrderCount();
    }
  });

  onLoad(async (options) => {
    let id = 0;
    if (options.id) {
      id = options.id;
    }
    // 场景：例如说“微信小程序购物订单”
    // https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/business-capabilities/order_center/order_center.html
    // （小程序商品订单详情 path）配置参考：pages/order/detail?payOrderNo=${商品订单号} 。其中：${商品订单号} out_trade_no 为 payOrderNo
    if (!id && options.payOrderNo) {
      // 查询支付订单：根据 payOrderNo 取 merchantOrderId ，merchantOrderId 即 tradeOrderId
      let payOrder;
      try {
        payOrder = await PayOrderApi.getOrder(undefined, undefined, options.payOrderNo);
      } catch {
        state.loadError = '订单加载失败，请返回重试';
        return;
      }
      if (payOrder?.code !== 0) {
        state.loadError = '订单加载失败，请返回重试';
        return;
      }
      id = payOrder.data?.merchantOrderId;
      if (!id) {
        state.loadError = '订单不存在或已删除';
        return;
      }
    }
    if (!id) {
      state.loadError = '缺少订单编号';
      return;
    }
    await getOrderDetail(id);
  });
</script>

<style lang="scss" scoped>
  @import './order-summary.scss';

  .status-summary {
    padding: calc(var(--nav-height) + 12px) 22px 30px 18px;
    background: linear-gradient(112deg, var(--ui-BG-Main) 12%, var(--ui-BG-Main-2));
  }
  .status-icon {
    opacity: 0.65;
    font-size: 44px;
  }
  .status-description {
    font-size: 13px;
  }
  .number-row {
    border-radius: 8px 8px 0 0;
  }
  .order-section {
    padding: 14px 16px;
    margin-top: 10px;
  }

  .detail-loading {
    padding: 50px 18px;
    color: var(--ui-TC-2);
    text-align: center;
  }
  .reshipment {
    margin-top: 10px;
    padding: 4px 12px;
    border-radius: 8px;
    background: var(--ui-BG-1);
  }
  .reshipment-title {
    font-size: 14px;
    font-weight: 600;
  }
  .reshipment-number {
    color: var(--ui-TC-2);
    font-size: 13px;
  }
  .reshipment .copy-btn {
    flex: none;
    font-weight: 400;
  }
  .reshipment-title,
  .reshipment-number,
  .merchant-heading,
  .merchant-logistics-row,
  .product-body,
  .info-row,
  .footer-box {
    display: flex;
    align-items: center;
    gap: 10px;
    overflow-wrap: anywhere;
  }
  .merchant-heading {
    gap: 6px;
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
  }
  .cicon-home-o {
    font-size: 18px;
  }
  .cicon-forward, .cicon-info-o {
    color: var(--ui-TC-3);
    font-size: 13px;
  }
  .merchant-logistics-row {
    margin-top: 5px;
    color: var(--ui-TC-2);
    font-size: 13px;
    flex-wrap: wrap;
  }
  .copy-btn {
    color: var(--ui-BG-Main);
    margin-left: auto;
    font-size: 13px;
    line-height: 32px;
  }
  .product {
    padding-top: 14px;
  }
  .product + .product {
    margin-top: 14px;
    border-top: 1px solid var(--ui-BG-2);
  }
  .product-body {
    align-items: flex-start;
    gap: 12px;
  }
  .product-image {
    flex: none;
    width: 82px;
    height: 82px;
    border-radius: 8px;
    background: var(--ui-BG-1);
  }
  .product-main {
    flex: 1;
    min-width: 0;
    min-height: 82px;
    display: flex;
    flex-direction: column;
  }
  .product-title {
    font-weight: 500;
    line-height: 20px;
  }
  .unit-price {
    color: var(--ui-TC);
    font-size: 15px;
    font-weight: 600;
  }
  .product-count, .product-spec {
    color: var(--ui-TC-2);
    font-size: 12px;
  }
  .product-spec {
    margin: 3px 0 5px;
    line-height: 17px;
  }
  .product-terms {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    color: #995413;
    font-size: 12px;
    margin-top: auto;
  }
  .return-label {
    margin-left: auto;
    background: #f0f7f3;
    color: #357456;
    font-size: 11px;
    line-height: 18px;
    padding: 0 5px;
    border-radius: 4px;
  }
  .product-actions {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px;
  }
  .action-button, .cancel-btn, .pay-btn {
    background: var(--ui-BG-1);
    border-radius: 24px;
    font-size: 14px;
    line-height: 36px;
    padding: 0 16px;
  }
  .action-button {
    margin-top: 12px;
    padding: 0 14px;
    border: 1px solid var(--ui-BG-3);
    background: var(--ui-BG);
    min-width: 76px;
    font-size: 13px;
    line-height: 32px;
  }
  .buy-button {
    border-color: var(--ui-BG-Main-opacity-4);
    color: var(--ui-BG-Main);
  }
  .info-row {
    justify-content: space-between;
    min-height: 32px;
    font-variant-numeric: tabular-nums;
  }
  .info-row .title, .hint, .paid-summary {
    flex-shrink: 0;
    color: var(--ui-TC-2);
  }
  .total-row, .snapshot {
    margin-top: 9px;
    padding-top: 10px;
    border-top: 1px solid var(--ui-BG-2);
  }
  .total-row .title {
    color: var(--ui-TC);
    font-size: 15px;
    font-weight: 600;
  }
  .paid-summary {
    font-size: 13px;
  }
  .all-price {
    color: var(--ui-BG-Main);
    font-size: 21px;
    font-weight: 600;
    margin-left: 6px;
    white-space: nowrap;
  }
  .remark-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    padding: 8px 10px;
    border-radius: 6px;
    background: var(--ui-BG-2);
  }
  .remark-label {
    flex-shrink: 0;
    color: var(--ui-TC-2);
    font-size: 12px;
  }
  .remark-content {
    flex: 1;
    min-width: 0;
    color: var(--ui-TC-1);
    font-size: 12px;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .remark-content.is-empty {
    color: var(--ui-TC-2);
  }
  .remark-action {
    flex-shrink: 0;
    min-width: 0;
    height: 24px;
    padding: 0 9px;
    border: 1px solid var(--ui-BG-Main-opacity-4);
    border-radius: 12px;
    background: var(--ui-BG);
    color: var(--ui-BG-Main);
    font-size: 12px;
    line-height: 22px;
  }
  .remark-editor {
    width: 80vw;
    box-sizing: border-box;
    padding: 20px;
    background: var(--ui-BG);
    color: var(--ui-TC);
    border-radius: 16px;

    textarea {
      margin-top: 12px;
      width: 100%;
      box-sizing: border-box;
      padding: 10px;
      height: 110px;
      background: var(--ui-BG-2);
      border-radius: 8px;
      font-size: 14px;
    }
  }
  .remark-counter {
    text-align: right;
    font-size: 12px;
    color: var(--ui-TC-2);
    margin-top: 4px;
  }
  .remark-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 16px;
  }
  .snapshot, .services {
    color: var(--ui-TC);
  }
  .protection {
    margin-top: 8px;
  }
  .protection > text {
    flex-shrink: 0;
  }
  .hint {
    font-size: 12px;
  }
  .footer-box {
    flex-wrap: wrap;
    justify-content: flex-end;
    padding: 10px 18px;
    border-top: 1px solid var(--ui-BG-2);
    background: var(--ui-BG);
    color: var(--ui-TC);
  }
  .contact-service {
    margin-right: auto;
    gap: 5px;
    font-size: 14px;
    line-height: 38px;
  }
  .contact-service:only-child {
    width: 100%;
  }
  .order-information-sheet {
    max-height: 65vh;
  }
  .snapshot-item, .sheet-title {
    padding: 12px 18px;
    font-size: 14px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .sheet-title {
    font-size: 16px;
    font-weight: 600;
  }
  .snapshot-hint {
    padding: 0 18px;
    font-size: 13px;
    color: var(--ui-TC-2);
  }
</style>
