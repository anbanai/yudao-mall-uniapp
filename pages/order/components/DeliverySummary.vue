<template>
  <view class="delivery">
    <text class="cicon-place-o delivery-icon" />
    <view class="delivery-main">
      <view class="recipient">
        <text class="recipient-name">{{ order.receiverName }}</text>
        <text class="recipient-phone">{{ order.receiverMobile }}</text>
        <text class="method">{{ order.deliveryType === 2 ? '门店自提' : '快递发货' }}</text>
      </view>
      <view class="address">{{ order.receiverAreaName }} {{ order.receiverDetailAddress }}</view>
    </view>
  </view>
</template>

<script setup>
  defineProps({ order: { type: Object, required: true } });
</script>

<style lang="scss" scoped>
  .delivery {
    display: flex;
    gap: 10px;
    padding: 16px 18px;
    background: var(--ui-BG);
    color: var(--ui-TC);
  }
  .delivery-icon {
    font-size: 20px;
    color: var(--ui-BG-Main);
    line-height: 22px;
  }
  .delivery-main {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .recipient {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    line-height: 22px;
  }
  .recipient-name {
    font-size: 16px;
    font-weight: 600;
  }
  .recipient-phone {
    font-size: 15px;
    white-space: nowrap;
  }
  .method {
    margin-left: auto;
    font-size: 12px;
    color: var(--ui-TC-1);
    background: var(--ui-BG-1);
    padding: 0 7px;
    border-radius: 4px;
    white-space: nowrap;
  }
  .address {
    color: var(--ui-TC-1);
    font-size: 14px;
    line-height: 21px;
    margin-top: 5px;
  }
</style>
