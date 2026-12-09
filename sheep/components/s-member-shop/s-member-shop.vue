<template>
  <view class="member-shop">
    <view class="member-shop__heading">
      <view class="member-shop__title-wrap">
        <text class="member-shop__eyebrow">MEMBER SHOP</text>
        <text class="member-shop__title">{{ data.title || '会员专享' }}</text>
      </view>
      <text class="member-shop__note">会员等级专属价格</text>
    </view>

    <view v-if="state.loading" class="member-shop__state">正在加载会员商品</view>
    <s-empty
      v-else-if="state.error"
      icon="/static/internet-empty.png"
      text="会员商品加载失败，请重试"
      showAction
      actionText="重新加载"
      padding-top="40"
      @clickAction="refresh"
    />
    <s-empty
      v-else-if="state.loaded && !state.list.length"
      icon="/static/data-empty.png"
      text="暂无会员商城商品"
      padding-top="40"
    />
    <s-goods-shelves
      v-else-if="state.list.length"
      :data="shelvesData"
      :styles="styles"
      :goods-list="state.list"
      variant="memberShop"
    />

    <button
      v-if="data.showMore && state.list.length"
      class="member-shop__more ss-reset-button"
      @tap="showAll"
    >
      查看全部会员商品 <text class="sicon-forward" />
    </button>
  </view>
</template>

<script setup>
  import { computed, onUnmounted, reactive, watch } from 'vue';
  import { onShow } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import SpuApi from '@/sheep/api/product/spu';
  import OrderApi from '@/sheep/api/trade/order';
  import { appendSettlementProduct } from '@/sheep/hooks/useGoods';
  import { buildMemberShopQuery } from './member-shop.mjs';

  const props = defineProps({
    data: { type: Object, default: () => ({}) },
    styles: { type: Object, default: () => ({}) },
    refreshKey: { type: Number, default: 0 },
  });

  const state = reactive({
    list: [],
    loaded: false,
    loading: false,
    error: false,
  });
  const shelvesData = computed(() => ({
    ...props.data,
    fields: {
      name: { show: true, color: '#20251f' },
      price: { show: true, color: '#8d2b25' },
      ...(props.data.fields || {}),
    },
    layoutType: props.data.layoutType || 'twoCol',
    space: props.data.space ?? 8,
    borderRadiusTop: props.data.borderRadiusTop ?? 8,
    borderRadiusBottom: props.data.borderRadiusBottom ?? 8,
  }));
  let generation = 0;
  let hasShown = false;

  async function refresh() {
    const currentGeneration = ++generation;
    state.list = [];
    state.error = false;
    state.loaded = false;
    state.loading = true;
    try {
      const response = await SpuApi.getSpuPage(
        buildMemberShopQuery(props.data),
      );
      if (currentGeneration !== generation) return;
      if (response?.code !== 0) throw new Error(response?.msg || '加载失败');
      state.list = Array.isArray(response.data?.list) ? response.data.list : [];
      if (state.list.length) {
        void OrderApi.getSettlementProduct(state.list.map((item) => item.id).join(','))
          .then((result) => {
            if (currentGeneration !== generation || result?.code !== 0) return;
            appendSettlementProduct(state.list, result.data);
          })
          .catch(() => {});
      }
    } catch {
      if (currentGeneration === generation) state.error = true;
    } finally {
      if (currentGeneration === generation) {
        state.loading = false;
        state.loaded = true;
      }
    }
  }

  function showAll() {
    sheep.$router.go('/pages/goods/list', { memberShop: true });
  }

  watch(
    () => [props.data.pageSize, props.data.sortType, props.refreshKey],
    refresh,
    { immediate: true },
  );
  onShow(() => {
    if (!hasShown) {
      hasShown = true;
      return;
    }
    void refresh();
  });
  onUnmounted(() => {
    generation += 1;
  });
</script>

<style lang="scss" scoped>
  .member-shop {
    padding: 24rpx;
    border-radius: 12rpx;
    background: #fff;
  }

  .member-shop__heading {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: 20rpx;
  }

  .member-shop__title-wrap {
    display: flex;
    flex-direction: column;
    gap: 4rpx;
  }

  .member-shop__eyebrow {
    color: #687064;
    font-size: 18rpx;
    font-weight: 700;
  }

  .member-shop__title {
    color: #20251f;
    font-size: 34rpx;
    font-weight: 650;
  }

  .member-shop__note {
    color: #8d2b25;
    font-size: 20rpx;
  }

  .member-shop__state {
    padding: 44rpx 0;
    color: #777;
    font-size: 24rpx;
    text-align: center;
  }

  .member-shop__more {
    width: 100%;
    padding: 24rpx 8rpx 4rpx;
    color: #8d2b25;
    font-size: 24rpx;
    text-align: center;
  }
</style>
