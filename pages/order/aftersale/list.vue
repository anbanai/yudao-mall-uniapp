<!-- 售后列表 -->
<template>
  <s-layout title="退款/售后">
    <!-- tab -->
    <su-sticky bgColor="#fff">
      <su-tabs
        :list="tabMaps"
        :scrollable="false"
        :itemStyle="{ padding: '0 3px', height: '44px' }"
        :activeStyle="{ color: 'var(--ui-BG-Main)', fontWeight: 600, fontSize: '13px' }"
        :inactiveStyle="{ color: 'var(--ui-TC-1)', fontSize: '13px' }"
        @change="onTabsChange"
        :current="state.currentTab"
      />
    </su-sticky>
    <s-empty v-if="state.pagination.total === 0" icon="/static/data-empty.png" text="暂无数据" />
    <!-- 列表 -->
    <view v-if="state.pagination.total > 0">
      <view
        class="list-box"
        v-for="order in state.pagination.list"
        :key="order.id"
        @tap="sheep.$router.go('/pages/order/aftersale/detail', { id: order.id })"
      >
        <view class="order-head ss-flex ss-col-center ss-row-between">
          <text class="no">服务单号：{{ order.no }}</text>
          <text class="state" :class="'status-' + order.status">{{ formatAfterSaleStatus(order) }}</text>
        </view>
        <s-goods-item
          :img="order.picUrl"
          :title="order.spuName"
          :skuText="order.properties.map((property) => property.valueName).join(' ')"
          :price="order.refundPrice"
          priceColor="var(--ui-BG-Main)"
        />
        <view class="apply-box ss-flex ss-col-center ss-row-between">
          <view class="ss-flex ss-col-center">
            <view class="title ss-m-r-20">{{ order.way === 10 ? '仅退款' : order.way === 30 ? '换货' : '退货退款' }}</view>
            <view class="value">{{ formatAfterSaleStatusDescription(order) }}</view>
          </view>
          <text class="_icon-forward"></text>
        </view>
        <button
          class="ss-reset-button tool-btn"
          @tap.stop="onApply(order.id)"
          v-if="order?.buttons.includes('cancel')"
        >
          取消申请
        </button>
      </view>
    </view>
    <uni-load-more
      v-if="state.pagination.total > 0"
      :status="state.loadStatus"
      :content-text="{
        contentdown: '上拉加载更多',
      }"
      @tap="loadMore"
    />
  </s-layout>
</template>

<script setup>
  import sheep from '@/sheep';
  import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app';
  import { reactive } from 'vue';
  import { concat } from '@/sheep/helper/lodash';
  import {
    formatAfterSaleStatus,
    formatAfterSaleStatusDescription,
    handleAfterSaleButtons,
  } from '@/sheep/hooks/useGoods';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';
  import { resetPagination } from '@/sheep/helper/utils';

  const state = reactive({
    currentTab: 0,
    showApply: false,
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
    },
    loadStatus: '',
  });

  const tabMaps = [
    {
      name: '全部',
      value: [],
    },
    {
      name: '申请中',
      value: [10],
    },
    {
      name: '处理中',
      value: [20, 30, 40, 41, 42],
    },
    {
      name: '已完成',
      value: [50],
    },
    {
      name: '已拒绝',
      value: [61, 62, 63],
    },
  ];
  let hasLoaded = false;

  // 切换选项卡
  function onTabsChange(e) {
    resetPagination(state.pagination);
    state.currentTab = e.index;
    getOrderList();
  }

  // 获取售后列表
  async function getOrderList() {
    state.loadStatus = 'loading';
    let { data, code } = await AfterSaleApi.getAfterSalePage({
      pageNo: state.pagination.pageNo,
      pageSize: state.pagination.pageSize,
      statuses: tabMaps[state.currentTab].value.join(','),
    });
    if (code !== 0) {
      return;
    }
    data.list.forEach((order) => handleAfterSaleButtons(order));
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  function onApply(orderId) {
    uni.showModal({
      title: '提示',
      content: '确定要取消此申请吗？',
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AfterSaleApi.cancelAfterSale(orderId);
        if (code === 0) {
          await sheep.$store('user').refreshOrderCount();
          resetPagination(state.pagination);
          await getOrderList();
        }
      },
    });
  }

  onLoad(async (options) => {
    if (options.type) {
      state.currentTab = options.type;
    }
    await getOrderList();
    hasLoaded = true;
  });

  onShow(async () => {
    if (!hasLoaded) {
      return;
    }
    await sheep.$store('user').refreshOrderCount();
    resetPagination(state.pagination);
    await getOrderList();
  });

  // 加载更多
  function loadMore() {
    if (state.loadStatus === 'noMore') {
      return;
    }
    state.pagination.pageNo++;
    getOrderList();
  }

  // 上拉加载更多
  onReachBottom(() => {
    loadMore();
  });
</script>

<style lang="scss" scoped>
  .list-box {
    margin: 10px 12px;
    padding: 14px 4px;
    border-radius: 8px;
    background: var(--ui-BG);
    overflow-wrap: anywhere;

    .order-head {
      margin: 0 10px 4px;
      gap: 8px;
      color: var(--ui-TC-2);
      font-size: 12px;
      line-height: 20px;
      font-variant-numeric: tabular-nums;
    }

    .state {
      flex-shrink: 0;
      font-size: 14px;
      font-weight: 600;
      color: var(--ui-BG-Main);
    }

    .status-50 {
      color: #267455;
    }

    .status-61, .status-62, .status-63 {
      color: var(--ui-TC-2);
    }

    .apply-box {
      margin: 4px 10px 0;
      padding: 10px;
      border-radius: 6px;
      background: #f7f8f9;
      color: var(--ui-TC-2);
      line-height: 20px;
      font-size: 13px;

      .title {
        flex-shrink: 0;
        font-weight: 500;
        color: var(--ui-TC);
      }

      .value {
        font-size: 12px;
      }
    }

    .tool-btn {
      width: 86px;
      height: 34px;
      margin: 12px 10px 0 auto;
      border: 1px solid var(--ui-BG-3);
      border-radius: 18px;
      font-size: 13px;
    }
  }
</style>
