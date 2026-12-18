<template>
  <view class="category-section">
    <view v-if="category?.picUrl" class="category-banner" @tap="openCategory">
      <image :src="sheep.$url.cdn(category.picUrl)" mode="aspectFill" lazy-load />
    </view>

    <view v-if="loading" class="section-state">加载中...</view>
    <view v-else-if="error" class="section-state">加载失败</view>
    <view v-else-if="!products.length" class="section-state">暂无商品</view>
    <view v-else class="product-grid">
      <view
        v-for="product in products"
        :key="product.id"
        class="product-item"
        @tap="openProduct(product.id)"
      >
        <view class="product-image-box">
          <image
            v-if="product.image || product.picUrl"
            class="product-image"
            :src="sheep.$url.cdn(product.image || product.picUrl)"
            mode="aspectFill"
            lazy-load
          />
          <view v-if="isSoldOut(product)" class="sold-out"><text class="sold-out-label">已售罄</text></view>
        </view>
        <view class="product-name ss-line-2">{{ product.name || product.title }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { isSoldOut } from '@/sheep/components/s-goods-column/goods-list-render.mjs';

  const props = defineProps({
    category: {
      type: Object,
      default: () => ({}),
    },
    products: {
      type: Array,
      default: () => [],
    },
    loading: {
      type: Boolean,
      default: false,
    },
    error: {
      type: Boolean,
      default: false,
    },
  });

  function openProduct(id) {
    if (!id) {
      return;
    }
    sheep.$router.go('/pages/goods/index', { id });
  }

  function openCategory() {
    if (!props.category?.id) {
      return;
    }
    sheep.$router.go('/pages/goods/list', { categoryId: props.category.id });
  }
</script>

<style lang="scss" scoped>
  @import '@/sheep/scss/style/_sold-out.scss';

  .sold-out {
    font-size: 24rpx;
  }

  .category-section {
    margin-bottom: 16rpx;
  }

  .category-banner {
    position: relative;
    overflow: hidden;
    width: 100%;
    height: 220rpx;
    margin-bottom: 16rpx;
    border-radius: 20rpx;
    background: #f5f5f5;
  }

  .category-banner image {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }

  .product-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 16rpx;
  }

  .product-item {
    margin-bottom: 20rpx;
    text-align: center;
  }

  .product-image-box {
    position: relative;
    display: block;
    width: 100%;
    height: 0;
    padding-top: 100%;
    background: #fff;
  }

  .product-image {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }

  .product-name {
    margin: 14rpx 4rpx 0;
    color: #222;
    font-size: 28rpx;
    line-height: 1.35;
  }

  .section-state {
    padding: 56rpx 0;
    color: #999;
    font-size: 26rpx;
    text-align: center;
  }
</style>
