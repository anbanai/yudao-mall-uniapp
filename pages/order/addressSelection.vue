<!-- 下单界面，收货地址 or 自提门店的选择组件 -->
<template>
  <view class="allAddress">
    <!-- 情况一：收货地址的选择 -->
    <view
      class="address"
      @tap="onSelectAddress"
      v-if="state.deliveryType === 1"
    >
      <text class="cicon-place-o address-icon" />
      <view class="addressCon" v-if="state.addressInfo.name">
        <view class="name"
          >{{ state.addressInfo.name }}
          <text class="phone">{{ state.addressInfo.mobile }}</text>
          <text class="default" v-if="state.addressInfo.defaultStatus">默认</text>
        </view>
        <view>{{ state.addressInfo.areaName }} {{ state.addressInfo.detailAddress }}</view>
        <view v-if="unsupported" class="delivery-note">快递 · 当前收货地址不支持配送，请修改收货地址</view>
      </view>
      <view class="addressCon" v-else>
        <view class="setaddress">设置收货地址</view>
      </view>
      <text class="cicon-forward" />
    </view>
    <!-- 情况二：门店的选择 -->
    <view
      class="address"
      v-if="state.deliveryType === 2"
      @tap="onSelectAddress"
    >
      <uni-icons type="shop" size="22" color="var(--ui-BG-Main)" />
      <view class="addressCon" v-if="state.pickUpInfo.name">
        <view class="name"
          >{{ state.pickUpInfo.name }}
          <text class="phone">{{ state.pickUpInfo.phone }}</text>
        </view>
        <view class="line1">
          {{ state.pickUpInfo.areaName }}{{ ', ' + state.pickUpInfo.detailAddress }}
        </view>
      </view>
      <view class="addressCon" v-else>
        <view class="setaddress">选择自提门店</view>
      </view>
      <text class="cicon-forward" />
    </view>
  </view>
</template>

<script setup>
  import { computed } from 'vue';
  import sheep from '@/sheep';
  import { isEmpty } from '@/sheep/helper/lodash';

  const props = defineProps({
    unsupported: Boolean,
    modelValue: {
      type: Object,
      default() {},
    },
  });
  const emits = defineEmits(['update:modelValue']);

  // computed 解决父子组件双向数据同步
  const state = computed({
    get() {
      return new Proxy(props.modelValue, {
        set(obj, name, val) {
          emits('update:modelValue', {
            ...obj,
            [name]: val,
          });
          return true;
        },
      });
    },
    set(val) {
      emits('update:modelValue', val);
    },
  });

  // 选择地址
  function onSelectAddress() {
    let emitName = 'SELECT_ADDRESS';
    let addressPage = '/pages/user/address/list?type=select';
    if (state.value.deliveryType === 2) {
      emitName = 'SELECT_PICK_UP_INFO';
      addressPage = '/pages/user/goods_details_store/index';
    }
    uni.$once(emitName, (e) => {
      changeConsignee(e.addressInfo);
    });
    sheep.$router.go(addressPage);
  }

  defineExpose({ onSelectAddress });

  // 更改收货人地址&计算订单信息
  async function changeConsignee(addressInfo = {}) {
    if (!isEmpty(addressInfo)) {
      if (state.value.deliveryType === 1) {
        state.value.addressInfo = addressInfo;
      }
      if (state.value.deliveryType === 2) {
        state.value.pickUpInfo = addressInfo;
      }
    }
  }

</script>

<style scoped lang="scss">
  .allAddress {
    background: var(--ui-BG);
    margin-bottom: 10px;
  }

  .address {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 18px 16px;
    font-size: 14px;
    color: var(--ui-TC-1);
    line-height: 22px;
  }

  .delivery-note {
    margin-top: 4px;
    color: #a24b0b;
    font-size: 13px;
  }

  .address-icon {
    font-size: 22px;
    color: var(--ui-BG-Main);
  }

  .addressCon {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .name, .setaddress {
    color: var(--ui-TC);
    font-size: 16px;
    font-weight: 600;
  }

  .name {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin-bottom: 6px;
  }

  .phone {
    font-size: 15px;
    font-weight: 400;
  }

  .default {
    color: var(--ui-BG-Main);
    background: var(--ui-BG-Main-tag);
    border-radius: 4px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 20px;
    font-weight: 400;
  }

  .cicon-forward {
    font-size: 14px;
    color: var(--ui-TC-3);
  }
</style>
