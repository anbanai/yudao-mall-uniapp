<!-- 售后日志的每一项展示 -->
<template>
  <view class="log-item ss-flex">
    <view class="log-icon ss-flex-col ss-col-center ss-m-r-20">
      <text class="cicon-title" :class="index === 0 ? 'activity-color' : ''" />
      <view v-if="data.length - 1 !== index" class="line" />
    </view>
    <view class="node" :class="{ latest: index === 0 }">
      <view class="text">{{ item.content }}</view>
      <view class="date">
        {{ sheep.$helper.timeFormat(item.createTime, 'yyyy-mm-dd hh:MM:ss') }}
      </view>
    </view>
  </view>
</template>
<script setup>
  import sheep from '@/sheep';

  const props = defineProps({
    item: {
      type: Object, // 当前日志
      default() {},
    },
    index: {
      type: Number, // item 在 data 的下标
      default: 0,
    },
    data: {
      type: Array, // 日志列表
      default() {},
    },
  });
</script>
<style lang="scss" scoped>
  .log-item {
    align-items: stretch;
  }
  .log-icon {
    height: inherit;
    .cicon-title {
      font-size: 30rpx;
      color: #dfdfdf;
    }
    .activity-color {
      color: #dc1736;
    }
    .line {
      width: 1px;
      flex: 1;
      background: #dfdfdf;
    }
  }
  .text {
    font-size: 28rpx;
    font-weight: 500;
    color: #333333;
  }
  .node { flex: 1; min-width: 0; word-break: break-all; }
  .latest .text { color: #dc1736; font-weight: 600; }
  .date {
    margin-top: 12rpx;
    font-size: 24rpx;
    font-family: OPPOSANS;
    font-weight: 400;
    color: #999999;
    margin-bottom: 40rpx;
  }

  :deep() {
    image {
      display: block;
    }
  }
</style>
