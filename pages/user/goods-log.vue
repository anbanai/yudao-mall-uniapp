<!-- 我的足迹 -->
<template>
  <s-layout title="我的足迹" :bgStyle="{ color: '#f6f6f6' }">
    <su-sticky bgColor="#f6f6f6">
      <view class="history-header">
        <view>共<text class="accent">{{ state.total }}</text>件商品</view>
        <button class="ss-reset-button filter accent" @tap="state.open = !state.open">
          {{ ranges[state.range].label }}
          <text class="cicon-forward arrow" :class="{ expanded: state.open }" />
        </button>
        <view v-if="state.open" class="backdrop" @tap="state.open = false" />
        <view v-if="state.open" class="options">
          <button
            v-for="(range, index) in ranges"
            :key="range.days"
            class="ss-reset-button option"
            :class="{ accent: index === state.range }"
            @tap="selectRange(index)"
          >{{ range.label }}</button>
        </view>
      </view>
    </su-sticky>

    <view class="history-grid">
      <template v-for="item in state.list" :key="item.id">
        <view v-if="item.dateTitle" class="date-title">{{ item.dateTitle }}</view>
        <view class="product" @tap="openDetail(item.spuId)">
          <view class="cover-box">
            <image class="cover" :src="sheep.$url.cdn(item.picUrl)" mode="aspectFill" />
            <view v-if="item.soldOut" class="sold-out"><text class="sold-out-label">已售罄</text></view>
          </view>
          <view class="product-name ss-line-1">{{ item.spuName }}</view>
          <view class="product-bottom">
            <view class="prices">
              <view class="price"><text class="currency">¥</text>{{ fen2yuan(item.price) }}</view>
              <view v-if="item.memberPrice > 0" class="member-price">会员价 ¥{{ fen2yuanSimple(item.memberPrice) }}</view>
            </view>
            <view @tap.stop="addToCart(item)">
              <button class="ss-reset-button cart-btn" :disabled="item.soldOut || state.adding">加入购物车</button>
            </view>
          </view>
        </view>
      </template>
    </view>
    <button v-if="state.failed" class="ss-reset-button retry" @tap="loadMore">加载失败，点击重试</button>
    <s-empty v-else-if="!state.loading && !state.total" text="暂无浏览记录" icon="/static/collect-empty.png" />
    <uni-load-more v-else :status="state.loading ? 'loading' : state.list.length < state.total ? 'more' : 'noMore'"
      @tap="loadMore" />
    <s-select-sku
      v-if="state.goodsInfo"
      :goods-info="state.goodsInfo"
      :show="true"
      :member="true"
      cart-only
      @addCart="submitCart"
      @close="state.goodsInfo = null"
    />
  </s-layout>
</template>

<script setup>
  import { reactive } from 'vue';
  import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import SpuHistoryApi from '@/sheep/api/product/history';
  import OrderApi from '@/sheep/api/trade/order';
  import { isSoldOut } from '@/sheep/components/s-goods-column/goods-list-render.mjs';
  import SSelectSku from '@/sheep/components/s-select-sku/s-select-sku.vue';
  import { fen2yuan, fen2yuanSimple } from '@/sheep/hooks/useGoods';
  import { getCardPrices } from '@/sheep/helper/productDetail.mjs';

  const ranges = [
    { label: '今日', days: 1 },
    { label: '近 3 天', days: 3 },
    { label: '近 1 周', days: 7 },
    { label: '近 1 月', days: 30 },
  ];
  const state = reactive({
    range: 0, open: false, list: [], total: 0, pageNo: 0, loading: false, failed: false,
    goodsInfo: null, adding: false,
  });

  // 日期标题和筛选边界均按北京时间计算，不受设备时区影响。
  const dayMs = 86400000;
  function beijingDate(timestamp) {
    return new Date(timestamp + 8 * 3600000).toISOString().slice(0, 10);
  }

  let generation = 0;
  let startDate;
  let today;
  let visitedDetail = false;

  function reload() {
    generation++;
    const now = Date.now();
    today = beijingDate(now);
    startDate = beijingDate(now - (ranges[state.range].days - 1) * dayMs);
    Object.assign(state, { list: [], total: 0, pageNo: 0, loading: false, failed: false });
    return loadMore();
  }

  function selectRange(index) {
    state.open = false;
    if (state.range === index) return;
    state.range = index;
    uni.pageScrollTo({ scrollTop: 0, duration: 0 });
    return reload();
  }

  function availableSku(sku) {
    return sku.stock > 0 && sku.inStock !== false;
  }

  async function loadMore() {
    if (state.loading || (state.pageNo && state.list.length >= state.total)) return;
    const request = generation;
    const pageNo = state.pageNo + 1;
    state.loading = true;
    state.failed = false;
    try {
      const res = await SpuHistoryApi.getBrowseHistoryPage({
        pageNo, pageSize: 10,
        'createTime[0]': startDate + ' 00:00:00',
        'createTime[1]': today + ' 23:59:59',
      });
      if (request !== generation) return;
      if (res?.code !== 0) {
        state.failed = true;
        return;
      }
      let previous = state.list[state.list.length - 1]?.date;
      const rows = res.data.list.map((item) => {
        const date = beijingDate(item.createTime);
        const title = date === previous ? '' : Number(date.slice(5, 7)) + '月' + Number(date.slice(8)) + '日';
        previous = date;
        return { ...item, date, dateTitle: title, soldOut: isSoldOut(item) || !item.skus?.some(availableSku) };
      });
      state.list.push(...rows);
      state.total = res.data.total;
      state.pageNo = pageNo;
      if (rows.length) void loadPrices(state.list.slice(-rows.length));
    } catch {
      if (request === generation) state.failed = true;
    } finally {
      if (request === generation) state.loading = false;
    }
  }

  async function loadPrices(rows) {
    const result = await OrderApi.getSettlementProduct(rows.map((row) => row.spuId).join(',')).catch(() => null);
    if (result?.code !== 0) return;
    for (const row of rows) {
      const prices = result.data.find((info) => info.spuId === row.spuId)?.skus;
      if (!prices) continue;
      const { regularPrice, memberPrice } = getCardPrices(prices);
      row.price = regularPrice ?? row.price;
      row.memberPrice = memberPrice;
      for (const sku of row.skus) {
        const price = prices.find((item) => item.id === sku.id);
        if (price) Object.assign(sku, price);
      }
      row.soldOut = isSoldOut(row) || !row.skus.some(availableSku);
    }
  }

  function addToCart(item) {
    if (state.adding || item.soldOut || isSoldOut(item)) return;
    if (item.specType) {
      state.goodsInfo = {
        ...item, id: item.spuId, name: item.spuName,
        skus: item.skus.map((sku) => ({ ...sku })),
      };
      return;
    }
    const sku = item.skus.find(availableSku);
    if (sku) return submitCart({ ...sku, goods_num: 1 });
  }

  function submitCart(sku) {
    if (!sku.id || !availableSku(sku) || state.adding) return;
    const selection = { id: sku.id, goods_num: sku.goods_num };
    return sheep.$router.requireFormalAuth(async () => {
      if (state.adding) return;
      state.adding = true;
      try {
        if (await sheep.$store('cart').add(selection)) state.goodsInfo = null;
      } finally {
        state.adding = false;
      }
    });
  }

  function openDetail(id) {
    visitedDetail = true;
    sheep.$router.go('/pages/goods/index', { id });
  }

  onLoad(reload);
  onShow(() => {
    if (visitedDetail || (today && today !== beijingDate(Date.now()))) {
      visitedDetail = false;
      reload();
    }
  });
  onReachBottom(loadMore);
</script>

<style lang="scss" scoped>
  @import '@/sheep/scss/style/_sold-out.scss';

  .history-header {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 70rpx;
    padding: 0 28rpx;
    font-size: 26rpx;
    color: #333;
    .accent { color: #d82c2c; }
  }
  .filter, .option {
    margin: 0;
    font-size: 26rpx;
    line-height: 70rpx;
  }
  .arrow {
    display: inline-block;
    margin-left: 10rpx;
    font-size: 21rpx;
    line-height: 1;
    transform: rotate(90deg);
    &.expanded { transform: rotate(-90deg); }
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 1;
  }
  .options {
    position: absolute;
    right: 20rpx;
    top: 64rpx;
    width: 200rpx;
    z-index: 2;
    background: #fff;
    border-radius: 12rpx;
    box-shadow: 0 6rpx 26rpx rgba(0, 0, 0, 0.12);
  }
  .history-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12rpx 9rpx;
    padding: 0 19rpx;
    color: #333;
  }
  .date-title {
    grid-column: 1 / -1;
    margin: 10rpx 6rpx 0;
    font-size: 28rpx;
    line-height: 36rpx;
    font-weight: 500;
    &:first-child { margin-top: 2rpx; }
  }
  .product {
    overflow: hidden;
    border-radius: 12rpx;
    background: #fff;
  }
  .cover-box {
    position: relative;
    .sold-out { font-size: 26rpx; }
  }
  .cover {
    display: block;
    width: 100%;
    height: 226rpx;
  }
  .product-name {
    margin: 12rpx 10rpx 8rpx;
    font-size: 18rpx;
    line-height: 25rpx;
  }
  .product-bottom {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    min-height: 54rpx;
    padding: 0 8rpx 10rpx 10rpx;
    gap: 4rpx;
    > view:last-child { margin-left: auto; }
  }
  .price {
    font-size: 23rpx;
    line-height: 30rpx;
    white-space: nowrap;
  }
  .currency { font-size: 17rpx; }
  .member-price {
    display: inline-block;
    padding: 0 5rpx;
    border: 1rpx solid currentColor;
    border-radius: 5rpx;
    color: #e31d1a;
    font-size: 14rpx;
    line-height: 20rpx;
    white-space: nowrap;
  }
  .cart-btn {
    margin: 0;
    width: 102rpx;
    font-size: 16rpx;
    font-weight: 500;
    color: #333;
    border: 1rpx solid currentColor;
    border-radius: 30rpx;
    line-height: 36rpx;
    white-space: nowrap;
    &[disabled] { color: #aaa; }
  }
  .retry { font-size: 26rpx; line-height: 88rpx; color: #777; }
</style>
