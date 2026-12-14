<!-- 售后日志列表  -->
<template>
  <s-layout title="售后进度" navbarBackgroundColor="#fff1ec">
    <sale-status v-if="state.info" :info="state.info" />
    <view class="log-box">
      <view class="heading">进度记录</view>
      <view v-if="state.loaded && !state.list.length">暂无进度记录</view>
      <view v-for="(item, index) in state.list" :key="item.id">
        <log-item :item="item" :index="index" :data="state.list" />
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { onLoad } from '@dcloudio/uni-app';
  import { reactive } from 'vue';
  import logItem from './log-item.vue';
  import SaleStatus from './sale-status.vue';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';

  const state = reactive({
    list: [],
    info: null,
    loaded: false,
  });

  async function getDetail(id) {
    const result = await AfterSaleApi.getAfterSaleLogList(id);
    state.list = result?.data || [];
    state.loaded = true;
  }

  onLoad((options) => {
    AfterSaleApi.getAfterSale(options.id).then((res) => { state.info = res?.data; });
    getDetail(options.id);
  });
</script>

<style lang="scss" scoped>
  .log-box {
    padding: 24rpx 24rpx 24rpx 40rpx;
    background-color: #fff;
  }
  .heading {
    font-size: 30rpx;
    font-weight: 600;
    margin-bottom: 38rpx;
  }
</style>
