<!-- 我的积分 -->
<template>
  <s-layout class="wallet-wrap" title="我的积分" navbar="inner">
    <view
      class="header-box ss-flex ss-flex-col ss-row-center ss-col-center"
      :style="[
        {
          marginTop: '-' + Number(statusBarHeight + 88) + 'rpx',
          paddingTop: Number(statusBarHeight + 88) + 'rpx',
        },
      ]"
    >
      <view class="header-bg">
        <view class="bg" />
      </view>
      <view class="score-box ss-flex-col ss-row-center ss-col-center">
        <view class="ss-m-b-30">
          <text class="all-title ss-m-r-8">当前积分</text>
        </view>
        <text class="all-num">{{ userInfo.point || 0 }}</text>
      </view>
    </view>
    <!-- tab -->
    <su-sticky :customNavHeight="sys_navBar">
      <!-- 统计 -->
      <view class="filter-box ss-p-x-30 ss-flex ss-col-center ss-row-between">
        <uni-datetime-picker
          :modelValue="state.date"
          type="daterange"
          @change="onChangeTime"
          :end="state.today"
        >
          <button class="ss-reset-button date-btn">
            <text>{{ dateFilterText }}</text>
            <text class="cicon-drop-down ss-seldate-icon"></text>
          </button>
        </uni-datetime-picker>
        <button v-if="state.date.length" class="ss-reset-button date-btn" @tap="onChangeTime([])">
          清除日期
        </button>

        <!-- TODO 芋艿：【钱包-可优化】展示一下 -->
        <!--				<view class="total-box">-->
        <!--					<view class="ss-m-b-10">总收入￥{{ state.pagination.income }}</view>-->
        <!--					<view>总支出￥{{ -state.pagination.expense }}</view>-->
        <!--				</view>-->
      </view>
      <su-tabs
        :list="tabMaps"
        @change="onChange"
        :scrollable="false"
        :current="state.currentTab"
      ></su-tabs>
    </su-sticky>

    <!-- list -->
    <view class="list-box">
      <view v-if="state.pagination.total > 0">
        <view
          class="list-item ss-flex ss-col-center ss-row-between"
          v-for="item in state.pagination.list"
          :key="item.id"
        >
          <view class="ss-flex-col list-content">
            <view class="name"
              >{{ getPointRecordDisplay(item).title
              }}{{ item.description ? ' - ' + item.description : '' }}</view
            >
            <view class="time">
              {{ sheep.$helper.timeFormat(item.createTime, 'yyyy-mm-dd hh:MM:ss') }}
              <text :class="['point-status', getPointRecordDisplay(item).statusClass]">
                · {{ getPointRecordDisplay(item).statusText }}
              </text>
            </view>
            <view class="time" v-if="item.effectiveTime">
              生效于 {{ sheep.$helper.timeFormat(item.effectiveTime, 'yyyy-mm-dd hh:MM:ss') }}
            </view>
          </view>
          <view class="add" v-if="item.point > 0">+{{ item.point }}</view>
          <view class="minus" v-else>{{ item.point }}</view>
        </view>
      </view>
      <s-empty v-else text="暂无数据" icon="/static/data-empty.png" />
    </view>

    <uni-load-more
      v-if="state.pagination.total > 0"
      :status="state.loadStatus"
      :content-text="{
        contentdown: '上拉加载更多',
      }"
      @tap="onLoadMore"
    />
  </s-layout>
</template>

<script setup>
  import sheep from '@/sheep';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import { computed, reactive } from 'vue';
  import { concat } from '@/sheep/helper/lodash';
  import dayjs from 'dayjs';
  import PointApi from '@/sheep/api/member/point';
  import { resetPagination } from '@/sheep/helper/utils';
  import { getPointRecordDisplay } from '@/sheep/helper/pointRecord.mjs';
  import uniDatetimePicker from '../components/uni-datetime-picker/uni-datetime-picker.vue';

  const statusBarHeight = sheep.$platform.device.statusBarHeight * 2;
  const userInfo = computed(() => sheep.$store('user').userInfo);
  const sys_navBar = sheep.$platform.navbar;

  const state = reactive({
    currentTab: 0,
    pagination: {
      list: [],
      total: 0,
      pageSize: 6,
      pageNo: 1,
    },
    loadStatus: '',
    date: [],
    today: '',
  });

  const tabMaps = [
    {
      name: '全部',
      value: 'all',
    },
    {
      name: '收入',
      value: 'true',
    },
    {
      name: '支出',
      value: 'false',
    },
  ];

  const dateFilterText = computed(() => {
    if (!state.date.length) {
      return '全部时间';
    }
    return state.date[0] === state.date[1] ? state.date[0] : state.date.join('~');
  });

  async function getLogList() {
    state.loadStatus = 'loading';
    const { currentTab, date } = state;
    const params = {
      pageNo: state.pagination.pageNo,
      pageSize: state.pagination.pageSize,
      addStatus: currentTab > 0 ? tabMaps[currentTab].value : undefined,
    };
    if (date.length) {
      params['createTime[0]'] = date[0] + ' 00:00:00';
      params['createTime[1]'] = date[1] + ' 23:59:59';
    }
    const { code, data } = await PointApi.getPointRecordPage(params);
    if (code !== 0 || date !== state.date || currentTab !== state.currentTab) {
      return;
    }
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  onLoad(() => {
    state.today = dayjs().format('YYYY-MM-DD');
    getLogList();
  });

  function onChange(e) {
    state.currentTab = e.index;
    resetPagination(state.pagination);
    getLogList();
  }

  function onChangeTime(date) {
    state.date = date;
    resetPagination(state.pagination);
    getLogList();
  }

  function onLoadMore() {
    if (state.loadStatus === 'noMore') {
      return;
    }
    state.pagination.pageNo++;
    getLogList();
  }

  onReachBottom(() => {
    onLoadMore();
  });
</script>

<style lang="scss" scoped>
  .header-box {
    width: 100%;
    background: linear-gradient(180deg, var(--ui-BG-Main) 0%, var(--ui-BG-Main-gradient) 100%)
      no-repeat;
    background-size: 750rpx 100%;
    padding: 0 0 120rpx 0;
    box-sizing: border-box;

    .score-box {
      height: 100%;

      .all-num {
        font-size: 50rpx;
        font-weight: bold;
        color: #fff;
        font-family: OPPOSANS;
      }

      .all-title {
        font-size: 26rpx;
        font-weight: 500;
        color: #fff;
      }

      .cicon-help-o {
        color: #fff;
        font-size: 28rpx;
      }
    }
  }

  // 筛选
  .filter-box {
    height: 114rpx;
    background-color: $bg-page;

    .total-box {
      font-size: 24rpx;
      font-weight: 500;
      color: $dark-9;
    }

    .date-btn {
      background-color: $white;
      line-height: 54rpx;
      border-radius: 27rpx;
      padding: 0 20rpx;
      font-size: 24rpx;
      font-weight: 500;
      color: $dark-6;

      .ss-seldate-icon {
        font-size: 50rpx;
        color: $dark-9;
      }
    }
  }

  .list-box {
    .list-item {
      background: #fff;
      border-bottom: 1rpx solid #dfdfdf;
      padding: 30rpx;

      .list-content {
        flex: 1;
        min-width: 0;
      }

      .name {
        font-size: 28rpx;

        font-weight: 500;
        color: rgba(102, 102, 102, 1);
        line-height: 28rpx;
        margin-bottom: 20rpx;
      }

      .time {
        font-size: 24rpx;

        font-weight: 500;
        color: rgba(196, 196, 196, 1);
        line-height: 24px;

        .point-status {
          &.effective {
            color: #3f8f65;
          }

          &.pending {
            color: #b7791f;
          }

          &.cancelled {
            color: #999;
          }

          &.unknown {
            color: #999;
          }
        }
      }

      .add {
        font-size: 30rpx;
        flex-shrink: 0;
        white-space: nowrap;

        font-weight: 500;
        color: #e6b873;
      }

      .minus {
        font-size: 30rpx;
        flex-shrink: 0;
        white-space: nowrap;

        font-weight: 500;
        color: $dark-3;
      }
    }
  }
</style>
