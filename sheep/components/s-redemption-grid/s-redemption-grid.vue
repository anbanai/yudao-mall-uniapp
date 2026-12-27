<template>
  <view v-if="points" class="redemption-grid points">
    <s-goods-column
      v-for="item in items"
      :key="item.activityId"
      variant="point"
      size="md"
      fixed-image
      :data="item"
      @click="sheep.$router.go('/pages/goods/point', { id: item.activityId })"
    />
  </view>
  <view v-else class="redemption-grid">
    <view v-for="item in items" :key="item.id" class="product" @tap="open(item)">
      <view class="cover-box">
        <image class="cover" mode="aspectFill" :src="sheep.$url.cdn(item.picUrl)" />
        <view v-if="isSoldOut(item)" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>
      <view class="copy">
        <view class="name ss-line-1">{{ item.name }}</view>
        <view class="subtitle ss-line-1">{{ item.introduction }}</view>
        <view class="product-bottom">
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
  import { fen2yuan } from '@/sheep/hooks/useGoods';

  defineProps({ items: { type: Array, required: true }, points: Boolean });
  function open(item, selectSku = false) {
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
  .cart {
    margin: 0;
    background: linear-gradient(120deg, #ff9100, #ff5200);
    color: white;
    border-radius: 30rpx;
    position: absolute;
    right: 18rpx;
    bottom: 48rpx;
    height: 52rpx;
    width: 52rpx;
    font-size: 32rpx;
  }
  .points {
    gap: 18rpx;
  }
</style>
