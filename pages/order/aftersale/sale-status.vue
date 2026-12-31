<template>
  <view class="banner">
    <view class="summary">
      <view class="message">
        <view class="title">{{ title }}</view>
        <view v-if="subtitle" class="subtitle">{{ subtitle }}</view>
      </view>
      <image class="parcel" src="./parcel.png" mode="aspectFit" />
    </view>
    <view class="steps">
      <template v-for="(label, index) in steps" :key="index">
        <view v-if="index" class="line" :class="{ reached: index <= active }" />
        <view class="step" :class="{ reached: index <= active }">
          <view class="number">{{ index < active || info.status === 50 ? '✓' : index + 1 }}</view>
          {{ label }}
        </view>
      </template>
    </view>
  </view>
</template>

<script setup>
  import { computed } from 'vue';
  import { formatAfterSaleStatusDescription } from '@/sheep/hooks/useGoods';

  const props = defineProps({ info: { type: Object, required: true }, pickupStatus: String });
  const closed = computed(() => [61, 62, 63].includes(props.info.status));
  const exchange = computed(() => props.info.way === 30);
  const active = computed(() => {
    if (!exchange.value) return props.info.status === 10 ? 0 : props.info.status >= 50 ? 2 : 1;
    return ({ 10: 0, 20: 1, 30: 2, 41: 3, 42: 4, 50: 4 })[props.info.status] ?? 1;
  });
  const steps = computed(() => exchange.value
    ? ['提交申请', '商家审核', '寄回旧件', '商家补发', closed.value ? '已关闭' : '确认收货']
    : ['提交申请', '处理中', closed.value ? '已关闭' : '完成']);
  const title = computed(() => {
    if (exchange.value) {
      if (props.info.status === 20) return props.pickupStatus || '等待您寄回旧件';
      if (props.info.status === 30) return '等待商家确认收到旧件';
      if (props.info.status === 41) return '商家准备寄出同规格替换商品';
      if (props.info.status === 42) return '请确认收到替换商品';
      if (props.info.status === 50) return '换货完成';
    }
    if (props.info.status === 20) return props.pickupStatus || '等待您退货';
    if (closed.value) {
      if (props.info.status === 61) return exchange.value ? '换货申请已取消' : '售后已关闭';
      if (props.info.status === 63 && exchange.value) return '商家拒收寄回商品';
      return '申请未通过';
    }
    return formatAfterSaleStatusDescription(props.info);
  });
  const subtitle = computed(() => {
    if (exchange.value && props.info.status === 20 && !props.pickupStatus) return '请使用顺丰标快上门取件寄回原商品';
    if (exchange.value && props.info.status === 42) return `替换品运单号：${props.info.exchangeLogisticsNo || '等待运单信息'}`;
    if (props.info.status === 20 && !props.pickupStatus) return '请选择上门取件或自行寄回';
    return closed.value ? props.info.auditReason || props.info.receiveReason : '';
  });
</script>

<style lang="scss" scoped>
  .banner {
    background: #fff1ec;
    padding: 16rpx 42rpx 38rpx;
    color: #191921;
  }
  .summary, .steps, .step {
    display: flex;
    align-items: center;
  }
  .summary { justify-content: space-between; min-height: 176rpx; }
  .message { flex: 1; min-width: 0; word-break: break-all; }
  .title { font-size: 42rpx; font-weight: 600; line-height: 1.35; }
  .subtitle { color: #865b50; font-size: 26rpx; margin-top: 14rpx; }
  .parcel { width: 206rpx; height: 150rpx; margin-left: 14rpx; }
  .steps { margin-top: 22rpx; }
  .line { height: 2rpx; flex: 1; margin: 0 18rpx; background: #e5dbd7; }
  .line.reached { background: #f18e92; }
  .step { font-size: 24rpx; color: #8d817e; }
  .number {
    width: 34rpx;
    line-height: 34rpx;
    text-align: center;
    font-weight: 600;
    margin-right: 10rpx;
    border-radius: 50%;
    background: #eadfdb;
  }
  .step.reached {
    color: #dd1334;
    .number { background: #dd1334; color: white; }
  }
</style>
