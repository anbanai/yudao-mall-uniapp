<template>
  <view>
    <s-layout @goods-poster="showGoodsPoster = true" :onShareAppMessage="shareInfo" navbar="goods">
      <!-- 标题栏 -->
      <detailNavbar compact :title="state.goodsInfo?.name || ''" />

      <!-- 骨架屏 -->
      <detailSkeleton v-if="state.skeletonLoading" />
      <!-- 下架/售罄提醒 -->
      <s-empty
        v-else-if="state.goodsInfo === null"
        :text="state.loadError"
        :icon="state.canRetry ? '/static/internet-empty.png' : '/static/soldout-empty.png'"
        showAction
        :actionText="state.canRetry ? '重新加载' : '再逛逛'"
        :actionUrl="state.canRetry ? '' : '/pages/goods/list'"
        @clickAction="state.canRetry && loadDetail()"
      />
      <block v-else>
        <view class="detail-swiper-selector">
          <!-- 商品轮播图  -->
          <su-swiper
            isPreview
            :list="goodsSwiper"
            dotStyle="tag"
            imageMode="aspectFit"
            dotCur="bg-mask-40"
            :aspectRatio="1"
          />
          <!-- 限时折扣 -->
          <view
            class="discount"
            v-if="
              (pointMode || displayPrice.label === '活动价') &&
              state.settlementSku?.promotionType === 4 && state.settlementSku.promotionPrice > 0
            "
          >
            <image class="disImg" :src="sheep.$url.static('/static/img/shop/goods/dis.png')" />
            <view class="discountCont">
              <view class="disContT">
                <view class="disContT1">
                  <view class="disContT1P">活动优惠</view>
                </view>
                <view class="disContT2">
                  限时折扣
                </view>
              </view>
              <view class="disContB">
                <view class="disContB2" v-if="state.settlementSku.promotionEndTime > 0">
                  距结束仅剩
                  <s-count-down
                    :tipText="' '"
                    :bgColor="bgColor"
                    :dayText="':'"
                    :hourText="':'"
                    :minuteText="':'"
                    :secondText="' '"
                    :datatime="state.settlementSku.promotionEndTime / 1000"
                    :isDay="false"
                  />
                </view>
              </view>
            </view>
          </view>
          <!-- 价格+标题 -->
          <view class="title-card">
            <view class="price-line">
              <view class="price-range">
                <text v-if="pointMode && activityPriceRange" class="activity-price-label">活动价 </text>
                <text
                  v-else-if="!pointMode && displayPrice.originalPrice != null"
                  class="activity-price-label"
                >{{ displayPrice.label }}</text>
                <text class="currency">¥</text>{{ priceRangeText }}
              </view>
              <text v-if="pointMode" class="exchange-stock">剩余库存 {{ remainingStock }}</text>
            </view>
            <view v-if="!pointMode && displayPrice.originalPrice != null" class="regular-price">
              价格 ¥<text class="regular-amount">{{
                formatRange(displayPrice.originalPrice, displayPrice.originalMaxPrice)
              }}</text>
            </view>
            <detail-activity-tip v-if="state.activityList.length" :activity-list="state.activityList" />
            <view v-if="pointMode" class="member-price-line">
              <text class="member-price-badge">积分兑换</text>
              <text class="member-price">{{ pointPriceText }}</text>
            </view>
            <view v-if="state.couponInfo.length || rewardRules.length" class="discounts-box ss-flex ss-row-between">
              <!-- 查看优惠劵的描述 -->
              <view
                class="tag ss-m-r-10"
                v-for="coupon in state.couponInfo.slice(0, 1)"
                :key="coupon.id"
                @tap="onOpenActivity"
              >
                {{ coupon.discountType === 1 ? '[立减券]' : '[折扣券]' }}满{{
                  fen2yuanSimple(coupon.usePrice)
                }}元{{
                  coupon.discountType === 1
                    ? '减' + fen2yuanSimple(coupon.discountPrice) + '元'
                    : '打' + formatDiscountPercent(coupon.discountPercent) + '折'
                }}
              </view>
              <!-- 查看满减送的描述 -->
              <div class="tag-content">
                <view class="tag-box ss-flex">
                  <!-- 最多打印 3 条，所以需要扣除优惠劵已打印的 -->
                  <view
                    v-for="item in rewardRules.slice(0, 3 - state.couponInfo.slice(0, 1).length)"
                    :key="item"
                    class="tag ss-m-r-10"
                    @tap="onOpenActivity"
                  >
                    <text>{{ item }}</text>
                  </view>
                </view>
              </div>
              <!-- 领取优惠劵的按钮 -->
              <view
                class="get-coupon-box ss-flex ss-col-center ss-m-l-20"
                @tap="onOpenActivity"
                v-if="state.couponInfo.length"
              >
                <view class="discounts-title ss-m-r-8">领券</view>
                <text class="cicon-forward"></text>
              </view>
            </view>
            <view v-if="preSaleLabel" class="presale-label">{{ preSaleLabel }}</view>
            <view class="title-row">
              <view class="title-text ss-flex-1 ss-line-2">{{
                state.goodsInfo.name
              }}</view>
              <detail-share-button />
            </view>
            <view v-if="goodsRatingText" class="goods-rating">好评率{{ goodsRatingText }}%</view>
            <view v-if="supplierName" class="supplier-line">
              <image
                v-if="state.goodsInfo.merchantLogoUrl && !logoFailed"
                class="supplier-logo"
                :src="sheep.$url.thumb(state.goodsInfo.merchantLogoUrl)"
                mode="aspectFit"
                @error="logoFailed = true"
              />
              <uni-icons v-else type="shop" size="16" color="#88613b" />
              <text class="supplier-label">商家</text>
              <text class="supplier-name">{{ supplierName }}</text>
            </view>
          </view>

          <view class="detail-info-card detail-card ss-flex-col">
            <view class="detail-info-row">
              <text class="detail-info-label">配送</text>
              <view class="detail-info-content delivery-content">
                <view class="delivery-address-line" @tap="onChooseDeliveryAddress">
                  <text class="cicon-place-o delivery-icon" />
                  <text class="delivery-address">
                    {{
                      state.deliveryAddress
                        ? `${state.deliveryAddress.areaName} ${state.deliveryAddress.detailAddress}`
                        : '请选择收货地址'
                    }}
                  </text>
                </view>
                <view class="delivery-address-action" @tap="onEditDeliveryAddress">
                  <text>添加/编辑地址</text>
                  <text class="_icon-forward detail-info-arrow" />
                </view>
              </view>
            </view>
            <view v-if="state.deliveryUnsupported" class="delivery-warning" @tap="onChooseDeliveryAddress">
              当前收货地址不支持配送，请修改收货地址 <text class="cicon-forward" />
            </view>
            <view class="detail-info-row">
              <text class="detail-info-label">服务</text>
              <text class="detail-info-content">退货包运费 · 自动退款 · 7天无理由退货</text>
            </view>
            <detail-cell-sku
              v-model="state.selectedSku.goods_sku_text"
              :sku="state.selectedSku"
              label="选择"
              placeholder="产品规格"
              @tap="state.showSelectSku = true"
            />
          </view>

          <!-- 规格与数量弹框 -->
          <s-select-sku
            :goodsInfo="state.goodsInfo"
            :show="state.showSelectSku"
            :member="isLogin"
            :point-mode="pointMode"
            :cash-price-text="priceRangeText"
            :point-price-text="pointPriceText"
            :delivery-address="state.deliveryAddress"
            :delivery-unsupported="state.deliveryUnsupported"
            :exchange-sold-out="pointMode && (remainingStock === 0 || state.deliveryUnsupported)"
            @choose-address="onChooseDeliveryAddress"
            @exchange="onExchange"
            @addCart="onAddCart"
            @buy="onBuy"
            @change="onSkuChange"
            @close="state.showSelectSku = false"
          />
        </view>

        <!-- 评价 -->
        <detail-comment-card
          class="detail-comment-selector"
          :goodsId="state.goodsId"
          :refresh-key="refreshKey"
          @rating-change="onCommentRatingChange"
        />
        <!-- 详情 -->
        <detail-content-card
          class="detail-content-selector"
          :content="state.goodsInfo.description"
        />

        <!-- 详情 tabbar -->
        <detail-tabbar v-model="state.goodsInfo" commerce-nav>
          <template #notice>
            <view v-if="state.deliveryUnsupported" class="delivery-warning" @tap="onChooseDeliveryAddress">
              当前收货地址不支持配送，请修改收货地址 <text class="cicon-forward" />
            </view>
          </template>
          <view
            v-if="state.goodsInfo.stock > 0 && hasAvailableSku"
            class="buy-box ss-flex ss-col-center ss-p-r-20"
            :class="{ 'purchase-actions': !pointMode }"
          >
            <button
              v-if="!pointMode"
              class="ss-reset-button add-btn"
              @tap="state.showSelectSku = true"
            >
              加入购物车
            </button>
            <button
              class="ss-reset-button"
              :class="pointMode ? 'add-btn ui-Shadow-Main' : 'buy-btn'"
              :disabled="state.deliveryUnsupported"
              @tap="onBuyTap"
            >
              立即购买
            </button>
            <button
              v-if="pointMode"
              class="ss-reset-button buy-btn ui-Shadow-Main"
              :disabled="remainingStock === 0 || state.deliveryUnsupported"
              @tap="onExchangeTap"
            >
              积分兑换
            </button>
          </view>
          <view class="buy-box ss-flex ss-col-center ss-p-r-20" v-else>
            <button class="ss-reset-button disabled-btn" disabled> 已售罄 </button>
          </view>
        </detail-tabbar>

        <!-- 满减送/限时折扣活动弹窗 -->
        <s-activity-pop
          v-model="state"
          :show="state.showActivityModel"
          @close="state.showActivityModel = false"
          @get="onTakeCoupon"
        />
      </block>
    </s-layout>
    <goods-poster v-if="showGoodsPoster" :share-info="shareInfo" @close="showGoodsPoster = false" />
  </view>
</template>

<script setup>
  import GoodsPoster from '@/sheep/components/s-share-modal/goods-poster.vue';
  import SCountDown from './s-count-down.vue';
  import SSelectSku from '@/sheep/components/s-select-sku/s-select-sku.vue';
  import SActivityPop from './s-activity-pop.vue';
  import { reactive, computed, ref, watch } from 'vue';
  import PointApi from '@/sheep/api/promotion/point';
  import UserApi from '@/sheep/api/member/user';
  import { getPointOffers } from '@/sheep/helper/pointExchange.mjs';
  import sheep from '@/sheep';
  import CouponApi from '@/sheep/api/promotion/coupon';
  import ActivityApi from '@/sheep/api/promotion/activity';
  import RewardActivityApi from '@/sheep/api/promotion/rewardActivity';
  import {
    formatGoodsSwiper,
    fen2yuan,
    fen2yuanSimple,
    formatDiscountPercent,
    getRewardActivityRuleItemDescriptions,
  } from '@/sheep/hooks/useGoods';
  import detailNavbar from './detail/detail-navbar.vue';
  import detailCellSku from './detail/detail-cell-sku.vue';
  import DetailShareButton from './detail/detail-share-button.vue';
  import detailTabbar from './detail/detail-tabbar.vue';
  import detailSkeleton from './detail/detail-skeleton.vue';
  import detailCommentCard from './detail/detail-comment-card.vue';
  import detailContentCard from './detail/detail-content-card.vue';
  import detailActivityTip from './detail/detail-activity-tip.vue';
  import { isEmpty } from '@/sheep/helper/lodash';
  import SpuApi from '@/sheep/api/product/spu';
  import AddressApi from '@/sheep/api/member/address';
  import { createDeliveryAddressLoader } from '@/sheep/helper/deliveryAddress.mjs';
  import { isCurrentSession, sessionEpoch } from '@/sheep/helper/sessionEpoch.mjs';
  import {
    getGoodsDisplayPrice,
    getPointExchangeStatus,
    getPointSkuQuantityLimit,
    getActivityPriceRange,
    getGoodsPriceRange,
    getPreSaleLabel,
  } from '@/sheep/helper/productDetail.mjs';
  import { showAuthModal } from '@/sheep/hooks/useModal';

  import OrderApi from '@/sheep/api/trade/order';
  import { SharePageEnum } from '@/sheep/helper/const';

  const showGoodsPoster = ref(false);

  const props = defineProps({
    detailId: { type: [String, Number], required: true },
    pointMode: Boolean,
    refreshKey: Number,
    selectSku: Boolean,
  });

  const bgColor = {
    bgColor: '#E93323',
    Color: '#fff',
    width: '44rpx',
    timeTxtwidth: '16rpx',
    isDay: true,
  };
  const isLogin = computed(() => sheep.$store('user').isLogin);
  let state = reactive({
    goodsId: 0,
    loadError: '',
    canRetry: false,
    skeletonLoading: true, // SPU 加载中
    goodsInfo: {}, // SPU 信息
    showSelectSku: false, // 是否展示 SKU 选择弹窗
    selectedSku: {}, // 选中的 SKU
    settlementSku: {}, // 结算的 SKU：由于 selectedSku 不进行默认选中，所以初始使用结算价格最低的 SKU 作为基础展示
    showModel: false, // 是否展示 Coupon 优惠劵的弹窗
    couponInfo: [], // 可领取的 Coupon 优惠劵的列表
    showActivityModel: false, // 【满减送/限时折扣】是否展示 Activity 营销活动的弹窗
    rewardActivity: {}, // 【满减送】活动
    activityList: [], // 【秒杀/拼团/砍价】可参与的 Activity 营销活动的列表
    deliveryAddress: null,
    deliveryUnsupported: false,
  });

  // 预检失败时交由结算接口校验。切换商品或地址后，旧请求不得改变当前配送状态。
  let deliveryCheck;
  watch([() => state.goodsInfo?.id, () => state.deliveryAddress?.areaId], ([spuId, areaId], _, onCleanup) => {
    state.deliveryUnsupported = false;
    deliveryCheck = undefined;
    if (!spuId || !areaId) return;
    let active = true;
    onCleanup(() => { active = false; });
    deliveryCheck = OrderApi.getDeliveryAvailability(spuId, areaId)
      .then((res) => {
        if (active) state.deliveryUnsupported = res?.code === 0 && res.data === false;
      })
      .catch(() => {});
  }, { flush: 'sync' });

  const preSaleLabel = computed(() => getPreSaleLabel(state.goodsInfo));
  const rewardRules = computed(() => getRewardActivityRuleItemDescriptions(state.rewardActivity));
  const activityPriceRange = computed(() => getActivityPriceRange(state.goodsInfo, state.selectedSku));
  const hasAvailableSku = computed(() =>
    props.pointMode || state.goodsInfo.skus?.some((sku) => sku.stock > 0 && sku.inStock !== false),
  );
  const displayPrice = computed(() =>
    getGoodsDisplayPrice(state.selectedSku, state.settlementSku, state.goodsInfo, isLogin.value),
  );
  function formatRange(min, max) {
    return max > min ? `${fen2yuanSimple(min)}-${fen2yuanSimple(max)}` : fen2yuanSimple(min);
  }
  const priceRangeText = computed(() => {
    if (!props.pointMode) return formatRange(displayPrice.value.price, displayPrice.value.maxPrice);
    if (!activityPriceRange.value && state.selectedSku?.id) return fen2yuanSimple(state.selectedSku.price);
    const range = activityPriceRange.value || getGoodsPriceRange(state.goodsInfo);
    return range ? formatRange(range.min, range.max) : fen2yuanSimple(state.goodsInfo?.price ?? 0);
  });
  const supplierName = computed(
    () => state.goodsInfo?.merchantName || state.goodsInfo?.supplierName || '',
  );
  const logoFailed = ref(false);
  const goodsRatingText = ref('');
  function onCommentRatingChange(goodCommentRate) {
    goodsRatingText.value = Number.isFinite(goodCommentRate) ? goodCommentRate : '';
  }
  const goodsSwiper = computed(() => {
    const images = Array.isArray(state.goodsInfo?.sliderPicUrls) && state.goodsInfo.sliderPicUrls.length
      ? state.goodsInfo.sliderPicUrls
      : [state.goodsInfo?.picUrl].filter(Boolean);
    return formatGoodsSwiper(images);
  });

  const activity = ref(null);
  const offers = computed(() => getPointOffers(activity.value, state.goodsInfo));
  const selectedOffer = computed(() => {
    if (state.selectedSku.id) {
      return offers.value.find((offer) => String(offer.skuId) === String(state.selectedSku.id));
    }
    return offers.value.filter((offer) => offer.stock > 0)
      .sort((a, b) => a.point - b.point || a.price - b.price)[0];
  });
  const remainingStock = computed(() => {
    if (state.selectedSku.id) return selectedOffer.value?.stock || 0;
    return Math.min(activity.value?.stock || 0, state.goodsInfo?.stock || 0,
      offers.value.reduce((sum, offer) => sum + offer.stock, 0));
  });
  const pointQuote = computed(() => selectedOffer.value ||
    (!state.selectedSku.id && Number(activity.value?.point) >= 1 ? activity.value : null));
  const pointPriceText = computed(() => {
    if (!props.pointMode) return '';
    if (!pointQuote.value) return '该规格不可兑换';
    const { point, price } = pointQuote.value;
    return point + ' 积分' + (price ? ' + ¥' + fen2yuanSimple(price) : '');
  });

  const pointBalance = ref(null);
  const pointLoadFailed = ref(false);
  let pointRequestId = 0;
  async function loadPointBalance() {
    const requestId = ++pointRequestId;
    const epoch = sessionEpoch();
    pointBalance.value = null;
    pointLoadFailed.value = false;
    if (!isLogin.value) return;
    try {
      const response = await UserApi.getUserInfo();
      if (requestId !== pointRequestId || !isCurrentSession(epoch)) return;
      const point = response?.data?.point;
      if (response?.code === 0 && Number.isFinite(point)) {
        pointBalance.value = point;
      } else {
        pointLoadFailed.value = true;
      }
    } catch {
      if (requestId === pointRequestId && isCurrentSession(epoch)) {
        pointLoadFailed.value = true;
      }
    }
  }

  function canExchange(offer, count) {
    if (!offer?.stock) {
      sheep.$helper.toast('暂无可兑换库存');
      return false;
    }
    if (!isLogin.value) {
      showAuthModal();
      return false;
    }
    if (pointBalance.value === null) {
      if (pointLoadFailed.value) loadPointBalance();
      sheep.$helper.toast('正在查询积分，请稍后重试');
      return false;
    }
    if (!Number.isInteger(count) || count < 1 || count > getPointSkuQuantityLimit(offer)) {
      sheep.$helper.toast('超过可兑换数量');
      return false;
    }
    const status = getPointExchangeStatus(pointBalance.value, offer.point, count);
    if (!status.canExchange) sheep.$helper.toast('还差 ' + status.shortfall + ' 积分');
    return status.canExchange;
  }

  function onExchangeTap() {
    if (canExchange(selectedOffer.value, state.selectedSku.goods_num || 1)) state.showSelectSku = true;
  }

  function onExchange(sku) {
    if (!state.showSelectSku || !props.pointMode) return;
    const offer = offers.value.find((item) => String(item.skuId) === String(sku.id));
    if (!canExchange(offer, sku.goods_num)) return;
    state.showSelectSku = false;
    return checkout(sku, { order_type: 'goods', buy_type: 'point', pointActivityId: activity.value.id });
  }

  // 规格变更
  function onSkuChange(e) {
    state.selectedSku = e;
    state.settlementSku = e;
  }

  // 添加购物车
  let addingCart = false;
  function onAddCart(e) {
    if (!e.id) {
      sheep.$helper.toast('请选择商品规格');
      return;
    }
    const selection = { id: e.id, goods_num: e.goods_num };
    return sheep.$router.requireFormalAuth(async () => {
      if (addingCart) return;
      addingCart = true;
      try {
        if (await sheep.$store('cart').add(selection)) state.showSelectSku = false;
      } finally {
        addingCart = false;
      }
    });
  }

  function onBuyTap() {
    const { specType, skus } = state.goodsInfo;
    if (specType !== false || skus?.length !== 1) {
      state.showSelectSku = true;
      return;
    }
    const [sku] = skus;
    if (!sku.id || !(sku.stock > 0)) {
      sheep.$helper.toast('库存不足');
      return;
    }
    return onBuy({ ...sku, goods_num: state.selectedSku.goods_num || 1 });
  }

  // 立即购买
  function onBuy(e) {
    if (!e.id) {
      sheep.$helper.toast('请选择商品规格');
      return;
    }
    return checkout(e);
  }

  async function checkout(e, promotion = {}) {
    const epoch = sessionEpoch();
    const item = { skuId: e.id, count: e.goods_num, categoryId: state.goodsInfo.categoryId };
    await loadDeliveryAddress();
    const address = state.deliveryAddress;
    await deliveryCheck;
    if (!isCurrentSession(epoch) || address !== state.deliveryAddress) return;
    if (state.deliveryUnsupported) {
      state.showSelectSku = true;
      return;
    }
    sheep.$router.go('/pages/order/confirm', {
      data: JSON.stringify({
        ...promotion,
        items: [item],
        addressInfo: state.deliveryAddress || undefined,
      }),
    });
  }

  const deliveryAddress = createDeliveryAddressLoader({
    getSession: () => ({ isLogin: isLogin.value, epoch: sessionEpoch() }),
    fetchAddresses: async () => {
      const { code, data } = await AddressApi.getAddressList();
      return code === 0 && Array.isArray(data) ? data : [];
    },
    applyAddress: (address) => {
      state.deliveryAddress = address;
    },
  });
  const loadDeliveryAddress = deliveryAddress.load;

  function onChooseDeliveryAddress() {
    if (!isLogin.value) {
      showAuthModal();
      return;
    }
    const epoch = sessionEpoch();
    sheep.$router.go('/pages/user/address/list', { type: 'selectByChannel' }, {
      success: ({ eventChannel }) => eventChannel.once('SELECT_ADDRESS', ({ addressInfo } = {}) => {
        if (addressInfo && isCurrentSession(epoch)) deliveryAddress.select(addressInfo);
      }),
    });
  }

  async function onEditDeliveryAddress() {
    if (!isLogin.value) {
      showAuthModal();
      return;
    }
    const epoch = sessionEpoch();
    await loadDeliveryAddress();
    if (!isCurrentSession(epoch)) return;
    const id = state.deliveryAddress?.id;
    sheep.$router.go('/pages/user/address/edit', id ? { from: 'product', id } : { from: 'product' }, {
      success: ({ eventChannel }) => eventChannel.once('addressChanged', (changedId) => {
        if (isCurrentSession(epoch)) {
          return loadDeliveryAddress({ refresh: true, addressId: changedId });
        }
      }),
    });
  }

  // 打开营销弹窗
  function onOpenActivity() {
    state.showActivityModel = true;
  }

  // 立即领取优惠劵
  async function onTakeCoupon(id) {
    const { code } = await CouponApi.takeCoupon(id);
    if (code !== 0) {
      return;
    }
    uni.showToast({
      title: '领取成功',
    });
    setTimeout(() => {
      getCoupon();
    }, 1000);
  }

  const shareInfo = computed(() => {
    if (isEmpty(state.goodsInfo)) return {};
    const quote = props.pointMode ? pointQuote.value || activity.value : null;
    const range = getGoodsPriceRange(state.goodsInfo);
    const hasRange = !quote && range && range.min < range.max;
    const info = sheep.$platform.share.getShareInfo(
      {
        title: state.goodsInfo.name,
        image: sheep.$url.cdn(state.goodsInfo.picUrl),
        desc: state.goodsInfo.introduction,
        params: {
          page: props.pointMode ? SharePageEnum.POINT.value : SharePageEnum.GOODS.value,
          query: props.pointMode ? activity.value.id : state.goodsInfo.id,
        },
      },
      {
        type: 'goods', // 商品海报
        title: state.goodsInfo.name, // 商品名称
        image: sheep.$url.cdn(state.goodsInfo.picUrl), // 商品主图
        price: quote ? fen2yuanSimple(quote.price || 0) : hasRange
          ? `${fen2yuanSimple(range.min)}-${fen2yuanSimple(range.max)}`
          : fen2yuanSimple(range?.min ?? state.goodsInfo.price),
        priceSuffix: hasRange ? '起' : '',
        point: quote?.point,
        original_price: fen2yuan(state.goodsInfo.marketPrice), // 商品原价
      },
    );
    // 朋友圈直接打开当前详情页，需要同时携带详情 ID 和分享来源。
    const query = [`id=${encodeURIComponent(props.detailId)}`, info.query].filter(Boolean).join('&');
    return { ...info, forward: { ...info.forward, query } };
  });

  async function getCoupon() {
    const { code, data } = await CouponApi.getCouponTemplateList(state.goodsId, 2, 10);
    if (code === 0) {
      state.couponInfo = data;
    }
  }

  let quoteRequest = 0;
  async function getSettlementByIds(ids) {
    const request = ++quoteRequest;
    const epoch = sessionEpoch();
    const result = await OrderApi.getSettlementProduct(ids).catch(() => null);
    const data = result?.data?.[0];
    if (request !== quoteRequest || !isCurrentSession(epoch) || result?.code !== 0) return;
    if (!data || String(data.spuId) !== String(ids) || !state.goodsInfo) return;

    const byId = new Map((data.skus || []).map((sku) => [String(sku.id), sku]));
    for (const sku of state.goodsInfo.skus || []) {
      const item = byId.get(String(sku.id));
      if (!item) continue;
      if (!props.pointMode && item.price != null) sku.price = item.price;
      sku.promotionType = item.promotionType;
      sku.promotionPrice = item.promotionPrice;
      sku.activityPrice = item.activityPrice;
      if (item.inStock !== undefined) {
        sku.memberPrice = item.memberPrice;
        if (!props.pointMode) sku.inStock = item.inStock;
      }
      sku.promotionId = item.promotionId;
      sku.promotionEndTime = item.promotionEndTime;
    }

    // 选择有 promotionPrice 且最小的
    state.settlementSku = state.selectedSku?.id ? state.selectedSku : state.goodsInfo.skus
      .filter((sku) => sku.stock > 0 && sku.promotionPrice > 0)
      .reduce((prev, curr) => (prev.promotionPrice < curr.promotionPrice ? prev : curr), []);

    // 设置满减送活动
    if (data.rewardActivity) {
      state.rewardActivity = data.rewardActivity;
      //获取活动时间
      getActivityTime(state.rewardActivity.id);
    }
  }

  //获取活动时间
  async function getActivityTime(id) {
    const { code, data } = await RewardActivityApi.getRewardActivity(id);
    if (code === 0) {
      // console.log('获取到的活动 数据', data)
      state.rewardActivity.startTime = data.startTime;
      state.rewardActivity.endTime = data.endTime;
    }
  }

  watch([isLogin, sessionEpoch], () => {
    state.showSelectSku = false;
    loadDeliveryAddress();
    if (props.pointMode || !state.goodsInfo?.id) return;
    for (const sku of state.goodsInfo.skus) {
      sku.memberPrice = undefined;
      if (sku.promotionType === 6) {
        sku.promotionType = undefined;
        sku.promotionPrice = undefined;
      }
    }
    void getSettlementByIds(state.goodsId);
  });
  if (props.pointMode) {
    watch([isLogin, sessionEpoch, () => props.refreshKey], loadPointBalance, { immediate: true });
  } else {
    watch(() => props.refreshKey, () => {
      if (state.goodsInfo?.id) void getSettlementByIds(state.goodsId);
    });
  }

  function showDetailError(message, canRetry = false) {
    state.loadError = message;
    state.canRetry = canRetry;
    state.goodsInfo = null;
    state.skeletonLoading = false;
  }

  async function loadDetail() {
    if (!props.detailId) {
      showDetailError('商品链接缺少编号');
      return;
    }
    state.canRetry = false;
    state.skeletonLoading = true;
    if (props.pointMode) {
      try {
        const { code, data } = await PointApi.getPointActivity(props.detailId);
        if (code !== 0) {
          showDetailError('活动信息暂不可用', true);
          return;
        }
        if (!data?.spuId || !Array.isArray(data.products) || !data.products.length) {
          showDetailError('活动不存在或已结束');
          return;
        }
        activity.value = data;
      } catch {
        showDetailError('活动信息暂不可用', true);
        return;
      }
    }
    state.goodsId = props.pointMode ? activity.value.spuId : props.detailId;
    loadDeliveryAddress();
    try {
      const epoch = sessionEpoch();
      const { data } = await SpuApi.getSpuDetail(state.goodsId);
      if (!data) {
        showDetailError('商品详情加载失败，请重试', true);
        return;
      }
      if (props.pointMode && !data.skus?.length) {
        showDetailError('暂无可兑换规格');
        return;
      }
      // 详情允许跨会话返回公开数据，旧会话的会员价必须丢弃。
      if (!isCurrentSession(epoch)) {
        for (const sku of data.skus || []) sku.memberPrice = undefined;
      }
      logoFailed.value = false;
      state.goodsInfo = data;
      if (props.selectSku && data.stock > 0) state.showSelectSku = true;
      state.skeletonLoading = false;
    } catch (error) {
      // 对应商品服务的 SPU_NOT_EXISTS 和 SPU_NOT_ENABLE。
      if ([1008005000, 1008005003].includes(error?.response?.code)) {
        showDetailError('商品不存在或已下架');
      } else {
        showDetailError('商品详情加载失败，请重试', true);
      }
      return;
    }
    getSettlementByIds(state.goodsId);

    // 2. 加载优惠劵信息
    getCoupon();

    // 3. 加载营销活动信息
    ActivityApi.getActivityListBySpuId(state.goodsId).then((res) => {
      if (res.code !== 0) {
        return;
      }
      state.activityList = res.data;
    });
  }

  loadDetail();
</script>

<style lang="scss" scoped>
  .presale-label {
    display: inline-flex;
    margin-top: 20rpx;
    padding: 4rpx 8rpx;
    border-radius: 4rpx;
    background: #fff1f2;
    color: #da0011;
    font-size: 22rpx;
    line-height: 30rpx;
  }

  .detail-info-card {
    padding: 0 30rpx;
    --sku-padding: 10rpx 0;
    --detail-label-width: 72rpx;
    --detail-label-gap: 20rpx;
  }

  .detail-info-row {
    display: flex;
    min-height: 82rpx;
    align-items: center;
    border-bottom: 1rpx solid $gray-e;
    font-size: 24rpx;
  }

  .detail-info-row:last-child {
    border-bottom: 0;
  }

  .detail-info-label {
    flex: 0 0 var(--detail-label-width);
    margin-right: var(--detail-label-gap);
    color: $dark-9;
  }

  .detail-info-content {
    flex: 1;
    min-width: 0;
    color: $dark-3;
  }

  .delivery-warning {
    padding: 16rpx;
    background: #fff9e8;
    color: #a24b0b;
    font-size: 24rpx;
  }

  .delivery-content {
    display: flex;
    align-items: center;
  }

  .delivery-address-line {
    display: flex;
    flex: 1;
    min-width: 0;
    align-self: stretch;
    align-items: center;
    margin-right: 16rpx;
  }

  .delivery-icon {
    flex: 0 0 auto;
    margin-right: 8rpx;
    color: $dark-9;
  }

  .delivery-address {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .delivery-address-action {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    min-height: 80rpx;
    color: var(--ui-BG-Main);
  }

  .detail-info-arrow {
    flex: 0 0 auto;
    color: $dark-9;
  }

  .detail-card {
    background-color: #ffff;
    margin: 14rpx 0;
    overflow: hidden;
  }

  // 价格标题卡片
  .title-card {
    padding: 22rpx 30rpx 16rpx;
    background: #fff;
    color: #262626;

    .price-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .exchange-stock {
      color: $dark-9;
      font-size: 24rpx;
    }

    .price-range, .member-price {
      font-family: "Times New Roman", "Songti SC", serif;
      font-weight: 700;
      font-variant-numeric: lining-nums;
    }

    .price-range {
      color: #e60012;
      font-size: 40rpx;
      line-height: 46rpx;
    }

    .currency {
      font-size: 0.8em;
      margin-right: 2rpx;
    }

    .activity-price-label {
      margin-right: 5rpx;
      font-size: 24rpx;
    }

    .regular-price {
      margin-top: 4rpx;
      color: #666;
      font-size: 22rpx;
    }

    .regular-amount {
      font: bold 32rpx "Times New Roman", serif;
      text-decoration: line-through;
    }

    .member-price-line {
      display: flex;
      align-items: center;
      margin-top: 4rpx;
      color: #e60012;
    }

    .member-price-badge {
      padding: 0 16rpx;
      border-radius: 20rpx;
      background: #e60012;
      color: #fff;
      font-size: 21rpx;
      font-weight: 600;
      line-height: 34rpx;
    }

    .member-price {
      margin-left: 8rpx;
      font-size: 32rpx;
      line-height: 36rpx;
    }

    .title-row {
      display: flex;
      align-items: flex-start;
      margin-top: 14rpx;
    }

    .discounts-box {
      margin-top: 16rpx;
      .tag-content {
        flex: 1;
        min-width: 0;
        white-space: nowrap;
      }

      .tag-box {
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tag {
        flex-shrink: 0;
        padding: 4rpx 10rpx;
        font-size: 24rpx;
        font-weight: 500;
        border-radius: 4rpx;
        color: var(--ui-BG-Main);
        background: var(--ui-BG-Main-tag);
      }

      .discounts-title {
        font-size: 24rpx;
        font-weight: 500;
        color: var(--ui-BG-Main);
        line-height: normal;
      }

      .cicon-forward {
        color: var(--ui-BG-Main);
        font-size: 24rpx;
        line-height: normal;
        margin-top: 4rpx;
      }
    }

    .title-text {
      font-size: 30rpx;
      font-weight: 600;
      line-height: 36rpx;
    }

    .subtitle-text {
      font-size: 26rpx;
      font-weight: 400;
      color: $dark-9;
      line-height: 42rpx;
    }

    .supplier-line {
      display: flex;
      align-items: center;
      margin-top: 16rpx;
      line-height: 20px;
    }

    .supplier-logo {
      flex-shrink: 0;
      width: 64rpx;
      height: 64rpx;
      margin-right: 8rpx;
      border-radius: 8rpx;
    }

    .supplier-label {
      flex-shrink: 0;
      margin: 0 8px 0 4px;
      color: #88613b;
      font-size: 13px;
    }

    .supplier-name {
      min-width: 0;
      font-size: 14px;
      font-weight: 600;
      overflow-wrap: anywhere;
    }

    .goods-rating {
      display: inline-flex;
      margin-top: 12rpx;
      padding: 2rpx 8rpx;
      border: 1rpx solid #d8d8d8;
      color: #999;
      font-size: 22rpx;
      line-height: 28rpx;
    }
  }

  // 购买
  .buy-box {
    .add-btn {
      width: 214rpx;
      height: 72rpx;
      font-weight: 500;
      font-size: 28rpx;
      border-radius: 40rpx 0 0 40rpx;
      background-color: var(--ui-BG-Main-light);
      color: var(--ui-BG-Main);
    }

    .buy-btn {
      width: 214rpx;
      height: 72rpx;
      font-weight: 500;
      font-size: 28rpx;

      border-radius: 0 40rpx 40rpx 0;
      background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
      color: $white;
    }

    .buy-btn[disabled] {
      background: #eee;
      color: $dark-9;
    }

    .disabled-btn {
      width: 428rpx;
      height: 72rpx;
      border-radius: 40rpx;
      background: #999999;
      color: $white;
    }
  }

  .model-box {
    height: 60vh;

    .model-content {
      height: 56vh;
    }

    .title {
      font-size: 36rpx;
      font-weight: bold;
      color: #333333;
    }

    .subtitle {
      font-size: 26rpx;
      font-weight: 500;
      color: #333333;
    }
  }

  // 限时折扣
  .discount {
    width: 100%;
    height: 100rpx;
    // background-color: red;
    overflow: hidden;
    position: relative;
  }

  .disImg {
    width: 100%;
    height: 100rpx;
    position: absolute;
    top: 0;
    z-index: -1;
  }

  .discountCont {
    width: calc(100% - 70rpx);
    height: 90rpx;
    margin: 10rpx auto 0 auto;
    // background-color: gold;
  }

  .disContT {
    width: 100%;
    height: 50rpx;
    display: flex;
    justify-content: space-between;
  }

  .disContT1 {
    width: 400rpx;
    height: 50rpx;
    // background-color: green;
    display: flex;
    justify-content: flex-start;
    align-items: center;
  }

  .disContT2 {
    width: 200rpx;
    height: 50rpx;
    line-height: 50rpx;
    // background-color: gold;
    font-size: 30rpx;
    text-align: end;
    color: white;
    font-weight: bolder;
    font-style: oblique 20deg;
    letter-spacing: 0.1rem;
  }

  .disContT1P {
    color: white;
    font-weight: bold;
    font-size: 28rpx;
  }

  .disContT1End {
    // width: 180rpx;
    padding: 0 10rpx;
    height: 30rpx;
    line-height: 28rpx;
    text-align: center;
    font-weight: bold;
    background-color: white;
    color: #ff3000;
    font-size: 23rpx;
    border-radius: 20rpx;
    margin-left: 10rpx;
  }

  .disContB {
    width: 100%;
    height: 40rpx;
    display: flex;
    justify-content: space-between;
    font-size: 20rpx;
    color: white;
    align-items: center;
  }

  .disContB2 {
    width: 300rpx;
    height: 40rpx;
    line-height: 40rpx;
    display: flex;
    justify-content: flex-end;
  }
  @import '@/sheep/scss/style/_purchase-buttons.scss';
</style>
