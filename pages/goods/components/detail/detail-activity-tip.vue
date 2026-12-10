<template>
  <view v-for="activity in offers" :key="activity.type + '-' + activity.id" class="activity-offer"
    @tap="openActivity(activity)">
    <view>
      <text>{{ activity.type === 1 ? '秒杀价' : '拼团价' }}</text>
      <text v-if="Number.isInteger(activity.price)" class="price">￥{{ fen2yuanSimple(activity.price) }}起</text>
      <text class="name">{{ activity.name }}</text>
    </view>
    <text class="action">{{ activity.type === 1 ? '去秒杀' : '去拼团' }} ›</text>
  </view>
</template>

<script setup>
  import { ref, watch } from 'vue';
  import sheep from '@/sheep';
  import { fen2yuanSimple } from '@/sheep/hooks/useGoods';
  import CombinationApi from '@/sheep/api/promotion/combination';
  import SeckillApi from '@/sheep/api/promotion/seckill';

  const props = defineProps({ activityList: { type: Array, default: () => [] } });
  const offers = ref([]);
  watch(() => props.activityList, async (list, _, onCleanup) => {
    const active = list.filter((item) => item.type === 1 || item.type === 3);
    offers.value = active.map((item) => ({ ...item }));
    let current = true;
    onCleanup(() => { current = false; });
    await Promise.allSettled(offers.value.map(async (offer) => {
      const seckill = offer.type === 1;
      const response = seckill ? await SeckillApi.getSeckillActivityListByIds(offer.id)
        : await CombinationApi.getCombinationActivityListByIds(offer.id);
      if (!current || response?.code !== 0) return;
      const row = response.data?.find((item) => item.id === offer.id);
      offer.price = seckill ? row?.seckillPrice : row?.combinationPrice;
    }));
  }, { immediate: true });

  function openActivity(activity) {
    sheep.$router.go(activity.type === 1 ? '/pages/goods/seckill' : '/pages/goods/groupon', { id: activity.id });
  }
</script>

<style lang="scss" scoped>
  .activity-offer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12rpx;
    margin-top: 12rpx;
    padding: 12rpx 16rpx;
    background: #fff2ed;
    color: #973114;
    border-radius: 8rpx;
    font-size: 26rpx;
  }
  .price { margin-left: 8rpx; font-weight: 700; }
  .name { margin-left: 12rpx; }
  .action { flex-shrink: 0; }
</style>
