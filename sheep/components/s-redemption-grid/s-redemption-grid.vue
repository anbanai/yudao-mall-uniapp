<template>
  <view class="redemption-grid" :class="{ points }">
    <view v-for="item in items" :key="item.id" class="product" @tap="open(item)">
      <view class="cover-box">
        <image class="cover" mode="aspectFill" :src="sheep.$url.cdn(item.picUrl)" />
        <view v-if="isSoldOut(item)" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>
      <view class="copy">
        <view class="name ss-line-1">{{ points ? item.spuName : item.name }}</view>
        <view class="subtitle ss-line-1">{{ item.introduction }}</view>
        <view v-if="points" class="product-bottom">
          <view class="price">
            <image class="coin" :src="sheep.$url.static('/static/img/shop/goods/score1.svg')" />
            {{ item.point }}<text v-if="item.price > 0">+￥{{ fen2yuanSimple(item.price) }}</text>
          </view>
          <button class="ss-reset-button exchange">立即兑换</button>
        </view>
        <view v-else class="product-bottom">
          <text class="price">￥{{ fen2yuan(item.price) }}</text>
          <button class="ss-reset-button cart" aria-label="加入购物车" @tap.stop="open(item, true)">
            <text class="cicon-cart-o" />
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { isSoldOut } from '@/sheep/components/s-goods-column/goods-list-render.mjs';
  import { fen2yuan, fen2yuanSimple } from '@/sheep/hooks/useGoods';

  const props = defineProps({ items: { type: Array, required: true }, points: Boolean });
  function open(item, selectSku = false) {
    if (props.points) return sheep.$router.go('/pages/goods/point', { id: item.id });
    sheep.$router.go('/pages/goods/index', selectSku ? { id: item.id, selectSku: 1 } : { id: item.id });
  }
</script>

<style lang="scss" scoped>
  @import '@/sheep/scss/style/_sold-out.scss';

  .redemption-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18rpx 16rpx;
  }
  .product {
    overflow: hidden;
    background: white;
    border-radius: 20rpx;
  }
  .cover-box {
    position: relative;
  }
  .cover {
    display: block;
    width: 100%;
    height: 354rpx;
  }
  .copy {
    position: relative;
    padding: 20rpx 16rpx 18rpx;
    font-size: 24rpx;
    color: #222;
  }
  .name, .subtitle {
    line-height: 34rpx;
    height: 34rpx;
  }
  .subtitle {
    color: #999;
    margin: 14rpx 60rpx 14rpx 0;
    font-size: 22rpx;
  }
  .product-bottom, .price {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
  }
  .product-bottom {
    justify-content: space-between;
    gap: 6rpx;
  }
  .price {
    font-size: 26rpx;
    color: #e60000;
    line-height: 36rpx;
  }
  .cart, .exchange {
    margin: 0;
    background: linear-gradient(120deg, #ff9100, #ff5200);
    color: white;
    border-radius: 30rpx;
  }
  .cart {
    position: absolute;
    right: 18rpx;
    bottom: 48rpx;
    height: 52rpx;
    width: 52rpx;
    font-size: 32rpx;
  }
  .points {
    gap: 22rpx 20rpx;
  }
  .points .cover {
    height: 366rpx;
  }
  .points .copy {
    padding: 20rpx 16rpx 32rpx;
  }
  .points .subtitle {
    margin: 0 0 6rpx;
    font-size: 24rpx;
  }
  .points .product-bottom {
    flex-wrap: nowrap;
  }
  .points .price {
    flex: 1;
    min-width: 0;
    flex-wrap: nowrap;
    white-space: nowrap;
    font-size: 34rpx;
    gap: 6rpx;
    text { font-size: 23rpx; }
  }
  .coin { width: 28rpx; height: 28rpx; }
  .exchange {
    flex: 0 0 auto;
    height: 50rpx;
    padding: 0 18rpx;
    margin-left: 8rpx;
    font-size: 24rpx;
  }
</style>
