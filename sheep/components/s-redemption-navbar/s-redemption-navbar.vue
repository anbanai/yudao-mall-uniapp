<template>
  <view class="coupon-navbar">
    <su-status-bar />
    <view class="coupon-navbar__body">
      <view class="coupon-navbar__home" role="button" aria-label="商城首页" @tap="goHome">
        <text class="cicon-home-o" />
      </view>
      <text class="coupon-navbar__title">{{ title }}</text>
      <!-- #ifndef MP-WEIXIN -->
      <view class="coupon-navbar__capsule" role="button" aria-label="快捷菜单" @tap="showMenuTools">
        <uni-icons type="more-filled" size="28rpx" color="#111" />
        <view class="coupon-navbar__divider" />
        <view class="coupon-navbar__minus" />
        <view class="coupon-navbar__divider" />
        <view class="coupon-navbar__target">
          <view class="coupon-navbar__target-dot" />
        </view>
      </view>
      <!-- #endif -->
    </view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { showMenuTools } from '@/sheep/hooks/useModal';

  defineProps({ title: { type: String, required: true } });
  function goHome() {
    sheep.$router.go('/pages/index/index');
  }
</script>

<style lang="scss" scoped>
  .coupon-navbar {
    background: #fff;
  }
  .coupon-navbar__body {
    position: relative;
    display: flex;
    height: 88rpx;
    align-items: center;
    justify-content: center;
    background: #fff;
  }
  .coupon-navbar__home {
    position: absolute;
    left: 10rpx;
    font-size: 32rpx;
    display: flex;
    width: 58rpx;
    height: 58rpx;
    align-items: center;
    justify-content: center;
    border: 1rpx solid #e6e6e6;
    border-radius: 50%;
    color: #111;
    background: #fff;
    box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
  }
  .coupon-navbar__title {
    color: #202020;
    font-size: 30rpx;
    font-weight: 500;
    line-height: 1;
  }
  .coupon-navbar__capsule {
    position: absolute;
    right: 16rpx;
    display: flex;
    width: 216rpx;
    height: 58rpx;
    align-items: center;
    justify-content: space-evenly;
    border: 1rpx solid #e6e6e6;
    border-radius: 30rpx;
    color: #111;
    background: #fff;
    box-shadow: 0 1rpx 4rpx rgba(0, 0, 0, 0.03);
  }
  .coupon-navbar__divider {
    width: 1rpx;
    height: 34rpx;
    background: #e6e6e6;
  }
  .coupon-navbar__minus {
    width: 25rpx;
    height: 5rpx;
    border-radius: 5rpx;
    background: #111;
  }
  .coupon-navbar__target {
    display: flex;
    width: 36rpx;
    height: 36rpx;
    align-items: center;
    justify-content: center;
    border: 5rpx solid #111;
    border-radius: 50%;
  }
  .coupon-navbar__target-dot {
    width: 12rpx;
    height: 12rpx;
    border-radius: 50%;
    background: #111;
  }
</style>
