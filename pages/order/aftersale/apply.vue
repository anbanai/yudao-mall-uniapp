<!-- 售后申请 -->
<template>
  <s-layout title="申请售后">
    <!-- 售后商品 -->
    <view class="goods-box">
      <s-goods-item
        :img="state.item.picUrl"
        :title="state.item.spuName"
        :skuText="state.item.properties?.map((property) => property.valueName).join(' ')"
        :price="state.item.price"
        :num="state.item.count"
      />
    </view>

    <uni-forms ref="form" :modelValue="formData" :rules="rules" label-position="top">
      <!-- 售后类型 -->
      <view class="refund-item">
        <view class="item-title ss-m-b-20">售后类型</view>
        <view class="refund-options">
          <view
            v-for="(item, index) in state.wayList"
            :key="index"
            class="refund-option ss-flex ss-col-center"
            :class="{ selected: formData.way === item.value }"
            :data-way="item.value"
            @tap="onRefundTypeTap"
          >
            <radio
              :checked="formData.way === item.value"
              color="var(--ui-BG-Main)"
              style="transform: scale(0.8)"
            />
            <view class="item-value ss-m-l-8">{{ item.text }}</view>
          </view>
        </view>
      </view>
      <!-- 退款金额 -->
      <view class="refund-item ss-flex ss-col-center ss-row-between">
        <text class="item-title">{{ formData.way === '30' ? '换货金额' : '退款金额' }}</text>
        <view class="ss-flex refund-cause ss-col-center">
          <text class="refund-amount">{{ formData.way === '30' ? '不涉及退款' : `¥${fen2yuan(state.item.payPrice)}` }}</text>
        </view>
      </view>
      <view v-if="formData.way === '30'" class="exchange-note">
        换货按原订单 SKU 规格和购买数量办理，不支持改 SKU 或补差价。
      </view>
      <!-- 申请原因 -->
      <view class="refund-item ss-flex ss-col-center ss-row-between" @tap="openReasonModal">
        <text class="item-title">{{ reasonLabel }}</text>
        <view class="ss-flex refund-cause ss-col-center">
          <text class="ss-m-r-20" v-if="formData.applyReason">{{ formData.applyReason }}</text>
          <text class="ss-m-r-20 placeholder" v-else>请选择{{ reasonLabel }}~</text>
          <text class="cicon-forward"></text>
        </view>
      </view>

      <!-- 留言 -->
      <view class="refund-item">
        <view class="item-title ss-m-b-20">相关描述</view>
        <view class="describe-box">
          <uni-easyinput
            :inputBorder="false"
            class="describe-content"
            type="textarea"
            maxlength="120"
            autoHeight
            v-model="formData.applyDescription"
            placeholder="客官~请描述您遇到的问题，建议上传照片"
          />
          <view class="upload-img">
            <s-uploader
              v-model:url="formData.applyPicUrls"
              fileMediatype="image"
              limit="9"
              mode="grid"
              scene="product"
              fileExtname="jpg,jpeg,png,bmp,webp"
              :maxSize="20"
              :imageStyles="{ width: '100px', height: '100px', border: { radius: 6, color: '#d9dce0' } }"
              @busy="state.uploading = $event"
            >
              <view class="upload-entry">
                <view class="camera-icon" />
                <text>添加凭证照片</text>
              </view>
            </s-uploader>
          </view>
        </view>
      </view>
    </uni-forms>

    <!-- 底部按钮 -->
    <su-fixed bottom placeholder bg="bg-white">
      <view class="foot-wrap">
        <view class="foot_box ss-flex ss-col-center ss-row-between ss-p-x-30">
          <button class="ss-reset-button contcat-btn" @tap="onContactKefu">
            <uni-icons type="headphones" size="18" color="var(--ui-TC)" /> 联系客服
          </button>
          <button class="ss-reset-button sub-btn" :disabled="!state.canApply || state.uploading || state.submitting" @tap="submit">提交</button>
        </view>
      </view>
    </su-fixed>

    <!-- 申请原因弹窗 -->
    <su-popup :show="state.showModal" round="10" :showClose="true" @close="state.showModal = false">
      <view class="modal-box page_box">
        <view class="modal-head item-title head_box ss-flex ss-row-center ss-col-center">
          {{ reasonLabel }}
        </view>
        <view class="modal-content content_box">
          <view
            class="radio ss-flex ss-col-center"
            v-for="item in selectionState.reasonList"
            :key="item"
            :data-reason="item"
            @tap="onReasonSelect"
          >
            <view class="ss-flex-1 ss-p-20">{{ item }}</view>
            <radio
              :value="item"
              color="var(--ui-BG-Main)"
              :checked="item === selectionState.currentValue"
            />
          </view>
        </view>
        <view class="modal-foot foot_box ss-flex ss-row-center ss-col-center">
          <button class="ss-reset-button close-btn ui-BG-Main-Gradient" @tap="onReason">
            确定
          </button>
        </view>
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import { computed, reactive, ref } from 'vue';
  import OrderApi from '@/sheep/api/trade/order';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';
  import { canApplyAfterSale } from '@/sheep/helper/orderStatus.mjs';
  import { showKefuModal } from '@/sheep/hooks/useModal';
  import {
    createAfterSaleSelectionState,
    setAfterSaleConfig,
    toggleAfterSaleWay,
    selectAfterSaleReason,
  } from '@/sheep/helper/afterSaleSelection.mjs';

  const form = ref(null);
  const state = reactive({
    orderId: 0, // 订单编号
    uploading: false,
    submitting: false,
    canApply: false,
    itemId: 0, // 订单项编号
    order: {}, // 订单
    item: {}, // 订单项
    // 售后类型
    wayList: [
      {
        text: '仅退款',
        value: '10',
      },
      {
        text: '退货退款',
        value: '20',
      },
      {
        text: '换货',
        value: '30',
      },
    ],
    showModal: false, // 是否显示申请原因弹窗
  });
  const selectionState = reactive(createAfterSaleSelectionState());
  const formData = reactive({
    way: '',
    applyReason: '',
    applyDescription: '',
    applyPicUrls: [],
  });
  const rules = reactive({});
  const reasonLabel = computed(() =>
    formData.way === '30' ? '换货原因' : formData.way === '20' ? '退货原因' : '退款原因',
  );

  function onContactKefu() {
    void showKefuModal({}, sheep.$router);
  }

  function checkEligibility() {
    state.canApply = canApplyAfterSale(state.order, state.item);
    if (!state.canApply) {
      const expired = state.order.status === 30 && !(state.order.afterSaleExpireTime > Date.now());
      uni.showModal({
        title: '暂时无法申请售后',
        content: expired ? '该订单已超过售后申请期限，如有需要请联系客服。' : '该商品当前无法申请售后，请查看订单详情。',
        showCancel: false,
        success: () => sheep.$router.back(),
      });
    }
    return state.canApply;
  }

  // 提交表单
  async function submit() {
    if (state.uploading || state.submitting || !state.canApply || !checkEligibility()) return;
    if (!formData.way) {
      sheep.$helper.toast('请选择售后类型');
      return;
    }
    if (!formData.applyReason) {
      sheep.$helper.toast('请选择申请原因');
      return;
    }
    let data = {
      orderItemId: state.itemId,
      refundPrice: formData.way === '30' ? 0 : state.item.payPrice,
      ...formData,
    };
    state.submitting = true;
    try {
      const { code } = await AfterSaleApi.createAfterSale(data);
      if (code === 0) {
        await sheep.$store('user').refreshOrderCount();
        uni.showToast({
          title: '申请成功',
        });
        sheep.$router.redirect('/pages/order/aftersale/list');
      }
    } finally {
      state.submitting = false;
    }
  }

  // 选择售后类型；原生 radio 不支持取消已选项，因此这里显式处理切换和取消。
  function onRefundTypeTap(event) {
    const way = event.currentTarget?.dataset?.way;
    if (!way) {
      return;
    }
    toggleAfterSaleWay(selectionState, way);
    formData.way = selectionState.way;
    formData.applyReason = '';
  }

  function openReasonModal() {
    if (!formData.way) {
      sheep.$helper.toast('请先选择售后类型');
      return;
    }
    if (selectionState.reasonList.length === 0) {
      sheep.$helper.toast('暂无可选申请原因');
      return;
    }
    state.showModal = true;
  }

  // 选择申请原因
  function onReasonSelect(event) {
    const reason = event.currentTarget?.dataset?.reason;
    if (reason == null) {
      return;
    }
    selectAfterSaleReason(selectionState, reason);
  }

  // 确定
  function onReason() {
    formData.applyReason = selectionState.currentValue;
    state.showModal = false;
  }

  onLoad(async (options) => {
    // 解析参数
    if (!options.orderId || !options.itemId) {
      sheep.$helper.toast(`缺少订单信息，请检查`);
      return;
    }
    state.orderId = options.orderId;
    state.itemId = parseInt(options.itemId);

    // 读取订单信息
    const { code, data } = await OrderApi.getOrderDetail(state.orderId);
    if (code !== 0) {
      return;
    }
    state.order = data || {};
    state.item = data?.items?.find((item) => item.id === state.itemId) || {};
    if (!checkEligibility()) return;

    // 设置选项
    const fulfillmentStatus = state.item.subOrderId == null
      ? state.order.status
      : state.item.subOrderStatus;
    state.wayList = state.wayList.filter((way) =>
      way.value === '10'
        ? true
        : way.value === '20'
          ? [20, 30].includes(fulfillmentStatus)
          : fulfillmentStatus === 30,
    );

    // 读取配置
    try {
      setAfterSaleConfig(selectionState, await sheep.$store('tradeConfig').getTradeConfig());
    } catch {
      // 售后配置读取失败时保留空选项，客服入口仍可按统一策略回退在线客服。
      setAfterSaleConfig(selectionState, {});
    }
  });
</script>

<style lang="scss" scoped>
  .item-title {
    flex-shrink: 0;
    font-size: 15px;
    font-weight: 500;
    color: var(--ui-TC);
  }

  .refund-options {
    display: flex;
    gap: 12px;
  }

  .refund-option {
    flex: 1;
    padding: 10px 8px;
    font-size: 14px;
    border-radius: 6px;
    border: 1px solid var(--ui-BG-3);

    &.selected {
      color: var(--ui-BG-Main);
      border-color: var(--ui-BG-Main-opacity-4);
      background: var(--ui-BG-Main-tag);
    }
  }

  .refund-amount {
    color: var(--ui-BG-Main);
    font-size: 18px;
    font-weight: 600;
  }

  .exchange-note {
    padding: 0 16px 14px;
    background: #fff;
    color: var(--ui-TC-2);
    font-size: 12px;
  }

  .refund-cause {
    margin-left: 16px;
    font-size: 14px;
    text-align: right;
    overflow-wrap: anywhere;
  }

  .placeholder, .cicon-forward {
    color: var(--ui-TC-2);
  }

  // 售后项目
  .refund-item {
    background-color: #fff;
    border-bottom: 1rpx solid #f5f5f5;
    padding: 16px;

    &:last-child {
      border: none;
    }

    // 留言
    .describe-box {
      background: #f7f8f9;
      padding: 14px;
      box-sizing: border-box;
      border-radius: 8px;

      .describe-content {
        min-height: 90px;
        font-size: 14px;
        font-weight: 400;
        color: #333;
      }
    }

    // 联系方式
    .input-box {
      height: 84rpx;
      background: rgba(249, 250, 251, 1);
      border-radius: 20rpx;
    }
  }

  .goods-box {
    background: #fff;
    padding: 6px;
    margin: 10px 0;
  }

  .upload-entry {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: var(--ui-BG);
    color: var(--ui-TC-2);
    width: 100%;
    height: 100%;
    font-size: 12px;
    white-space: nowrap;
  }

  .camera-icon {
    position: relative;
    width: 22px;
    height: 16px;
    border: 2px solid currentColor;
    border-radius: 4px;

    &::before, &::after {
      content: '';
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      width: 8px;
      border: 2px solid currentColor;
    }
    &::before {
      top: -5px;
      height: 3px;
      border-bottom: 0;
      border-radius: 3px 3px 0 0;
      background: var(--ui-BG);
    }
    &::after {
      top: 2px;
      height: 8px;
      border-radius: 50%;
    }
  }

  .foot-wrap {
    padding: 10px 0;
    background: var(--ui-BG);
    border-top: 1px solid var(--ui-BG-2);
  }

  .foot_box {
    min-height: 44px;
    gap: 12px;
    background-color: #fff;

    .sub-btn, .contcat-btn {
      flex: 1;
      height: 44px;
      border-radius: 24px;
      font-size: 15px;
    }
    .sub-btn {
      background: var(--ui-BG-Main);
      color: var(--ui-BG-Main-TC);
      font-weight: 600;

      &[disabled] {
        opacity: 0.6;
      }
    }

    .contcat-btn {
      border: 1px solid var(--ui-BG-3);
      gap: 6px;
    }
  }

  .modal-box {
    width: 750rpx;
    // height: 680rpx;
    border-radius: 30rpx 30rpx 0 0;
    background: #fff;

    .modal-head {
      height: 100rpx;
      font-size: 30rpx;
    }

    .modal-content {
      font-size: 28rpx;
    }

    .modal-foot {
      .close-btn {
        width: 710rpx;
        line-height: 80rpx;
        border-radius: 40rpx;
        color: rgba(#fff, 0.9);
      }
    }
  }

  .success-box {
    width: 600rpx;
    padding: 90rpx 0 64rpx 0;

    .cicon-check-round {
      font-size: 96rpx;
      color: #04b750;
    }

    .success-title {
      font-weight: 500;
      color: #333333;
      font-size: 32rpx;
    }

    .success-btn {
      width: 492rpx;
      height: 70rpx;
      background: linear-gradient(90deg, var(--ui-BG-Main-gradient), var(--ui-BG-Main));
      border-radius: 35rpx;
    }
  }
</style>
