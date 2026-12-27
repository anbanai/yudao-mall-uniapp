<template>
  <view class="goods-category">
    <view v-if="showTabs" class="goods-category__tabs-shell">
      <su-sticky v-if="data.sticky" bgColor="#fff" :z-index="20">
        <view class="goods-category__tabs">
          <su-tabs
            :list="tabs"
            :current="activeIndex"
            :item-style="tabItemStyle"
            :active-style="tabActiveStyle"
            :inactive-style="tabInactiveStyle"
            line-color="#222"
            line-width="36"
            line-height="5"
            @change="handleTabChange"
          />
        </view>
      </su-sticky>
      <view v-else class="goods-category__tabs">
        <su-tabs
          :list="tabs"
          :current="activeIndex"
          :item-style="tabItemStyle"
          :active-style="tabActiveStyle"
          :inactive-style="tabInactiveStyle"
          line-color="#222"
          line-width="36"
          line-height="5"
          @change="handleTabChange"
        />
      </view>
    </view>
    <view v-if="isLoading" class="goods-category__loading" aria-label="加载中">
      <view v-for="item in loadingItems" :key="item" class="goods-category__skeleton">
        <view class="goods-category__skeleton-image" />
        <view class="goods-category__skeleton-line goods-category__skeleton-line--long" />
        <view class="goods-category__skeleton-line" />
      </view>
    </view>
    <s-empty
      v-else-if="loadError"
      icon="/static/internet-empty.png"
      text="商品加载失败，请重试"
      showAction
      actionText="重新加载"
      buttonColor="#ff3000"
      padding-top="80"
      @clickAction="retry"
    />
    <s-empty
      v-else-if="hasLoaded && (!tabs.length || !goodsList.length)"
      icon="/static/data-empty.png"
      :text="tabs.length ? '该分类暂无商品' : '暂无可用分类'"
      padding-top="80"
    />
    <s-goods-shelves
      v-else
      :data="data"
      :styles="styles"
      :goods-list="goodsList"
      variant="productGroup"
    />
  </view>
</template>

<script setup>
  import { useProductQuotes } from '@/sheep/hooks/useProductQuotes';
  import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
  import CategoryApi from '@/sheep/api/product/category';
  import SpuApi from '@/sheep/api/product/spu';
  import {
    buildProductCategoryQuery,
    createProductCategoryLoader,
    getProductCategoryResponseData,
    normalizeCategoryIds,
    orderSelectedCategories,
  } from './product-category.mjs';

  const props = defineProps({
    data: { type: Object, default: () => ({}) },
    styles: { type: Object, default: () => ({}) },
    refreshKey: { type: Number, default: 0 },
  });

  const categories = ref([]);
  const activeIndex = ref(0);
  const goodsList = ref([]);
  const isLoading = ref(false);
  const hasLoaded = ref(false);
  const loadError = ref(false);
  const loadingItems = [1, 2, 3, 4, 5, 6];
  const tabItemStyle = { height: '88rpx', padding: '0 24rpx' };
  const tabActiveStyle = { color: '#202124', fontWeight: '600' };
  const tabInactiveStyle = { color: '#7b8088', fontWeight: '400' };
  let mounted = true;
  let refreshGeneration = 0;

  const selectedCategoryIds = computed(() => normalizeCategoryIds(props.data.categoryIds));
  const tabs = computed(() => [
    ...(props.data.showAll && categories.value.length ? [{ key: 'all', name: '全部' }] : []),
    ...categories.value.map((category) => ({ key: String(category.id), name: category.name })),
  ]);
  const showTabs = computed(() => tabs.value.length > 1);
  const queryData = computed(() => ({
    ...props.data,
    categoryIds: categories.value.map((category) => Number(category.id)),
  }));

  const loader = createProductCategoryLoader(async (query) => {
    const response = await SpuApi.getSpuPage(query);
    return getProductCategoryResponseData(response)?.list || [];
  });

  async function loadActiveTab(generation = refreshGeneration, keepList = false) {
    const tab = tabs.value[activeIndex.value];
    if (!tab) {
      goodsList.value = [];
      isLoading.value = false;
      hasLoaded.value = true;
      return;
    }
    isLoading.value = !keepList;
    hasLoaded.value = keepList;
    loadError.value = false;
    try {
      const result = await loader.load(
        tab.key,
        buildProductCategoryQuery(queryData.value, tab.key === 'all' ? 'all' : Number(tab.key)),
      );
      if (
        result.accepted &&
        mounted &&
        generation === refreshGeneration &&
        tabs.value[activeIndex.value]?.key === tab.key
      ) {
        goodsList.value = result.list;
        isLoading.value = false;
        hasLoaded.value = true;
      }
    } catch {
      if (
        mounted &&
        generation === refreshGeneration &&
        tabs.value[activeIndex.value]?.key === tab.key
      ) {
        if (!keepList) goodsList.value = [];
        isLoading.value = false;
        hasLoaded.value = keepList;
        loadError.value = !keepList;
      }
    }
  }

  function handleTabChange(tab) {
    activeIndex.value = tab.index;
    void loadActiveTab();
  }

  function retry() {
    if (tabs.value.length) {
      void loadActiveTab();
    } else {
      void refresh();
    }
  }

  async function refresh(keepList = false) {
    const generation = ++refreshGeneration;
    loader.clear();
    if (!keepList) {
      categories.value = [];
      goodsList.value = [];
      isLoading.value = true;
      hasLoaded.value = false;
      activeIndex.value = 0;
    }
    loadError.value = false;
    try {
      const categoryIds = selectedCategoryIds.value;
      if (!categoryIds.length) {
        isLoading.value = false;
        hasLoaded.value = true;
        return;
      }
      const response = await CategoryApi.getCategoryListByIds(categoryIds.join(','), {
        showLoading: false,
        showError: false,
      });
      if (!mounted || generation !== refreshGeneration) return;
      const selectedKey = tabs.value[activeIndex.value]?.key;
      categories.value = orderSelectedCategories(
        categoryIds,
        getProductCategoryResponseData(response) || [],
      );
      const index = tabs.value.findIndex((tab) => tab.key === selectedKey);
      activeIndex.value = Math.max(0, index);
      await loadActiveTab(generation, keepList && index >= 0);
    } catch {
      if (!keepList && mounted && generation === refreshGeneration) {
        categories.value = [];
        goodsList.value = [];
        isLoading.value = false;
        hasLoaded.value = false;
        loadError.value = true;
      }
    }
  }

  useProductQuotes(goodsList, refresh);
  watch(
    [
      () => props.refreshKey,
      () => selectedCategoryIds.value.join(','),
      () => props.data.pageSize,
      () => props.data.showAll,
      () => props.data.sortType,
    ],
    ([, ids], [, oldIds]) => void refresh(ids === oldIds && goodsList.value.length > 0),
  );

  onMounted(() => void refresh());
  onUnmounted(() => {
    mounted = false;
    refreshGeneration += 1;
    loader.clear();
  });
</script>

<style lang="scss" scoped>
  .goods-category {
    width: 100%;
    background: #f7f8fa;
  }
  .goods-category__tabs-shell {
    position: relative;
    z-index: 10;
    background: #fff;
    border-bottom: 1rpx solid #edf0f2;
    box-shadow: 0 4rpx 14rpx rgba(31, 35, 41, 0.04);
  }
  .goods-category__tabs {
    padding: 0 16rpx;
    background: #fff;
  }
  .goods-category__loading {
    display: flex;
    flex-wrap: wrap;
    padding: 20rpx 16rpx;
    background: #f7f8fa;
  }
  .goods-category__skeleton {
    box-sizing: border-box;
    width: calc(33.333% - 16rpx);
    margin: 0 8rpx 16rpx;
    overflow: hidden;
    border-radius: 10rpx;
    background: #fff;
    padding-bottom: 20rpx;
  }
  .goods-category__skeleton-image,
  .goods-category__skeleton-line {
    background: linear-gradient(90deg, #f1f3f5 25%, #e8ebee 37%, #f1f3f5 63%);
    background-size: 400% 100%;
    animation: goods-category-shimmer 1.4s ease infinite;
  }
  .goods-category__skeleton-image {
    width: 100%;
    height: 216rpx;
  }
  .goods-category__skeleton-line {
    width: 68%;
    height: 20rpx;
    margin: 16rpx 16rpx 0;
    border-radius: 10rpx;
  }
  .goods-category__skeleton-line--long {
    width: calc(100% - 32rpx);
    margin-top: 18rpx;
  }
  @keyframes goods-category-shimmer {
    0% {
      background-position: 100% 0;
    }
    100% {
      background-position: 0 0;
    }
  }
</style>
