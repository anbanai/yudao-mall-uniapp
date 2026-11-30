<!-- 积分商城：商品列表 -->
<template>
  <s-layout title="积分商城" navbar="normal" :leftWidth="0" :rightWidth="0">
    <s-point-card ref="cards" class="ss-p-x-20 ss-m-t-20" />
    <button v-if="status === 'error'" class="ss-reset-button" @tap="loadMore">加载失败，点击重试</button>
    <s-empty v-else-if="status === 'noMore' && !cardCount" icon="/static/goods-empty.png" text="暂无积分商品" />
    <uni-load-more v-else :status="status" @tap="loadMore" />
  </s-layout>
</template>

<script setup>
  import { onReady, onReachBottom } from '@dcloudio/uni-app';
  import { ref } from 'vue';
  import PointApi from '@/sheep/api/promotion/point';

  const cards = ref();
  const cardCount = ref(0);
  const status = ref('more');
  const pageSize = 10;
  let pageNo = 0;

  async function loadMore() {
    if (!cards.value || status.value === 'loading' || status.value === 'noMore') return;
    status.value = 'loading';
    try {
      // Unavailable SPUs are filtered after pagination. A server page can be entirely empty.
      let hasMore;
      do {
        const response = await PointApi.getPointActivityPage({ pageNo: pageNo + 1, pageSize });
        if (response?.code !== 0 || !Array.isArray(response.data?.list)) throw new Error('活动列表加载失败');
        if (!cards.value) return;
        cardCount.value = cards.value.concatActivity(response.data.list);
        pageNo += 1;
        hasMore = pageNo * pageSize < response.data.total;
        if (response.data.list.length) break;
      } while (hasMore);
      status.value = hasMore ? 'more' : 'noMore';
    } catch {
      status.value = 'error';
    }
  }
  onReady(loadMore);
  onReachBottom(loadMore);
</script>
