<template>
  <!-- #ifdef MP-WEIXIN -->
  <button class="ss-reset-button share-button" open-type="share">
    <uni-icons type="redo-filled" size="36rpx" color="#292929" />
    <text>分享</text>
  </button>
  <!-- #endif -->
  <!-- #ifndef MP-WEIXIN -->
  <button class="ss-reset-button share-button" @tap="showShareModal">
    <uni-icons type="redo-filled" size="36rpx" color="#292929" />
    <text>分享</text>
  </button>
  <!-- #endif -->
</template>

<script setup>
  import { showShareModal } from '@/sheep/hooks/useModal';
</script>

<style scoped>
  .share-button {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    justify-content: flex-start;
    align-items: center;
    min-width: 68rpx;
    min-height: 68rpx;
    line-height: 26rpx;
    margin-left: 16rpx;
    color: #333;
    font-size: 21rpx;
    white-space: nowrap;

  }
</style>
