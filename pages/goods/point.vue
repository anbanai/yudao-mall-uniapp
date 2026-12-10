<template>
  <product-detail v-if="loaded" :detail-id="detailId" :refresh-key="refreshKey" point-mode />
</template>

<script setup>
  import { ref } from 'vue';
  import { onLoad, onPageScroll, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app';
  import ProductDetail from './components/product-detail.vue';

  const loaded = ref(false);
  const detailId = ref('');
  const refreshKey = ref(0);
  onLoad((options) => {
    detailId.value = options.id || '';
    loaded.value = true;
  });
  onShow(() => refreshKey.value++);
  onPageScroll(() => {});
  // 注册微信原生页面回调，详情加载后由 s-layout 提供商品分享信息。
  // #ifdef MP-WEIXIN
  onShareAppMessage(() => ({ path: `/pages/goods/point?id=${encodeURIComponent(detailId.value)}` }));
  onShareTimeline(() => ({ query: `id=${encodeURIComponent(detailId.value)}` }));
  // #endif
</script>
