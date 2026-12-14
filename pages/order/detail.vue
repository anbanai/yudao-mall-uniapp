<!-- 订单详情 -->
<template>
  <s-layout
    title="订单详情"
    class="index-wrap"
    :navbar="isCompletedOrder ? 'normal' : 'inner'"
    :class="{ completed: isCompletedOrder }"
  >
    <view v-if="!state.orderInfo.id" class="detail-loading">
      <uni-load-more v-if="!state.loadError" status="loading" />
      <text v-else>{{ state.loadError }}</text>
    </view>
    <template v-else>
      <view
        v-if="!isCompletedOrder"
        class="state-box ss-flex-col ss-col-center ss-row-right"
        :style="[
          {
            marginTop: -sheep.$platform.navbar + 'px',
            paddingTop: sheep.$platform.navbar + 'px',
          },
        ]"
      >
        <view class="ss-flex ss-m-t-32 ss-m-b-20">
          <image
            v-if="[0, 10, 20].includes(state.orderInfo.status)"
            class="state-img"
            :src="sheep.$url.static('/static/img/shop/order/order_loading.png')"
          />
          <!-- 已完成 -->
          <image
            v-else-if="state.orderInfo.status === 30"
            class="state-img"
            :src="sheep.$url.static('/static/img/shop/order/order_success.png')"
          />
          <!-- 已关闭 -->
          <image
            v-else-if="state.orderInfo.status === 40"
            class="state-img"
            :src="sheep.$url.static('/static/img/shop/order/order_close.png')"
          />
          <view class="ss-font-30">{{ formatOrderStatus(state.orderInfo) }}</view>
          <view
            v-if="
              combinationStatusLabel(state.orderInfo) &&
              combinationStatusLabel(state.orderInfo) !== formatOrderStatus(state.orderInfo)
            "
          >
            {{ combinationStatusLabel(state.orderInfo) }}
          </view>
        </view>
        <view class="ss-font-26 ss-m-x-20 state-description">
          {{ state.orderInfo.status === 0 ? '买家未付款，请及时付款' :
            state.orderInfo.status === 20 && formatOrderStatus(state.orderInfo) === '待收货'
              ? '商品已发货，请及时签收' : formatOrderStatusDescription(state.orderInfo) }}
        </view>
      </view>

      <view
        v-if="state.orderInfo.receiverAreaId > 0"
        :class="isCompletedOrder ? 'completed-delivery-section' : 'order-address-box'"
      >
        <view v-if="isCompletedOrder" class="completed-section-title">快递信息</view>
        <DeliverySummary :order="state.orderInfo" :compact="!isCompletedOrder" />
      </view>

      <view
        class="detail-goods"
        :style="[
          { marginTop: isCompletedOrder || state.orderInfo.receiverAreaId > 0 ? '0' : '-40rpx' },
        ]"
      >
        <view v-for="(group, index) in merchantGroups" :key="group.key">
          <view v-if="state.orderInfo.subOrders?.length > 1 && state.orderInfo.deliveryType === 1 && group.subOrder" class="merchant-logistics-row">
            <text>包裹 {{ group.subOrder.parcelIndex ?? index + 1 }}{{ group.subOrder.senderCity ? ' · ' + group.subOrder.senderCity + '发货' : '' }} · 运费 ¥{{ fen2yuan(group.subOrder.deliveryPrice) }}</text>
            <button v-if="group.subOrder.logisticsNo && (isCompletedOrder || !group.items.length)" class="ss-reset-button copy-btn"
              @tap.stop="openOrderLogistics(state.orderInfo.id, group.subOrder.id)">查看物流</button>
          </view>
          <template v-if="isCompletedOrder">
            <view class="merchant-heading" @tap="showFulfillment(group)">
              <text class="cicon-home-o merchant-heading-icon" />
              <text>{{ group.name }}</text>
              <text v-if="group.subOrder" class="cicon-forward" />
            </view>
            <view
              v-for="item in group.items"
              :key="item.id"
              class="completed-product-card"
              @tap="onGoodsDetail(item.spuId)"
            >
              <image
                class="completed-product-image"
                :src="sheep.$url.cdn(item.picUrl)"
                mode="aspectFill"
              />
              <view class="completed-product-main">
                <text class="completed-product-title">{{ item.spuName }}</text>
                <text class="completed-product-sku">{{ itemProperties(item) }}</text>
                <text v-if="singlePresale" class="presale">{{ singlePresale }}</text>
              </view>
              <view class="completed-product-actions">
                <button
                  v-if="afterSaleAction(item)"
                  class="ss-reset-button action-button"
                  @tap.stop="onApplyAfterSale(item)"
                >
                  {{ afterSaleAction(item) }}
                </button>
                <button
                  v-if="canCommentOnOrderItem(state.orderInfo, item)"
                  class="ss-reset-button action-button"
                  @tap.stop="onComment(state.orderInfo.id)"
                >
                  去评价
                </button>
                <button
                  v-else-if="isItemInAfterSale(item) && hasTracking(group) && (group.subOrder || item.subOrderId == null)"
                  class="ss-reset-button action-button"
                  @tap.stop="openOrderLogistics(state.orderInfo.id, group.subOrder?.id ?? null)"
                >
                  查看物流
                </button>
                <button
                  v-if="state.orderInfo.status === 30"
                  class="ss-reset-button action-button"
                  @tap.stop="onAddToCart(item)"
                >
                  加入购物车
                </button>
              </view>
              <text class="completed-product-price"
                >¥ {{ fen2yuan(item.price) }}
                <text class="product-count">x {{ item.count }}</text>
                <text class="completed-return">7天无理由退货</text>
              </text>
            </view>
          </template>
          <template v-else>
            <view
              class="merchant-heading"
              @tap="showFulfillment(group)"
            >
              <text class="cicon-home-o merchant-heading-icon" /><text>{{ group.name }}</text>
            </view>
            <view
              v-for="(item, itemIndex) in group.items"
              :key="item.id"
              class="order-product-card"
              @tap="onGoodsDetail(item.spuId)"
            >
              <image
                class="order-product-image"
                :src="sheep.$url.cdn(item.picUrl)"
                mode="aspectFill"
              />
              <view class="order-product-main">
                <text class="order-product-title">{{ item.spuName }}</text>
                <text class="order-product-sku">{{ itemProperties(item) }}</text>
                <view class="product-terms">
                  <text v-if="singlePresale" class="presale">{{ singlePresale }}</text>
                  <text v-if="!index && !itemIndex && secondsLeft != null" class="time-left">
                    {{ paymentCountdownText(secondsLeft, true) }}
                  </text>
                </view>
                <view class="order-product-price">
                  <text>¥ {{ fen2yuan(item.price) }} <text class="product-count">x {{ item.count }}</text></text>
                  <text class="return-label">7天无理由退货</text>
                </view>
              </view>
              <view class="order-product-actions">
                  <button
                    v-if="hasTracking(group)"
                    class="ss-reset-button action-button"
                    @tap.stop="openOrderLogistics(state.orderInfo.id, group.subOrder?.id)"
                  >
                    查看物流
                  </button>
                  <button
                    v-if="afterSaleAction(item)"
                    class="ss-reset-button action-button"
                    @tap.stop="onApplyAfterSale(item)"
                  >
                    {{ afterSaleAction(item) }}
                  </button>
                  <button
                    v-if="state.orderInfo.type === 0 && [0, 10, 20].includes(state.orderInfo.status)"
                    class="ss-reset-button action-button"
                    @tap.stop="onBuyAgain(item)"
                  >
                    再来一单
                  </button>
              </view>
            </view>
          </template>
        </view>
        <view v-if="isCompletedOrder" class="freight-row" @tap="onContactKefu">
          <text>退货包运费</text>
          <text class="freight-status"
            >{{ state.orderInfo.returnFreightStatusText || '咨询客服' }}
            <text class="cicon-forward"
          /></text>
        </view>
      </view>

      <view v-if="!isCompletedOrder && merchantGroups.length <= 1" class="merchant-section">
        <view v-for="group in merchantGroups" :key="group.key">
          <view class="merchant-heading" @tap="showFulfillment(group)">
            <text class="cicon-home-o merchant-heading-icon" /><text>{{ group.name }}</text>
            <text v-if="group.subOrder" class="cicon-forward" />
          </view>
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
      <view class="order-price-box">
        <view class="notice-item ss-flex ss-row-between">
          <text class="title">商品总额</text>
          <view class="ss-flex">
            <text class="detail">¥ {{ fen2yuan(state.orderInfo.totalPrice) }}</text>
          </view>
        </view>
        <view class="notice-item ss-flex ss-row-between">
          <text class="title">运费</text>
          <text class="detail">¥ {{ fen2yuan(state.orderInfo.deliveryPrice) }}</text>
        </view>
        <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.couponPrice > 0">
          <text class="title">优惠券金额</text>
          <text class="detail">-¥{{ fen2yuan(state.orderInfo.couponPrice) }}</text>
        </view>
        <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.pointPrice > 0">
          <text class="title">积分抵扣</text>
          <text class="detail">-¥{{ fen2yuan(state.orderInfo.pointPrice) }}</text>
        </view>
        <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.givePoint > 0">
          <text class="title">赠送积分</text>
          <text class="detail">
            {{ state.orderInfo.pointGiveTiming === 2 ? '收货后到账' : '支付后到账' }}
            {{ state.orderInfo.givePoint }} 分
          </text>
        </view>
        <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.discountPrice > 0">
          <text class="title">商品优惠</text>
          <text class="detail">−¥{{ fen2yuan(state.orderInfo.discountPrice) }}</text>
        </view>
        <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.vipPrice > 0">
          <text class="title">会员优惠</text>
          <text class="detail">-¥{{ fen2yuan(state.orderInfo.vipPrice) }}</text>
        </view>
        <view class="notice-item all-rpice-item ss-flex ss-m-t-20">
          <text class="title">{{ state.orderInfo.payStatus ? '实付金额' : '需付款' }}</text>
          <text class="detail paid-summary"
            >{{ state.orderInfo.productCount || state.orderInfo.items?.length || 0 }}件商品共
            <text class="all-price">¥ {{ fen2yuan(state.orderInfo.payPrice) }}</text></text
          >
        </view>
        <view
          class="notice-item all-rpice-item ss-flex ss-m-t-20"
          v-if="state.orderInfo.refundPrice > 0"
        >
          <text class="title">已退款</text>
          <text class="detail all-price">¥ {{ fen2yuan(state.orderInfo.refundPrice) }}</text>
        </view>
      </view>

      <!-- 订单信息 -->
      <view v-if="!isCompletedOrder" class="notice-box">
        <view class="notice-box__content">
          <view v-if="state.orderInfo.no" class="notice-item--center">
            <view class="ss-flex ss-flex-1">
              <text class="title">订单编号：</text>
              <text class="detail" @longpress.stop="onCopy">{{ state.orderInfo.no }}</text>
            </view>
            <button class="ss-reset-button copy-btn" @tap="onCopy">复制</button>
          </view>
          <view class="notice-item">
            <text class="title">下单时间：</text>
            <text class="detail">
              {{ sheep.$helper.timeFormat(state.orderInfo.createTime, 'yyyy-mm-dd hh:MM:ss') }}
            </text>
          </view>
          <view class="notice-item" v-if="state.orderInfo.payTime">
            <text class="title">支付时间：</text>
            <text class="detail">
              {{ sheep.$helper.timeFormat(state.orderInfo.payTime, 'yyyy-mm-dd hh:MM:ss') }}
            </text>
          </view>
          <view v-if="state.orderInfo.payStatus" class="notice-item">
            <text class="title">支付方式：</text>
            <text class="detail">{{ state.orderInfo.payChannelName || '-' }}</text>
          </view>
        </view>
      </view>

      <view class="contact-service-box" @tap="onContactKefu">
        <uni-icons class="contact-service-icon" type="chatbubble" size="30rpx" color="#333" />
        <text>联系客服</text>
      </view>

      <view v-if="state.orderInfo.userRemark" class="order-remark-section">
        <view class="completed-section-title">订单留言</view>
        <view class="order-remark-content">{{ state.orderInfo.userRemark }}</view>
      </view>

      <view
        v-if="isCompletedOrder && state.orderInfo.deliveryType === 1"
        class="number-protection-box"
      >
        <view class="number-protection-copy">
          <view class="number-protection-title">号码保护 <text class="cicon-info-o" /></view>
          <view class="number-protection-description">隐藏收货人真实手机号，保护隐私</view>
        </view>
        <text class="number-protection-status">{{
          state.orderInfo.numberProtectionStatusText || '状态待核实'
        }}</text>
      </view>

      <view v-if="isCompletedOrder" class="completed-order-info-box">
        <view class="completed-section-title">订单信息</view>
        <view class="completed-order-info-row" @tap="snapshotOpen = true">
          <text class="completed-info-label">交易快照：</text>
          <text class="completed-info-value"
            >发生交易争议时，可作为判断依据 <text class="cicon-forward"
          /></text>
        </view>
        <view class="completed-order-info-row">
          <text class="completed-info-label">订单编号：</text>
          <view class="completed-info-value">
            <text @longpress.stop="onCopy">{{ state.orderInfo.no }}</text>
            <button class="ss-reset-button inline-copy-button" @tap.stop="onCopy">
              复制
            </button>
          </view>
        </view>
        <view class="completed-order-info-row">
          <text class="completed-info-label">创建时间：</text>
          <text class="completed-info-value">{{
            formatOrderTime(state.orderInfo.createTime)
          }}</text>
        </view>
        <view class="completed-order-info-row">
          <text class="completed-info-label">付款时间：</text>
          <text class="completed-info-value">{{ formatOrderTime(state.orderInfo.payTime) }}</text>
        </view>
        <view class="completed-order-info-row">
          <text class="completed-info-label">发货时间：</text>
          <text class="completed-info-value">{{
            formatOrderTime(state.orderInfo.deliveryTime)
          }}</text>
        </view>
        <view class="completed-order-info-row">
          <text class="completed-info-label">完成时间：</text>
          <text class="completed-info-value">{{
            formatOrderTime(state.orderInfo.finishTime || state.orderInfo.receiveTime)
          }}</text>
        </view>
      </view>

      <!-- 底部按钮 -->
      <su-fixed
        bottom
        placeholder
        bg="bg-white"
        v-if="isCompletedOrder || state.orderInfo.buttons?.length"
      >
        <view class="footer-box ss-flex ss-col-center ss-row-right">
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
            v-if="state.orderInfo.buttons?.includes('express') && (isCompletedOrder ? !merchantGroups.some((group) => group.items.some((item) => isItemInAfterSale(item) && (group.subOrder || item.subOrderId == null)) && hasTracking(group)) : !merchantGroups.some(hasTracking))"
            @tap="onExpress(state.orderInfo.id)"
          >
            查看物流
          </button>
          <button
            class="ss-reset-button cancel-btn"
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
        <view class="completed-section-title">交易快照</view>
        <scroll-view scroll-y class="order-information-sheet">
          <view v-for="item in state.orderInfo.items" :key="item.id" class="snapshot-item">
            <view>{{ item.spuName }}</view
            ><view>{{ itemProperties(item) }}</view>
            <view>¥ {{ fen2yuan(item.price) }} × {{ item.count }}</view>
          </view>
        </scroll-view>
      </su-popup>
      <su-popup
        :show="!!selectedFulfillment"
        type="bottom"
        round="16"
        showClose
        @close="selectedFulfillment = null"
      >
        <view class="completed-section-title">履约信息</view>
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
            >给商家留言：{{ selectedFulfillment.subOrder.buyerRemark }}</view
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

  const headerBg = sheep.$url.css('/static/img/shop/order/order_bg.png');

  const state = reactive({
    orderInfo: {},
    loadError: '',
  });

  const now = usePaymentClock(() => [state.orderInfo]);
  const secondsLeft = computed(() => remainingPaymentSeconds(state.orderInfo, now.value));
  const isCompletedOrder = computed(() => state.orderInfo.status === 30);
  const merchantGroups = computed(() => orderFulfillmentGroups(state.orderInfo));
  const allItemsCommented = computed(
    () => !state.orderInfo.items?.some((item) => !item.commentStatus),
  );
  const snapshotOpen = ref(false);
  const selectedFulfillment = ref(null);
  const subOrder = computed(() => selectedFulfillment.value?.subOrder || {});

  function showFulfillment(group) {
    if (group.subOrder) selectedFulfillment.value = group;
  }

  function afterSaleAction(item) {
    if (item.afterSaleStatus === 10) return '售后中';
    if (item.afterSaleStatus === 20) return '退款成功';
    return canApplyAfterSale(state.orderInfo, item) ? '申请售后' : '';
  }

  const singlePresale = computed(() => {
    const order = state.orderInfo;
    return order.items?.length === 1 && order.preSaleDays > 0
      ? `预售 · 付款后${order.preSaleDays}天内发货` : '';
  });

  function hasTracking(group) {
    const order = state.orderInfo;
    const parcel = group.subOrder || order;
    return order.deliveryType === 1 && order.status !== 0 && Boolean(parcel.logisticsNo);
  }

  function onBuyAgain(item) {
    sheep.$router.go('/pages/order/confirm', {
      data: JSON.stringify({ items: [{ skuId: item.skuId, count: item.count }] }),
    });
  }

  // ========== 门店自提（核销） ==========
  const systemStore = ref({}); // 门店信息

  // 复制
  const onCopy = () => {
    sheep.$helper.copyOrderNo(state.orderInfo.no);
  };

  function itemProperties(item) {
    const [first, ...rest] = (item.properties || []).map((property) => property.valueName);
    return first ? [`【${first}】`, ...rest].join(' ') : '';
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
  .order-remark-section {
    margin: 20rpx;
    padding: 20rpx;
    background: #fff;
    border-radius: 10rpx;
  }

  .product-terms, .order-product-price {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4rpx;
    min-height: 30rpx;
    margin-top: 10rpx;
  }
  .presale {
    background: #fff1f1;
    color: #dc0015;
    font-size: 17rpx;
    padding: 3rpx 8rpx;
  }
  .time-left {
    margin-left: auto;
    color: #d90000;
    font-size: 22rpx;
  }
  .return-label, .completed-return {
    color: #ff9300;
    margin-left: auto;
    font-size: 23rpx;
  }
  .completed-return {
    display: block;
    margin-top: 42rpx;
    text-align: right;
  }

  .order-remark-content {
    color: #666;
    line-height: 1.6;
    word-break: break-word;
  }

  .detail-loading {
    text-align: center;
    padding: 100rpx 20rpx;
    color: #777;
  }
  .order-information-sheet {
    max-height: 65vh;
  }
  .snapshot-item {
    padding: 24rpx 32rpx;
    font-size: 28rpx;
    line-height: 1.6;
  }
  .index-wrap {
    color: #222;
    font-family: 'Helvetica Neue', 'PingFang SC', sans-serif;
    :deep(.page-body) {
      background-color: #f7f9fa;
    }
  }
  .state-box {
    box-sizing: border-box;
    width: 100%;
    color: rgba(#fff, 0.94);
    background: v-bind(headerBg) no-repeat center / 100% 100%,
      linear-gradient(90deg, #b92d33, #d56874);
    .state-description {
      margin-bottom: 64rpx;
    }
    .state-img {
      width: 60rpx;
      height: 60rpx;
      margin-right: 20rpx;
    }
  }
  .order-address-box {
    position: relative;
    margin: -50rpx 18rpx 14rpx;
  }
  .detail-goods,
  .notice-box,
  .order-price-box,
  .contact-service-box {
    margin: 0 18rpx;
    background: white;
  }
  .merchant-heading,
  .completed-section-title {
    display: flex;
    align-items: center;
    min-height: 76rpx;
    margin: 0 20rpx;
    border-bottom: 1rpx solid #f2f2f2;
    font-size: 28rpx;
    font-weight: 600;
  }
  .merchant-heading-icon {
    margin-right: 6rpx;
  }
  .order-product-card,
  .completed-product-card {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    box-sizing: border-box;
    padding: 0 20rpx 8rpx;
    min-height: 234rpx;
  }
  .order-product-image {
    width: 164rpx;
    height: 164rpx;
    margin-right: 22rpx;
    border-radius: 8rpx;
  }
  .order-product-main,
  .completed-product-main {
    flex: 1;
    min-width: 0;
  }
  .order-product-title,
  .completed-product-title {
    display: block;
    font-size: 28rpx;
    font-weight: 500;
    line-height: 38rpx;
  }
  .order-product-sku,
  .completed-product-sku {
    display: block;
    margin-top: 0;
    color: #999;
    font-size: 23rpx;
    line-height: 34rpx;
  }
  .order-product-price,
  .completed-product-price {
    font-size: 23rpx;
    line-height: 34rpx;
  }
  .product-count {
    color: #999;
  }
  .completed-product-actions,
  .order-product-actions {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 14rpx;
  }
  .order-product-actions {
    width: 100%;
    border-top: 1rpx solid #ddd;
    margin-top: 24rpx;
    padding-top: 26rpx;
    &:empty { display: none; }
  }
  .action-button {
    min-width: 136rpx;
    height: 50rpx;
    box-sizing: border-box;
    padding: 0 16rpx;
    border: 1rpx solid #ddd;
    border-radius: 28rpx;
    font-size: 23rpx;
    line-height: 48rpx;
  }
  .merchant-logistics-row,
  .notice-item--center,
  .notice-item {
    display: flex;
    align-items: center;
  }
  .merchant-logistics-row {
    justify-content: space-between;
    padding: 10rpx 20rpx;
    font-size: 25rpx;
  }
  .notice-box__content {
    padding: 12rpx 20rpx 22rpx;
  }
  .notice-box .notice-item--center,
  .notice-box .notice-item {
    min-height: 62rpx;
    font-size: 27rpx;
  }
  .notice-item--center .ss-flex-1 {
    flex: initial;
  }
  .notice-box .title,
  .order-price-box .title {
    color: #999;
  }
  .copy-btn {
    background: #eee;
    border-radius: 30rpx;
    margin-left: 12rpx;
    min-width: 96rpx;
    line-height: 50rpx;
    font-size: 22rpx;
  }
  .order-price-box {
    padding: 6rpx 26rpx 0 20rpx;
  }
  .order-price-box .notice-item {
    justify-content: space-between;
    min-height: 70rpx;
    font-size: 26rpx;
    margin: 0;
  }
  .paid-summary {
    font-size: 25rpx;
  }
  .all-price {
    color: #d60000;
    font-size: 36rpx;
    font-weight: 500;
  }
  .contact-service-box {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 84rpx;
    border-top: 1rpx solid #f5f5f5;
    font-size: 28rpx;
  }
  .contact-service-icon {
    margin-right: 8rpx;
  }
  .completed-delivery-section,
  .number-protection-box,
  .completed-order-info-box {
    margin-bottom: 14rpx;
    background: white;
  }
  .completed-section-title {
    margin: 0 32rpx;
    font-size: 30rpx;
  }
  .detail-goods .merchant-heading {
    border-bottom: 0;
    font-size: 30rpx;
  }
  .completed .detail-goods,
  .completed .order-price-box,
  .completed .contact-service-box {
    margin: 0;
  }
  .completed .merchant-heading {
    min-height: 86rpx;
    margin: 0 32rpx;
    font-size: 30rpx;
  }
  .completed-product-card {
    padding: 16rpx 32rpx;
    min-height: 262rpx;
  }
  .completed-product-image {
    width: 106rpx;
    height: 106rpx;
    margin-right: 12rpx;
  }
  .completed-product-main {
    padding-right: 8rpx;
  }
  .completed-product-actions {
    order: 1;
    width: 100%;
    margin-top: 52rpx;
  }
  .completed-product-actions .action-button {
    min-width: 150rpx;
    height: 56rpx;
    line-height: 54rpx;
    border-color: #eee;
  }
  .completed .order-price-box {
    padding: 0 44rpx 0 36rpx;
  }
  .freight-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 56rpx;
    padding: 0 32rpx;
    font-size: 26rpx;
  }
  .freight-status {
    color: #999;
  }
  .number-protection-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 124rpx;
    margin-top: 14rpx;
    padding: 0 32rpx;
    color: #999;
    font-size: 30rpx;
  }
  .number-protection-description {
    margin-top: 6rpx;
    font-size: 26rpx;
  }
  .number-protection-status {
    color: #222;
  }
  .completed-order-info-box {
    margin: 0;
    padding-bottom: 12rpx;
  }
  .completed-order-info-box .completed-section-title {
    min-height: 88rpx;
  }
  .completed-order-info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12rpx;
    min-height: 84rpx;
    padding: 0 32rpx;
    font-size: 32rpx;
  }
  .completed-info-label {
    flex-shrink: 0;
    color: #999;
  }
  .completed-info-value {
    text-align: right;
    overflow-wrap: anywhere;
  }
  .cicon-forward,
  .cicon-info-o {
    color: #999;
    font-size: 24rpx;
  }
  .inline-copy-button {
    display: inline-block;
    color: #b23b40;
    font-size: inherit;
    line-height: inherit;
    vertical-align: baseline;
  }
  .footer-box {
    justify-content: flex-end;
    flex-wrap: wrap;
    align-items: center;
    gap: 16rpx;
    padding: 16rpx 20rpx;
    background: #fff;
    border-top: 1rpx solid #eee;
  }
  .cancel-btn,
  .pay-btn {
    border: 1rpx solid #e8e8e8;
    border-radius: 48rpx;
    padding: 0 30rpx;
    line-height: 80rpx;
    font-size: 30rpx;
  }
</style>
