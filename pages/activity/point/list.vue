<!-- 积分商城：商品列表 -->
<template>
  <s-layout title="积分兑换" navbar="none">
    <s-redemption-navbar title="积分兑换" />
    <view class="activity-grid">
      <s-redemption-grid :items="activities" points />
    </view>
    <button v-if="status === 'error'" class="ss-reset-button" @tap="loadMore">加载失败，点击重试</button>
    <s-empty v-else-if="status === 'noMore' && !activities.length" icon="/static/goods-empty.png" text="暂无积分商品" />
    <uni-load-more v-else :status="status" @tap="loadMore" />
  </s-layout>
</template>

<script setup>
  import { onReady, onReachBottom } from '@dcloudio/uni-app';
  import { ref } from 'vue';
  import PointApi from '@/sheep/api/promotion/point';

  const activities = ref([]);
  const status = ref('more');
  const pageSize = 10;
  let pageNo = 0;

  async function loadMore() {
    if (status.value === 'loading' || status.value === 'noMore') return;
    status.value = 'loading';
    try {
      // Unavailable SPUs are filtered after pagination. A server page can be entirely empty.
      let hasMore;
      do {
        const response = await PointApi.getPointActivityPage({ pageNo: pageNo + 1, pageSize });
        if (response?.code !== 0 || !Array.isArray(response.data?.list)) throw new Error('活动列表加载失败');
        const existing = new Set(activities.value.map((item) => item.id));
        for (const item of response.data.list) {
          if (existing.has(item.id)) continue;
          existing.add(item.id);
          activities.value.push(item);
        }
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

<style scoped>
  .activity-grid {
    display: block;
    padding: 8rpx 16rpx 20rpx;
  }
</style>
