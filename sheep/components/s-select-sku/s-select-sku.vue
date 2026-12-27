<template>
  <!-- 规格弹窗 -->
  <su-popup :show="show" :round="cartOnly ? 20 : 10" :safe-area="!cartOnly" @close="emits('close')">
    <!-- SKU 信息 -->
    <view class="ss-modal-box bg-white ss-flex-col" :class="{ 'cart-sheet': cartOnly }">
      <view class="modal-header ss-flex ss-col-center">
        <button v-if="cartOnly" class="ss-reset-button cart-close" aria-label="关闭" @tap="emits('close')">×</button>
        <view class="header-left ss-m-r-30">
          <image
            class="sku-image"
            :src="state.selectedSku.picUrl || goodsInfo.picUrl"
            mode="aspectFill"
          />
        </view>
        <view class="header-right ss-flex-col ss-row-between ss-flex-1">
          <view class="goods-title ss-line-2">{{ goodsInfo.name }}</view>
          <view v-if="pointMode" class="score-text">{{ pointPriceText }}</view>
          <view class="header-right-bottom ss-flex ss-col-center ss-row-between">
            <view class="ss-flex">
              <view class="price-text" :class="{ 'cash-reference': pointMode }">
                {{ pointMode ? cashPriceText : fen2yuan(displayPrice.price) }}<text
                  v-if="!pointMode && displayPrice.maxPrice != null"
                >-{{ fen2yuan(displayPrice.maxPrice) }}</text>
                <text v-if="!pointMode && displayPrice.originalPrice">
                  <text class="iconBox">{{ displayPrice.label }}</text>
                  <text class="origin-price-text">
                    {{ fen2yuan(displayPrice.originalPrice) }}<text
                      v-if="displayPrice.originalMaxPrice != null"
                    >-{{ fen2yuan(displayPrice.originalMaxPrice) }}</text>
                  </text>
                </text>
              </view>
            </view>
            <view v-if="soldOut" class="stock-text ss-m-l-20">
              已售罄
            </view>
          </view>
        </view>
      </view>

      <view v-if="deliveryAddress" class="sku-address" @tap="emits('choose-address')">
        <view class="ss-flex ss-col-center ss-row-between">
          <text class="ss-line-1">快递 · {{ deliveryAddress.areaName }} {{ deliveryAddress.detailAddress }}</text>
          <text class="cicon-forward" />
        </view>
        <view v-if="deliveryUnsupported" class="delivery-note">当前收货地址不支持配送，请修改收货地址</view>
      </view>

      <!-- 属性选择 -->
      <view class="modal-content ss-flex-1">
        <scroll-view scroll-y="true" class="modal-content-scroll" @touchmove.stop>
          <view class="sku-item ss-m-b-20" v-for="property in propertyList" :key="property.id">
            <view class="label-text ss-m-b-20">{{ property.name }}</view>
            <view class="ss-flex ss-col-center ss-flex-wrap">
              <button
                class="ss-reset-button spec-btn"
                v-for="value in property.values"
                :class="[
                  {
                    'ui-BG-Main-Gradient': !cartOnly && state.currentPropertyArray[property.id] === value.id,
                    'cart-selected': cartOnly && state.currentPropertyArray[property.id] === value.id,
                  },
                  {
                    'disabled-btn': value.disabled === true,
                  },
                ]"
                :key="value.id"
                :disabled="value.disabled === true"
                @tap="onSelectSku(property.id, value.id)"
              >
                {{ value.name }}
              </button>
            </view>
          </view>
          <view class="buy-num-box ss-flex ss-col-center ss-row-between ss-m-b-40">
            <view class="label-text">
              购买数量
              <view v-if="pointMode" class="exchange-stock">剩余库存 {{ exchangeStock }}</view>
            </view>
            <su-number-box
              :activity="cartOnly ? 'cart' : 'none'"
              :min="1"
              :max="state.selectedSku.stock"
              :step="1"
              v-model="state.selectedSku.goods_num"
              @change="onNumberChange($event)"
            />
          </view>
        </scroll-view>
      </view>

      <!-- 操作区 -->
      <view class="modal-footer" :class="{ 'border-top': !cartOnly }">
        <view v-if="deliveryUnsupported" class="delivery-warning" @tap="emits('choose-address')">
          当前收货地址不支持配送，请修改收货地址 <text class="cicon-forward" />
        </view>
        <view class="buy-box purchase-actions ss-flex ss-col-center ss-row-center" :class="{ 'point-actions': pointMode }">
          <button v-if="!pointMode" class="ss-reset-button add-btn" :class="{ 'cart-only': cartOnly }" @tap="onSecondaryAction">
            加入购物车
          </button>
          <button
            v-if="!cartOnly"
            class="ss-reset-button"
            :class="pointMode ? 'add-btn' : 'buy-btn'"
            :disabled="deliveryUnsupported"
            @tap="onBuy"
          >
            立即购买
          </button>
          <button v-if="pointMode" class="ss-reset-button buy-btn" :disabled="exchangeSoldOut" @tap="onSecondaryAction">
            积分兑换
          </button>
        </view>
      </view>
    </view>
  </su-popup>
</template>

<script setup>
  import { computed, reactive, watch } from 'vue';
  import sheep from '@/sheep';
  import {
    convertProductPropertyList,
    fen2yuan,
    getDefaultSku,
  } from '@/sheep/hooks/useGoods';
  import { getGoodsDisplayPrice } from '@/sheep/helper/productDetail.mjs';

  const emits = defineEmits(['choose-address', 'change', 'addCart', 'exchange', 'buy', 'close']);
  const props = defineProps({
    goodsInfo: {
      type: Object,
      default() {},
    },
    show: {
      type: Boolean,
      default: false,
    },
    deliveryAddress: Object,
    deliveryUnsupported: Boolean,
    pointMode: Boolean,
    cartOnly: Boolean,
    cashPriceText: String,
    pointPriceText: String,
    exchangeStock: Number,
    exchangeSoldOut: Boolean,
    member: {
      type: Boolean,
      default: false,
    },
  });

  const state = reactive({
    selectedSku: {}, // 选中的 SKU
    currentPropertyArray: {}, // 当前选中的属性，实际是个 Map。key 是 property 编号，value 是 value 编号
  });

  const skuList = computed(() => props.goodsInfo.skus || []);
  const soldOut = computed(() =>
    state.selectedSku.inStock === false || (state.selectedSku.stock ?? props.goodsInfo.stock) <= 0,
  );
  const displayPrice = computed(() =>
    getGoodsDisplayPrice(state.selectedSku, state.selectedSku, props.goodsInfo, props.member),
  );
  const propertyList = computed(() => {
    if (props.goodsInfo.specType === false && skuList.value.length === 1) return [];
    const properties = convertProductPropertyList(skuList.value);
    for (const property of properties) {
      const availableValues = new Set();
      for (const sku of skuList.value) {
        if (sku.stock > 0 && sku.inStock !== false && matchesSelection(sku, property.id)) {
          const value = sku.properties?.find((item) => item.propertyId === property.id);
          if (value) availableValues.add(value.valueId);
        }
      }
      for (const value of property.values) value.disabled = !availableValues.has(value.id);
    }
    return properties;
  });

  function matchesSelection(sku, exceptPropertyId) {
    return Object.entries(state.currentPropertyArray).every(
      ([propertyId, valueId]) =>
        valueId === '' ||
        propertyId === String(exceptPropertyId) ||
        sku.properties?.some(
          (item) => String(item.propertyId) === propertyId && item.valueId === valueId,
        ),
    );
  }

  watch(
    () => state.selectedSku,
    (newVal) => {
      if (newVal.inStock === false && propertyList.value.length) {
        state.currentPropertyArray = {};
        state.selectedSku = {};
        return;
      }
      emits('change', newVal);
    },
    {
      immediate: true, // 立即执行
      deep: true, // 深度监听
    },
  );

  // 输入框改变数量
  function onNumberChange(e) {
    if (e === 0) return;
    if (state.selectedSku.goods_num === e) return;
    state.selectedSku.goods_num = e;
  }

  function onSecondaryAction() {
    if (props.pointMode && props.deliveryUnsupported) return;
    if (!state.selectedSku.id) {
      sheep.$helper.toast('请选择规格');
      return;
    }
    if (soldOut.value) {
      sheep.$helper.toast('库存不足');
      return;
    }

    emits(props.pointMode ? 'exchange' : 'addCart', state.selectedSku);
  }

  // 立即购买
  function onBuy() {
    if (props.deliveryUnsupported) return;
    if (!state.selectedSku.id) {
      sheep.$helper.toast('请选择规格');
      return;
    }
    if (soldOut.value) {
      sheep.$helper.toast('库存不足');
      return;
    }
    emits('buy', state.selectedSku);
  }

  function onSelectSku(propertyId, valueId) {
    if (state.currentPropertyArray[propertyId] === valueId) {
      state.currentPropertyArray[propertyId] = '';
    } else {
      state.currentPropertyArray[propertyId] = valueId;
    }
    const complete = propertyList.value.every(
      ({ id }) =>
        state.currentPropertyArray[id] !== undefined && state.currentPropertyArray[id] !== '',
    );
    const sku = complete && skuList.value.find(
      (item) => item.stock > 0 && item.inStock !== false && matchesSelection(item),
    );
    if (sku) {
      sku.goods_num = Math.min(sku.stock, state.selectedSku.goods_num || 1);
    }
    state.selectedSku = sku || {};
  }

  if (propertyList.value.length === 0) {
    // 单规格商品没有属性值，直接选中默认 SKU。
    const defaultSku = getDefaultSku(skuList.value);
    if (defaultSku) {
      defaultSku.properties = defaultSku.properties || [];
      defaultSku.goods_num = defaultSku.goods_num || 1;
      state.selectedSku = defaultSku;
    }
  }
</script>

<style lang="scss" scoped>
  .sku-address, .delivery-warning {
    padding: 16rpx 24rpx;
    font-size: 26rpx;
    line-height: 40rpx;
  }

  .delivery-note, .delivery-warning {
    color: #a24b0b;
    font-size: 24rpx;
  }

  .delivery-warning {
    background: #fff9e8;
  }

  // 购买
  .buy-box {
    padding: 10rpx 0;

    .add-btn {
      width: 356rpx;
      height: 80rpx;
      border-radius: 40rpx 0 0 40rpx;
      background-color: var(--ui-BG-Main-light);
      color: var(--ui-BG-Main);
    }

    .cart-only {
      width: 66.6667%;
      border-radius: 40rpx;
    }

    .buy-btn {
      width: 356rpx;
      height: 80rpx;
      border-radius: 0 40rpx 40rpx 0;
      background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
      color: #fff;
    }

    .add-btn[disabled], .buy-btn[disabled] {
      background: #eee;
      color: $dark-9;
    }

    .score-btn {
      width: 100%;
      margin: 0 20rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
      color: #fff;
    }
  }

  .ss-modal-box {
    border-radius: 30rpx 30rpx 0 0;
    max-height: 1000rpx;

    .modal-header {
      position: relative;
      padding: 80rpx 20rpx 40rpx;

      .sku-image {
        width: 160rpx;
        height: 160rpx;
        border-radius: 10rpx;
      }

      .header-right {
        height: 160rpx;
      }

      .close-icon {
        position: absolute;
        top: 10rpx;
        right: 20rpx;
        font-size: 46rpx;
        opacity: 0.2;
      }

      .goods-title {
        font-size: 28rpx;
        font-weight: 500;
        line-height: 42rpx;
      }

      .score-img {
        width: 36rpx;
        height: 36rpx;
        margin: 0 4rpx;
      }

      .score-text {
        font-size: 30rpx;
        font-weight: 500;
        color: $red;
        font-family: OPPOSANS;
      }

      .price-text {
        font-size: 30rpx;
        font-weight: 500;
        color: $red;
        font-family: OPPOSANS;

        &::before {
          content: '￥';
          font-size: 30rpx;
          font-weight: 500;
          color: $red;
        }
      }

      .cash-reference, .cash-reference::before {
        font-size: 24rpx;
        color: #666;
      }

      .stock-text {
        font-size: 26rpx;
        color: #999999;
      }
    }

    .modal-content {
      padding: 0 20rpx;

      .modal-content-scroll {
        max-height: min(480rpx, 38vh);

        .label-text {
          font-size: 26rpx;
          font-weight: 500;
        }

        .exchange-stock {
          color: $dark-9;
          font-size: 22rpx;
        }

        .buy-num-box {
          height: 100rpx;
        }

        .spec-btn {
          height: 60rpx;
          min-width: 100rpx;
          padding: 0 30rpx;
          background: #f4f4f4;
          border-radius: 30rpx;
          color: #434343;
          font-size: 26rpx;
          margin-right: 10rpx;
          margin-bottom: 10rpx;
        }

        .disabled-btn {
          font-weight: 400;
          color: #c6c6c6;
          background: #f8f8f8;
        }
      }
    }
  }

  .iconBox {
    width: fit-content;
    height: fit-content;
    padding: 2rpx 10rpx;
    background-color: rgb(255, 242, 241);
    color: #ff2621;
    font-size: 24rpx;
    margin-left: 5rpx;
  }

  .origin-price-text {
    display: block;
    font-size: 26rpx;
    font-weight: 400;
    text-decoration: line-through;
    color: $gray-c;
    font-family: OPPOSANS;

    &::before {
      content: '￥';
    }
  }
  @import '@/sheep/scss/style/_purchase-buttons.scss';

  // 足迹弹窗首次挂载即显示，安全区随布局计算。
  .ss-modal-box.cart-sheet {
    --cart-red: #cc2926;
    color: #222;
    border-radius: 20px 20px 0 0;

    .modal-header {
      padding: 40rpx 36rpx 36rpx;
      align-items: flex-start;
      .sku-image {
        display: block;
        width: 168rpx;
        height: 168rpx;
        border-radius: 20rpx;
      }
      .header-right { height: auto; min-height: 168rpx; min-width: 0; }
      .goods-title { margin-right: 56rpx; font-weight: 600; }
      .price-text {
        margin-top: 12rpx;
        font-size: 42rpx;
        font-weight: 600;
        color: #000;
        &::before { font-size: 28rpx; color: inherit; }
      }
    }
    .cart-close {
      position: absolute;
      top: 28rpx;
      right: 28rpx;
      width: 56rpx;
      height: 56rpx;
      border-radius: 50%;
      background: #f5f5f5;
      color: #666;
      font-size: 40rpx;
      line-height: 1;
    }
    .modal-content {
      padding: 0 36rpx;
      .label-text { font-size: 28rpx; font-weight: 600; }
      .spec-btn {
        min-height: 72rpx;
        height: auto;
        max-width: 100%;
        padding: 12rpx 28rpx;
        border: 2rpx solid transparent;
        border-radius: 16rpx;
        margin: 0 16rpx 16rpx 0;
        line-height: 38rpx;
        white-space: normal;
        word-break: break-all;
        &.cart-selected {
          color: var(--cart-red);
          background: #fff4f2;
          border-color: currentColor;
          font-weight: 600;
        }
        &.disabled-btn { color: #aaa; text-decoration: line-through; }
      }
      .buy-num-box {
        height: 136rpx;
        margin-bottom: 0;
        border-top: 1rpx solid #eee;
      }
    }
    .buy-box {
      padding: 12rpx 36rpx 28rpx;
      padding-bottom: calc(28rpx + env(safe-area-inset-bottom));
    }
  }
</style>
