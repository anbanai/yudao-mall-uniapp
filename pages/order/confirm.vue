<template>
  <s-layout title="确认订单">
    <!-- 头部地址选择【配送地址】【自提地址】 -->
    <AddressSelection ref="addressSelection" v-model="addressState" :unsupported="state.deliveryUnsupported" />

    <!-- 商品信息 -->
    <view class="order-card-box">
      <view
        v-for="merchant in merchantGroups"
        :key="merchant.key"
        class="merchant-group"
      >
        <view class="merchant-name">
          <text class="cicon-home-o" /> {{ merchant.name }}
        </view>
        <view v-for="parcel in merchant.parcels" :key="parcel.key">
          <view v-if="addressState.deliveryType === 1 && parcel.senderCity" class="parcel-note">
            包裹 {{ parcel.parcelIndex }} · {{ parcel.senderCity }}发货
            <text v-if="state.quoteValid && addressState.addressInfo?.id"> · 运费 ¥{{ fen2yuan(parcel.deliveryPrice) }}</text>
          </view>
          <s-goods-item
            v-for="item in parcel.items"
            :key="item.skuId"
            :img="item.picUrl"
            :title="item.spuName"
            :skuText="item.properties.map((property) => property.valueName).join(' ')"
            :price="item.price"
            :num="item.count"
            marginBottom="0"
          />
        </view>
        <view v-if="merchant.id != null" class="order-item remark-row ss-flex ss-col-center ss-row-between">
          <view class="item-title">订单备注</view>
          <view class="remark-input">
            <uni-easyinput
              v-model="merchantRemarks[merchant.id]"
              maxlength="200"
              placeholder="给该商家留言（选填）"
              :inputBorder="false"
              :clearable="false"
            />
          </view>
        </view>
      </view>
      <template v-if="!merchantGroups.length">
        <s-goods-item
          v-for="item in state.orderInfo.items"
          :key="item.skuId"
          :img="item.picUrl"
          :title="item.spuName"
          :skuText="item.properties.map((property) => property.valueName).join(' ')"
          :price="item.price"
          :num="item.count"
          marginBottom="0"
        />
      </template>
    </view>

    <!-- 价格信息 -->
    <view v-if="!state.deliveryUnsupported" class="total-card-box">
      <view class="total-box-content border-bottom">
        <view class="order-item ss-flex ss-col-center ss-row-between">
          <view class="item-title">商品金额</view>
          <view class="ss-flex ss-col-center">
            <text class="item-value">
              {{ state.quoteValid && state.orderInfo.price.totalPrice != null ? '￥' + fen2yuan(state.orderInfo.price.totalPrice) : '待计价' }}
            </text>
          </view>
        </view>
        <view
          v-if="state.orderPayload.pointActivityId"
          class="order-item ss-flex ss-col-center ss-row-between"
        >
          <view class="item-title">兑换积分</view>
          <view class="ss-flex ss-col-center">
            <image
              :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
              class="score-img"
            />
            <text class="item-value">
              {{ state.orderInfo.usePoint }}
            </text>
          </view>
        </view>
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="state.orderPayload.pointActivityId"
        >
          <view class="item-title">积分抵扣</view>
          <view class="ss-flex ss-col-center">
            <image
              :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
              class="score-img"
            />
            <text class="item-value">
              {{ Math.max((state.orderInfo.totalPoint || 0) - (state.orderInfo.usePoint || 0), 0) }}
            </text>
          </view>
        </view>
        <view
          class="order-item point-order-item ss-flex ss-col-center ss-row-between"
          v-if="state.orderInfo.type === 0"
        >
          <view class="item-title">积分抵扣</view>
          <view class="point-control ss-flex ss-col-center">
            <view class="point-detail" :class="pointView.disabled ? 'text-disabled' : ''">
              <view>{{ pointView.summary }}</view>
              <view v-if="pointView.remainingText">{{ pointView.remainingText }}</view>
            </view>
            <checkbox-group @change="changeIntegral">
              <checkbox
                value="point"
                :checked="state.pointStatus && !pointView.disabled"
                :disabled="pointView.disabled || state.settling"
              />
            </checkbox-group>
          </view>
        </view>
        <!-- 快递配置时，信息的展示 -->
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="addressState.deliveryType === 1"
        >
          <view class="item-title">运费</view>
          <view class="ss-flex ss-col-center">
            <text class="item-value" v-if="!state.quoteValid || state.orderInfo.price.deliveryPrice == null">待计价</text>
            <text class="item-value" v-else-if="state.orderInfo.price.deliveryPrice > 0">
              +￥{{ fen2yuan(state.orderInfo.price.deliveryPrice) }}
            </text>
            <view class="item-value" v-else>免运费</view>
          </view>
        </view>
        <view v-if="shippingNotice" class="shipping-notice">{{ shippingNotice }}</view>
        <!-- 门店自提时，需要填写姓名和手机号 -->
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="addressState.deliveryType === 2"
        >
          <view class="item-title">联系人</view>
          <view class="ss-flex ss-col-center">
            <uni-easyinput
              maxlength="20"
              placeholder="请填写您的联系姓名"
              v-model="addressState.receiverName"
              :inputBorder="false"
              :clearable="false"
            />
          </view>
        </view>
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="addressState.deliveryType === 2"
        >
          <view class="item-title">联系电话</view>
          <view class="ss-flex ss-col-center">
            <uni-easyinput
              maxlength="20"
              placeholder="请填写您的联系电话"
              v-model="addressState.receiverMobile"
              :inputBorder="false"
              :clearable="false"
            />
          </view>
        </view>
        <!-- 优惠劵：只有 type = 0 普通订单（非拼团、秒杀、砍价），才可以使用优惠劵 -->
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="state.orderInfo.type === 0"
        >
          <view class="item-title">优惠券</view>
          <view class="ss-flex ss-col-center" @tap="state.showCoupon = true">
            <text class="item-value" :class="availableCount ? 'text-red' : 'text-disabled'">
              {{ availableCount ? availableCount + ' 张可用' : '暂无可用优惠券' }}
            </text>
            <text class="_icon-forward item-icon" />
          </view>
        </view>
        <view v-if="usedCouponCount" class="coupon-used" @tap="state.showCoupon = true">
          <text class="coupon-saving">已使用{{ usedCouponCount }}张优惠券</text>
        </view>
        <view v-for="(reason, couponId) in state.orderInfo.couponExclusionReasons || {}" :key="couponId" class="coupon-exclusion">
          {{ couponName(couponId) }}未生效：{{ reason }}
        </view>
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="state.orderInfo.price.discountPrice > 0"
        >
          <view class="item-title">活动优惠</view>
          <view class="ss-flex ss-col-center" @tap="state.showDiscount = true">
            <text class="item-value text-red">
              -￥{{ fen2yuan(state.orderInfo.price.discountPrice) }}
            </text>
            <text class="_icon-forward item-icon" />
          </view>
        </view>
        <view
          class="order-item ss-flex ss-col-center ss-row-between"
          v-if="state.orderInfo.price.vipPrice > 0"
        >
          <view class="item-title">会员优惠</view>
          <view class="ss-flex ss-col-center">
            <text class="item-value text-red">
              -￥{{ fen2yuan(state.orderInfo.price.vipPrice) }}
            </text>
          </view>
        </view>
      </view>
      <view class="total-box-footer ss-font-28 ss-flex ss-row-right ss-col-center">
        <view class="item-count">
          共{{ state.orderInfo.items.reduce((acc, item) => acc + item.count, 0) }}件
        </view>
        <view>合计：</view>
        <view class="total-num text-red"> {{ state.quoteValid ? `￥${fen2yuan(state.orderInfo.price.payPrice)}` : '待计价' }}</view>
      </view>
    </view>

    <!-- 选择优惠券弹框 -->
    <s-coupon-select
      v-model="state.couponInfo"
      :selectedIds="state.orderPayload.couponIds || []"
      :show="state.showCoupon"
      @confirm="onSelectCoupon"
      @close="state.showCoupon = false"
    />

    <!-- 满额折扣弹框 -->
    <s-discount-list
      v-model="state.orderInfo"
      :show="state.showDiscount"
      @close="state.showDiscount = false"
    />

    <!-- 底部 -->
    <su-fixed bottom :opacity="false" bg="bg-white" placeholder :noFixed="false" :index="200">
      <view v-if="state.deliveryUnsupported" class="delivery-warning" @tap="addressSelection.onSelectAddress()">
        当前收货地址不支持配送，请修改收货地址 <text class="cicon-forward" />
      </view>
      <view class="footer-box border-top ss-flex ss-row-between ss-col-center">
        <view v-if="!state.deliveryUnsupported" class="total-box-footer ss-flex ss-col-center">
          <view class="total-num ss-font-30 text-red">
            {{ state.quoteValid ? `￥${fen2yuan(state.orderInfo.price.payPrice)}` : '待计价' }}
          </view>
          <text v-if="usedCouponCount" class="coupon-saving">
            已优惠￥{{ fen2yuanSimple(state.orderInfo.price.couponPrice) }}
          </text>
        </view>
        <button
          class="ss-reset-button submit-btn"
          :class="{ 'delivery-blocked': state.deliveryUnsupported }"
          :disabled="state.submitting || state.settling || state.deliveryUnsupported"
          :loading="state.submitting"
          @tap="onConfirm"
        >
          {{ state.submitting ? '提交中' : state.quoteValid || state.deliveryUnsupported ? '提交订单' : '重新计价' }}
        </button>
      </view>
    </su-fixed>
  </s-layout>
</template>

<script setup>
  import { buildMerchantRemarks, groupOrderItems, groupShippingOrigins } from '@/sheep/helper/orderMerchant.mjs';
  import { getOrderShippingNotice } from '@/sheep/helper/orderShippingNotice.mjs';
  import SDiscountList from './components/s-discount-list.vue';
  import SCouponSelect from './components/s-coupon-select.vue';
  import { computed, reactive, ref, watch } from 'vue';
  import { onLoad } from '@dcloudio/uni-app';
  import AddressSelection from '@/pages/order/addressSelection.vue';
  import sheep from '@/sheep';
  import AddressApi from '@/sheep/api/member/address';
  import OrderApi from '@/sheep/api/trade/order';
  import TradeConfigApi from '@/sheep/api/trade/config';
  import { fen2yuan, fen2yuanSimple } from '@/sheep/hooks/useGoods';
  import { DeliveryTypeEnum } from '@/sheep/helper/const';
  import {
    createExclusiveRunner,
    createOrderPointFlow,
    getPointView,
    isOrderPriceChanged,
  } from '@/sheep/helper/orderPoints.mjs';

  const DELIVERY_AREA_UNSUPPORTED = 1011003007;
  const addressSelection = ref(null);
  const state = reactive({
    orderPayload: {},
    orderInfo: {
      items: [], // 商品项列表
      price: {}, // 价格信息
    },
    showCoupon: false, // 是否展示优惠劵
    couponInfo: [], // 优惠劵列表
    showDiscount: false, // 是否展示营销活动
    // ========== 积分 ==========
    pointStatus: false, //是否使用积分
    settling: false,
    quoteValid: false,
    deliveryUnsupported: false,
    submitting: false,
    deliveryShippingNotice: '',
  });

  const merchantRemarks = reactive({});
  const merchantGroups = computed(() => {
    let parcelIndex = 0;
    return groupOrderItems(state.orderInfo.items).map((merchant) => ({
      ...merchant,
      parcels: groupShippingOrigins(merchant.items).map((parcel) => ({
        ...parcel,
        parcelIndex: ++parcelIndex,
      })),
    }));
  });

  const addressState = ref({
    addressInfo: {}, // 选择的收货地址
    deliveryType: DeliveryTypeEnum.EXPRESS.type,
    pickUpInfo: {}, // 选择的自提门店信息
    receiverName: '', // 收件人名称
    receiverMobile: '', // 收件人手机
  });

  const shippingNotice = computed(() =>
    getOrderShippingNotice(state.deliveryShippingNotice, addressState.value.deliveryType),
  );

  const pointView = computed(() => getPointView(state.orderInfo, state.pointStatus));
  const availableCount = computed(() => state.couponInfo.filter((coupon) => coupon.match).length);
  const usedCouponCount = computed(() =>
    state.quoteValid && state.orderInfo.type === 0 && state.orderInfo.price.couponPrice > 0
      ? state.orderPayload.couponIds?.length || 0
      : 0,
  );

  function couponName(id) {
    return state.couponInfo.find((coupon) => String(coupon.id) === String(id))?.name || '优惠券';
  }

  function buildDeliveryPayload() {
    const { deliveryType, pickUpInfo, receiverName, receiverMobile } = addressState.value;
    if (deliveryType === 2) {
      return { deliveryType, pickUpStoreId: pickUpInfo.id, receiverName, receiverMobile };
    }
    return { deliveryType, addressId: addressState.value.addressInfo.id };
  }

  function buildSettlementPayload() {
    return {
      items: state.orderPayload.items,
      couponId: state.orderPayload.couponId,
      couponIds: state.orderPayload.couponIds || [],
      ...buildDeliveryPayload(),
      pointStatus: state.pointStatus,
      combinationActivityId: state.orderPayload.combinationActivityId,
      combinationHeadId: state.orderPayload.combinationHeadId,
      seckillActivityId: state.orderPayload.seckillActivityId,
      pointActivityId: state.orderPayload.pointActivityId,
    };
  }

  async function requestSettlement(couponIds) {
    const payload = buildSettlementPayload();
    if (couponIds) {
      payload.couponIds = couponIds;
      payload.couponId = couponIds[0];
    }
    const response = await OrderApi.settlementOrder(payload, DELIVERY_AREA_UNSUPPORTED);
    if (response?.code === 0 && !Array.isArray(response.data.effectiveCouponIds)) {
      // 旧版结算接口只支持单券，优惠金额可用于确认是否生效。
      const effective = payload.couponId && response.data.price?.couponPrice > 0;
      response.data.effectiveCouponIds = effective ? [payload.couponId] : [];
    }
    return response;
  }

  function applySettlement(data) {
    state.orderInfo = data;
    const exclusions = data.couponExclusionReasons || {};
    state.couponInfo = (data.coupons || []).map((coupon) => ({
      ...coupon,
      mismatchReason: exclusions[coupon.id] || coupon.mismatchReason,
    }));
    state.orderPayload.couponIds = [...(data.effectiveCouponIds || [])];
    state.orderPayload.couponId = state.orderPayload.couponIds[0];
    if (data.address) {
      addressState.value.addressInfo = data.address;
    }
  }

  const pointFlow = createOrderPointFlow({
    getSelected: () => state.pointStatus,
    setSelected: (value) => {
      state.pointStatus = value;
    },
    getSettlement: () => state.orderInfo,
    applySettlement(data) {
      applySettlement(data);
      state.quoteValid = data.price?.payPrice != null;
    },
    requestSettlement,
  });

  function handleDeliveryError(code) {
    if (Number(code) !== DELIVERY_AREA_UNSUPPORTED ||
        addressState.value.deliveryType !== DeliveryTypeEnum.EXPRESS.type) return;
    state.deliveryUnsupported = true;
    state.quoteValid = false;
    state.showCoupon = false;
    state.showDiscount = false;
    if (!state.orderInfo.items.length) void loadItemPreview();
  }

  // 默认地址无法配送时，单独加载不含配送的商品预览。只取商品行，不能用预览价下单。
  async function loadItemPreview() {
    const address = addressState.value;
    const payload = buildSettlementPayload();
    delete payload.deliveryType;
    delete payload.addressId;
    try {
      const preview = await OrderApi.settlementOrder(payload, DELIVERY_AREA_UNSUPPORTED, true);
      if (preview?.code === 0 && address === addressState.value && state.deliveryUnsupported) {
        state.orderInfo.items = preview.data.items || [];
      }
    } catch {
      // 商品预览失败不影响更换收货地址。
    }
  }

  async function runSettlement(action) {
    const pending = action();
    state.settling = pointFlow.isSettling();
    const result = await pending;
    if (!result.stale) handleDeliveryError(result.response?.code);
    state.settling = pointFlow.isSettling();
    return result;
  }

  const changeIntegral = async (event) => {
    const checked = event.detail.value.includes('point');
    await runSettlement(() => pointFlow.toggle(checked));
  };

  // 选择优惠券
  async function onSelectCoupon(couponIds) {
    const result = await runSettlement(() =>
      pointFlow.refresh(undefined, () => requestSettlement(couponIds || [])),
    );
    if (result.ok) state.showCoupon = false;
  }

  // 提交订单
  function onConfirm() {
    if (state.submitting || state.settling || state.deliveryUnsupported) {
      return;
    }
    if (!state.quoteValid) {
      return getOrderInfo();
    }
    if (
      ![DeliveryTypeEnum.EXPRESS.type, DeliveryTypeEnum.PICK_UP.type].includes(
        addressState.value.deliveryType,
      )
    ) {
      sheep.$helper.toast('请选择配送方式');
      return;
    }
    if (addressState.value.deliveryType === 1 && !addressState.value.addressInfo.id) {
      sheep.$helper.toast('请选择收货地址');
      return;
    }
    if (addressState.value.deliveryType === 2) {
      if (!addressState.value.pickUpInfo.id) {
        sheep.$helper.toast('请选择自提门店地址');
        return;
      }
      if (addressState.value.receiverName === '' || addressState.value.receiverMobile === '') {
        sheep.$helper.toast('请填写联系人或联系人电话');
        return;
      }
      if (!/^[\u4e00-\u9fa5\w]{2,16}$/.test(addressState.value.receiverName)) {
        sheep.$helper.toast('请填写您的真实姓名');
        return;
      }
      if (!/^1(3|4|5|7|8|9|6)\d{9}$/.test(addressState.value.receiverMobile)) {
        sheep.$helper.toast('请填写正确的手机号');
        return;
      }
    }
    void submitOrder();
  }

  // 创建订单&跳转
  async function submitOrderOnce() {
    if (!state.quoteValid || state.settling) return;
    const submittedAddress = addressState.value;
    const { code, data } = await OrderApi.createOrder({
      items: state.orderPayload.items,
      couponId: state.orderPayload.couponId,
      couponIds: state.orderPayload.couponIds || [],
      merchantRemarks: buildMerchantRemarks(merchantGroups.value, merchantRemarks),
      ...buildDeliveryPayload(),
      pointStatus: state.pointStatus && state.orderInfo.usePoint > 0,
      combinationActivityId: state.orderPayload.combinationActivityId,
      combinationHeadId: state.orderPayload.combinationHeadId,
      seckillActivityId: state.orderPayload.seckillActivityId,
      pointActivityId: state.orderPayload.pointActivityId,
      expectedPayPrice: state.orderInfo.price.payPrice,
      expectedUsePoint: state.orderInfo.usePoint || 0,
    }, DELIVERY_AREA_UNSUPPORTED);
    if (submittedAddress === addressState.value) handleDeliveryError(code);
    if (isOrderPriceChanged(code)) {
      await getOrderInfo();
      sheep.$helper.toast('订单价格或积分抵扣已变化，请重新确认');
      return;
    }
    if (code !== 0) {
      return;
    }
    // 更新购物车列表，如果来自购物车
    if (state.orderPayload.items[0].cartId > 0) {
      sheep.$store('cart').getList();
    }

    // 跳转到支付页面
    if (data.payOrderId && data.payOrderId > 0) {
      sheep.$router.redirect('/pages/pay/index', {
        id: data.payOrderId,
      });
    } else {
      sheep.$router.redirect('/pages/order/detail', {
        id: data.id,
      });
    }
  }

  const submitRunner = createExclusiveRunner(submitOrderOnce);

  async function submitOrder() {
    const pending = submitRunner.run();
    state.submitting = submitRunner.isRunning();
    try {
      return await pending;
    } finally {
      state.submitting = submitRunner.isRunning();
    }
  }

  // 检查库存 & 计算订单价格
  async function getOrderInfo() {
    state.deliveryUnsupported = false;
    state.quoteValid = false;
    return runSettlement(() => pointFlow.refresh());
  }

  onLoad(async (options) => {
    // 解析参数
    if (!options.data) {
      sheep.$helper.toast('参数不正确，请检查！');
      return;
    }
    state.orderPayload = JSON.parse(options.data);
    addressState.value.addressInfo = state.orderPayload.addressInfo || {};

    // 页面进入时优先使用上游传入地址，否则自动带入默认地址。
    if (!addressState.value.addressInfo.id) {
      try {
        const { code: addressCode, data: addressList } = await AddressApi.getAddressList();
        if (addressCode === 0 && Array.isArray(addressList) && addressList.length > 0) {
          addressState.value.addressInfo =
            addressList.find((address) => address.defaultStatus) || addressList[0];
        }
      } catch {
        // 自动回填失败时仍继续初始化，用户可以手动选择或新增地址。
      }
    }

    // 获取交易配置
    const { data, code } = await TradeConfigApi.getTradeConfig();
    if (code === 0) {
      state.deliveryShippingNotice = data.deliveryShippingNotice || '';
    }

    addressState.value.deliveryType = DeliveryTypeEnum.EXPRESS.type;
    await getOrderInfo();
  });

  // 使用 watch 监听地址和配送方式的变化
  watch(addressState, async (newAddress, oldAddress) => {
    // 如果收货地址或配送方式有变化，则重新计算价格
    if (
      newAddress.addressInfo !== oldAddress.addressInfo ||
      newAddress.deliveryType !== oldAddress.deliveryType ||
      newAddress.pickUpInfo.id !== oldAddress.pickUpInfo.id
    ) {
      await getOrderInfo();
    }
  }, { flush: 'sync' });
</script>

<style lang="scss" scoped>
  .delivery-warning {
    padding: 10px 16px;
    color: #a24b0b;
    background: #fff9e8;
    font-size: 13px;
    line-height: 20px;
  }

  .shipping-notice {
    margin: 0 0 8px;
    padding: 8px 10px;
    border-radius: 6px;
    background: #fff7ec;
    color: #885323;
    font-size: 12px;
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .coupon-used {
    text-align: right;
    margin-top: -12rpx;
    padding-bottom: 10px;
  }
  .coupon-saving {
    display: inline-block;
    background: #ffe2e2;
    color: #cd2424;
    margin-left: 12rpx;
    padding: 0 12rpx;
    border-radius: 16rpx;
    font-size: 12px;
    line-height: 20px;
  }
  .coupon-used .coupon-saving {
    padding: 0 30rpx;
  }

  .coupon-exclusion {
    padding: 0 20rpx 12rpx;
    color: #a34a35;
    font-size: 22rpx;
    line-height: 1.5;
  }
</style>

<style lang="scss" scoped>
  :deep() {
    .uni-input-wrapper {
      width: 320rpx;
    }

    .uni-easyinput__content-input {
      font-size: 28rpx;
      height: 72rpx;
      text-align: right !important;
      padding-right: 0 !important;

      .uni-input-input {
        font-weight: 500;
        color: #333333;
        font-size: 26rpx;
        height: 32rpx;
        margin-top: 4rpx;
      }
    }

    .uni-easyinput__content {
      display: flex !important;
      align-items: center !important;
      justify-content: right !important;
    }
  }

  .score-img {
    width: 36rpx;
    height: 36rpx;
    margin: 0 4rpx;
  }

  .order-card-box, .total-card-box {
    margin-bottom: 10px;
    padding: 0 16px;
    background: var(--ui-BG);
  }

  .merchant-group {
    padding: 14px 0 4px;
    margin: 0 -10px;
  }

  .merchant-group + .merchant-group, .remark-row {
    border-top: 1px solid var(--ui-BG-2);
  }

  .remark-row {
    margin: 0 10px;
  }

  .parcel-note {
    margin: 0 10px 2px;
    font-size: 13px;
    line-height: 20px;
    color: var(--ui-TC-2);
  }

  .merchant-name {
    margin: 0 10px 5px;
    font-size: 16px;
    line-height: 24px;
    font-weight: 600;
  }

  .order-item.point-order-item {
    min-height: 44px;
    height: auto;
    padding: 12rpx 0;
    box-sizing: border-box;

    .point-control {
      min-width: 0;
      max-width: 74%;
    }

    .point-detail {
      margin-right: 12rpx;
      font-size: 24rpx;
      line-height: 36rpx;
      text-align: right;
    }
  }

  .order-item {
    min-height: 44px;

    .item-title {
      font-size: 14px;
      flex-shrink: 0;
      color: var(--ui-TC-1);
    }

    .item-value {
      font-size: 14px;
      font-weight: 500;
      font-family: OPPOSANS;
    }

    .text-disabled {
      color: #868686;
      font-weight: 400;
    }

    .item-icon {
      color: $dark-9;
    }

    .remark-input {
      flex: 1;
      min-width: 0;
      margin-left: 12px;
      text-align: right;
    }

    .item-placeholder {
      color: $dark-9;
      font-size: 26rpx;
      text-align: right;
    }
  }

  .total-card-box {
    padding-top: 6px;
  }

  .total-box-footer {
    min-height: 54px;
    flex-wrap: wrap;
    font-size: 14px;

    .item-count {
      color: var(--ui-TC-2);
      margin-right: 10px;
      font-size: 13px;
    }

    .total-num {
      color: var(--ui-BG-Main) !important;
      font-weight: 600;
      font-size: 18px;
      font-variant-numeric: tabular-nums;
    }
  }

  .footer-box {
    padding: 5px 16px;
    gap: 10px;

    .total-num {
      font-size: 22px;
    }

    .submit-btn {
      flex-shrink: 0;
      width: 42%;
      height: 44px;
      border-radius: 24px;
      font-size: 15px;
      font-weight: 600;
      background: var(--ui-BG-Main);
      color: var(--ui-BG-Main-TC);

      &.delivery-blocked {
        width: 100%;
        opacity: 0.48;
      }

      .goto-pay-text {
        line-height: 28rpx;
      }
    }

    .cancel-btn {
      width: 240rpx;
      height: 80rpx;
      font-size: 26rpx;
      background-color: #e5e5e5;
      color: $dark-9;
    }
  }

  .title {
    font-size: 36rpx;
    font-weight: bold;
    color: #333333;
  }

  .subtitle {
    font-size: 28rpx;
    color: #999999;
  }

  .cicon-checkbox {
    font-size: 36rpx;
    color: var(--ui-BG-Main);
  }

  .cicon-box {
    font-size: 36rpx;
    color: #999999;
  }
</style>
