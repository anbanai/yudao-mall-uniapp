<template>
  <product-detail v-if="loaded" :detail-id="detailId" :select-sku="selectSku" :refresh-key="refreshKey" />
</template>

<script setup>
  import { ref } from 'vue';
  import { onLoad, onPageScroll, onShareAppMessage, onShareTimeline, onShow } from '@dcloudio/uni-app';
  import ProductDetail from './components/product-detail.vue';

  const selectSku = ref(false);
  const loaded = ref(false);
  const detailId = ref('');
  const refreshKey = ref(0);
  onLoad((options) => {
    detailId.value = options.id || '';
    selectSku.value = String(options.selectSku) === '1';
    loaded.value = true;
  });
  onShow(() => refreshKey.value++);
  onPageScroll(() => {});
  // 注册微信原生页面回调，详情加载后由 s-layout 提供商品分享信息。
  // #ifdef MP-WEIXIN
  onShareAppMessage(() => ({ path: `/pages/goods/index?id=${encodeURIComponent(detailId.value)}` }));
  onShareTimeline(() => ({ query: `id=${encodeURIComponent(detailId.value)}` }));
  // #endif
</script>
