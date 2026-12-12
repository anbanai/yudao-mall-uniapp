<template>
  <view class="delivery" :class="{ compact }">
    <view class="delivery-row address-row">
      <text class="label">配送地址</text>
      <view class="value">
        <view>{{ order.receiverAreaName }}</view>
        <view
          ><text v-if="!compact">· </text>{{ order.receiverDetailAddress }} {{ order.receiverName }}
          {{ order.receiverMobile }}</view
        >
      </view>
    </view>
    <view class="delivery-row method-row">
      <text class="label">配送方式</text>
      <text class="value">{{ order.deliveryType === 2 ? '门店自提' : '快递发货' }}</text>
    </view>
  </view>
</template>

<script setup>
  defineProps({ order: { type: Object, required: true }, compact: Boolean });
</script>

<style lang="scss" scoped>
  .delivery {
    background: #fff;
    padding: 0 32rpx;
    font-size: 32rpx;
    line-height: 46rpx;
    font-weight: 400;
  }
  .delivery-row {
    display: flex;
    justify-content: space-between;
    gap: 12rpx;
  }
  .address-row {
    padding: 20rpx 0;
  }
  .method-row {
    align-items: center;
    min-height: 90rpx;
  }
  .label {
    flex-shrink: 0;
    color: #999;
  }
  .value {
    text-align: right;
    color: #222;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .compact {
    padding: 0 26rpx;
    font-size: 28rpx;
    line-height: 42rpx;
  }
  .compact .address-row {
    padding: 32rpx 0;
    gap: 34rpx;
  }
  .compact .address-row .value {
    flex: 1;
    text-align: left;
  }
</style>
