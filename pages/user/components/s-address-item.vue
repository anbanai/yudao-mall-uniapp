<!-- 地址卡片 -->
<template>
  <view
    class="address-item ss-flex ss-row-between ss-col-center"
    :class="[{ 'border-bottom': props.hasBorderBottom }]"
  >
    <view class="item-left" v-if="!isEmpty(props.item)">
      <view class="person-text">
        <text class="name">{{ props.item.name }}</text>
        <text>{{ props.item.mobile }}</text>
        <text v-if="props.item.defaultStatus" class="default-tag">默认</text>
      </view>
      <view class="area-text">{{ props.item.areaName }}</view>
      <view class="address-text">{{ props.item.detailAddress }}</view>
    </view>
    <view v-else>
      <view class="address-text ss-m-b-10">请选择收货地址</view>
    </view>
    <slot>
      <button class="ss-reset-button edit-btn" aria-label="编辑地址" @tap.stop="onEdit">
        <uni-icons type="compose" size="21" color="var(--ui-TC-1)" />
      </button>
    </slot>
  </view>
</template>

<script setup>
  /**
   * 基础组件 - 地址卡片
   *
   * @param {String}  icon = _icon-edit    - icon
   *
   * @event {Function()} click			 - 点击
   * @event {Function()} actionClick		 - 点击工具栏
   *
   * @slot 								 - 默认插槽
   */
  import sheep from '@/sheep';
  import { isEmpty } from '@/sheep/helper/lodash';
  const props = defineProps({
    item: {
      type: Object,
      default() {},
    },
    hasBorderBottom: {
      type: Boolean,
      defult: true,
    },
  });

  const onEdit = () => {
    sheep.$router.go('/pages/user/address/edit', {
      id: props.item.id,
    });
  };
</script>

<style lang="scss" scoped>
  .address-item {
    margin: 10px 12px;
    padding: 16px 8px 16px 16px;
    background: var(--ui-BG);
    border-radius: 8px;
    gap: 8px;
  }

  .item-left {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 14px;
    line-height: 22px;
  }

  .person-text {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 10px;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  .name {
    font-size: 16px;
    font-weight: 600;
  }

  .default-tag {
    color: var(--ui-BG-Main);
    background: var(--ui-BG-Main-tag);
    border-radius: 4px;
    padding: 0 6px;
    font-size: 12px;
    line-height: 20px;
  }

  .area-text {
    margin-top: 8px;
    font-size: 13px;
    color: var(--ui-TC-2);
  }

  .edit-btn {
    width: 44px;
    height: 44px;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      height: 22px;
      border-left: 1px solid var(--ui-BG-3);
    }
  }
</style>
