<template>
  <button class="ss-reset-button share-button" @tap="showShareModal">
    <uni-icons type="upload" size="36rpx" color="#544f4b" />
    <text>分享</text>
  </button>
</template>

<script setup>
  import { showShareModal } from '@/sheep/hooks/useModal';
</script>

<style scoped>
  .share-button {
    display: flex;
    flex: 0 0 auto;
    gap: 6rpx;
    align-items: center;
    min-height: 76rpx;
    margin-left: 14rpx;
    color: #544f4b;
    font-size: 23rpx;
    white-space: nowrap;
  }
</style>
