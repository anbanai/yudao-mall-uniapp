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
    <template v-if="quote.activityPrice != null">
      <view class="activity-tag">活动价</view>
      <view class="offer">
        <view><text class="unit">{{ priceUnit }}</text>{{ fen2yuan(quote.activityPrice) }}</view>
        <text v-if="quote.memberPrice != null" class="regular">
          {{ priceUnit }}{{ fen2yuan(quote.originalPrice) }}
        </text>
      </view>
      <view v-if="quote.memberPrice == null" class="regular">
        {{ priceUnit }}{{ fen2yuan(quote.originalPrice) }}
      </view>
    </template>
    <view v-else>
      <text class="unit">{{ priceUnit }}</text>{{ fen2yuan(quote.originalPrice ?? quote.price) }}
    </view>
    <view v-if="quote.memberPrice != null" class="price-tag">
      会员价 {{ priceUnit }}{{ fen2yuanSimple(quote.memberPrice) }}
    </view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { fen2yuan, fen2yuanSimple } from '@/sheep/hooks/useGoods';

  defineProps({
    quote: { type: Object, required: true },
    priceUnit: String,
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

  .activity-tag {
    padding: 1rpx 6rpx;
    border-radius: 5rpx;
    background: #e60012;
    color: #fff;
    font-size: 0.5em;
    line-height: 1.45;
  }

  .offer {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 5rpx;
    color: #e60012;
  }

  .price-tag {
    padding: 1rpx 6rpx;
    border: 1rpx solid currentColor;
    border-radius: 5rpx;
    color: #e60012;
    font-size: 0.64em;
    line-height: 1.3;
  }

  .regular {
    color: #999;
    font-size: 0.68em;
    text-decoration: line-through;
  }

  .offer .regular {
    font-size: 0.55em;
  }
</style>
