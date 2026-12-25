<template>
  <view v-if="quote.point != null" class="ss-flex">
    <image :src="sheep.$url.static('/static/img/shop/goods/score1.svg')" class="point-img" />
    <text class="point-text ss-m-r-16">
      {{ quote.point }}{{ quote.pointPrice ? `+${priceUnit}${fen2yuan(quote.pointPrice)}` : '' }}
    </text>
  </view>
  <view v-else-if="quote.legacy">
    <text class="price-unit ss-font-24">{{ priceUnit }}</text>{{ fen2yuan(quote.price) }}
    <view v-if="quote.memberPrice > 0" class="member-price-note">
      会员价 {{ priceUnit + fen2yuan(quote.memberPrice) }}
    </view>
  </view>
  <view v-else class="goods-price">
    <template v-if="!memberShop && quote.label === '会员价' && !quote.hasActivity">
      <view><text class="unit">{{ priceUnit }}</text>{{ fen2yuan(quote.originalPrice) }}</view>
      <view class="price-tag">会员价 {{ priceUnit }}{{ fen2yuan(quote.price) }}</view>
    </template>
    <template v-else-if="quote.originalPrice != null">
      <view class="price-tag">{{ quote.label }}</view>
      <view class="offer"><text class="unit">{{ priceUnit }}</text>{{ fen2yuan(quote.price) }}</view>
      <view class="regular">{{ priceUnit }}{{ fen2yuan(quote.originalPrice) }}</view>
      <view v-if="memberShop && quote.memberPrice != null" class="reference">
        会员价 {{ priceUnit }}{{ fen2yuan(quote.memberPrice) }}
      </view>
    </template>
    <view v-else><text class="unit">{{ priceUnit }}</text>{{ fen2yuan(quote.price) }}</view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { fen2yuan } from '@/sheep/hooks/useGoods';

  defineProps({
    quote: { type: Object, required: true },
    priceUnit: String,
    memberShop: Boolean,
  });
</script>

<style lang="scss" scoped>
  .member-price-note {
    margin-top: 4rpx;
    color: #999999;
    font-size: 20rpx;
    line-height: 28rpx;
  }

  .point-img {
    width: 30rpx;
    height: 30rpx;
    margin: 0 4rpx;
  }

  .price-unit {
    margin-right: 4rpx;
  }

  .goods-price {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    color: #333;
    line-height: 1.25;
    font-weight: 400;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  .unit {
    font-size: 0.75em;
    margin-right: 2rpx;
  }

  .offer, .price-tag {
    color: #e60012;
  }

  .price-tag {
    padding: 1rpx 6rpx;
    border: 1rpx solid currentColor;
    border-radius: 5rpx;
    font-size: 20rpx;
    line-height: 28rpx;
    margin: 3rpx 0;
  }

  .regular, .reference {
    font-size: 21rpx;
    color: #777;
    line-height: 28rpx;
  }

  .regular {
    text-decoration: line-through;
  }
</style>
