<template>
  <!-- #ifdef MP-WEIXIN -->
  <button class="ss-reset-button share-button" open-type="share">
    <text class="cicon-reply" /><text>分享</text>
  </button>
  <!-- #endif -->
  <!-- #ifndef MP-WEIXIN -->
  <button class="ss-reset-button share-button" @tap="showShareModal">
    <text class="cicon-reply" /><text>分享</text>
  </button>
  <!-- #endif -->
</template>

<script setup>
  import { showShareModal } from '@/sheep/hooks/useModal';
</script>

<style scoped>
  .share-button {
    display: flex;
    align-items: center;
    gap: 6rpx;
    margin-left: 16rpx;
    color: var(--ui-BG-Main);
    font-size: 24rpx;
    white-space: nowrap;
  }
</style>
