<!-- 搜索界面 -->
<template>
  <s-layout :bgStyle="{ color: '#FFF' }" class="set-wrap" title="搜索">
    <view class="ss-p-x-24">
      <view class="ss-flex ss-col-center">
        <uni-search-bar
          v-model="state.keyword"
          class="ss-flex-1"
          radius="33"
          placeholder="请输入关键字"
          cancelButton="none"
          :focus="true"
          @confirm="onSearch($event.value)"
        />
      </view>

      <view v-if="state.historyList.length" class="keyword-section">
        <view class="ss-flex ss-row-between ss-col-center keyword-heading">
          <view class="keyword-title">历史搜索</view>
          <button class="clean-history ss-reset-button" @tap="onDelete"> 清除搜索历史 </button>
        </view>
        <view class="ss-flex ss-col-center ss-row-left ss-flex-wrap">
          <button
            class="keyword-btn ss-reset-button"
            @tap="onSearch(item.keyword)"
            v-for="item in visibleHistoryList"
            :key="item.keyword"
          >
            {{ item.keyword }}
          </button>
          <button
            v-if="canExpandHistory"
            class="expand-history ss-reset-button"
            @tap="state.isHistoryExpanded = !state.isHistoryExpanded"
          >
            {{ state.isHistoryExpanded ? '收起' : '展开' }}
          </button>
        </view>
      </view>

      <view v-if="state.hotKeywordList.length" class="keyword-section">
        <view class="keyword-heading">
          <view class="keyword-title">热门搜索</view>
        </view>
        <view class="ss-flex ss-col-center ss-row-left ss-flex-wrap">
          <button
            class="keyword-btn ss-reset-button"
            @tap="onSearch(item)"
            v-for="item in state.hotKeywordList"
            :key="item"
          >
            {{ item }}
          </button>
        </view>
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { computed, reactive } from 'vue';
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import ConfigApi from '@/sheep/api/infra/config';
  import {
    addSearchHistory,
    HOT_SEARCH_CONFIG_KEY,
    normalizeHotSearchKeywords,
    normalizeSearchHistory,
  } from './search-history.mjs';

  const SEARCH_HISTORY_STORAGE_KEY = 'searchHistory';
  const DEFAULT_HISTORY_COUNT = 10;

  const state = reactive({
    keyword: '',
    historyList: [],
    hotKeywordList: [],
    isHistoryExpanded: false,
  });

  const visibleHistoryList = computed(() =>
    state.isHistoryExpanded ? state.historyList : state.historyList.slice(0, DEFAULT_HISTORY_COUNT),
  );
  const canExpandHistory = computed(() => state.historyList.length > DEFAULT_HISTORY_COUNT);

  function onSearch(keyword) {
    keyword = String(keyword || '').trim();
    if (!keyword) {
      return;
    }
    state.keyword = keyword;
    state.historyList = addSearchHistory(state.historyList, keyword);
    uni.setStorageSync(SEARCH_HISTORY_STORAGE_KEY, state.historyList);
    sheep.$router.go('/pages/goods/list', { keyword });
  }

  function onDelete() {
    uni.showModal({
      title: '提示',
      content: '确认清除搜索历史吗？',
      success: function (res) {
        if (res.confirm) {
          state.historyList = [];
          state.isHistoryExpanded = false;
          uni.removeStorageSync(SEARCH_HISTORY_STORAGE_KEY);
        }
      },
    });
  }

  function loadSearchHistory() {
    state.historyList = normalizeSearchHistory(uni.getStorageSync(SEARCH_HISTORY_STORAGE_KEY));
    uni.setStorageSync(SEARCH_HISTORY_STORAGE_KEY, state.historyList);
  }

  async function loadHotSearchKeywords() {
    try {
      const result = await ConfigApi.getValueByKey(HOT_SEARCH_CONFIG_KEY);
      if (result?.code === 0) {
        state.hotKeywordList = normalizeHotSearchKeywords(result.data);
      }
    } catch (error) {
      console.warn('[搜索] 热门搜索词加载失败', error);
    }
  }

  onLoad(() => {
    loadSearchHistory();
    void loadHotSearchKeywords();
  });
</script>

<style lang="scss" scoped>
  .keyword-section {
    margin-top: 52rpx;
  }

  .keyword-heading {
    margin-bottom: 20rpx;
  }

  .keyword-title {
    font-weight: bold;
    color: #333333;
    font-size: 30rpx;
  }

  .clean-history {
    font-weight: 500;
    color: #999999;
    font-size: 28rpx;
  }

  .keyword-btn,
  .expand-history {
    padding: 0 28rpx;
    min-height: 60rpx;
    background: #ffffff;
    border: 1rpx solid #e8e8e8;
    border-radius: 32rpx;
    font-size: 28rpx;
    color: #333333;
    max-width: 690rpx;
    margin: 0 16rpx 20rpx 0;
  }

  .expand-history {
    color: #666666;
  }
</style>
