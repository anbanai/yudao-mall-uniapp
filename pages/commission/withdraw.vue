<!-- 分佣提现 -->
<template>
  <s-layout title="申请提现" class="withdraw-wrap" navbar="inner">
    <view class="page-bg"></view>
    <view
      class="wallet-num-box ss-flex ss-col-center ss-row-between"
      :style="[
        {
          marginTop: '-' + Number(statusBarHeight + 88) + 'rpx',
          paddingTop: Number(statusBarHeight + 108) + 'rpx',
        },
      ]"
    >
      <view class="">
        <view class="num-title">可提现金额（元）</view>
        <view class="wallet-num">
          {{ state.brokerageLoaded ? fen2yuan(state.brokerageInfo.brokeragePrice) : '--' }}
        </view>
      </view>
      <button
        class="ss-reset-button log-btn"
        @tap="sheep.$router.go('/pages/commission/wallet', { type: 2 })"
      >
        提现记录
      </button>
    </view>
    <!-- 提现输入卡片-->
    <view class="draw-card">
      <view class="bank-box ss-flex ss-col-center ss-row-between ss-m-b-30">
        <view class="name">提现至</view>
        <view class="bank-list ss-flex ss-col-center" @tap="onAccountSelect(true)">
          <view v-if="!state.accountInfo.type" class="empty-text">请选择提现方式</view>
          <view v-if="state.accountInfo.type === '1'" class="empty-text">钱包余额</view>
          <view v-if="state.accountInfo.type === '2'" class="empty-text">银行卡转账</view>
          <view v-if="state.accountInfo.type === '3'" class="empty-text">微信账户</view>
          <view v-if="state.accountInfo.type === '4'" class="empty-text">支付宝账户</view>
          <view v-if="state.accountInfo.type === '5'" class="empty-text">微信零钱</view>
          <text class="cicon-forward" />
        </view>
      </view>
      <!-- 提现金额 -->
      <view class="card-title">提现金额</view>
      <view class="input-box ss-flex ss-col-center border-bottom">
        <view class="unit">￥</view>
        <uni-easyinput
          :inputBorder="false"
          class="ss-flex-1 ss-p-l-10"
          v-model="state.accountInfo.price"
          type="digit"
          placeholder="请输入提现金额"
        />
        <view class="withdraw-all-btn" @tap="withdrawAll"> 全部提现 </view>
      </view>
      <view v-if="amountHint" class="amount-hint">{{ amountHint }}</view>
      <!-- 提现账号 -->
      <view class="card-title" v-show="['2', '6'].includes(state.accountInfo.type)">
        提现账号
      </view>
      <view
        class="input-box ss-flex ss-col-center border-bottom"
        v-show="['2', '6'].includes(state.accountInfo.type)"
      >
        <view class="unit" />
        <uni-easyinput
          :inputBorder="false"
          class="ss-flex-1 ss-p-l-10"
          v-model="state.accountInfo.userAccount"
          placeholder="请输入提现账号"
        />
      </view>
      <!-- 收款码 -->
      <view class="card-title" v-show="['3', '4'].includes(state.accountInfo.type)">收款码</view>
      <view
        class="input-box ss-flex ss-col-center"
        v-show="['3', '4'].includes(state.accountInfo.type)"
      >
        <view class="unit" />
        <view class="upload-img">
          <s-uploader
            v-model:url="state.accountInfo.qrCodeUrl"
            fileMediatype="image"
            limit="1"
            mode="grid"
            :imageStyles="{ width: '168rpx', height: '168rpx' }"
            @success="(payload) => (state.accountInfo.qrCodeUrl = payload.tempFilePaths[0])"
          />
        </view>
      </view>
      <!-- 持卡人姓名 -->
      <view class="card-title" v-show="['2', '5', '6'].includes(state.accountInfo.type)">
        收款真名
      </view>
      <view
        class="input-box ss-flex ss-col-center border-bottom"
        v-show="['2', '5', '6'].includes(state.accountInfo.type)"
      >
        <view class="unit" />
        <uni-easyinput
          :inputBorder="false"
          class="ss-flex-1 ss-p-l-10"
          v-model="state.accountInfo.userName"
          placeholder="请输入收款真名"
        />
      </view>
      <!-- 提现银行 -->
      <view class="card-title" v-show="state.accountInfo.type === '2'">提现银行</view>
      <view
        class="input-box ss-flex ss-col-center border-bottom"
        v-show="state.accountInfo.type === '2'"
      >
        <view class="unit" />
        <!--银行改为下拉选择-->
        <picker
          @change="bankChange"
          :value="state.bankListSelectedIndex"
          :range="state.bankList"
          range-key="label"
          style="width: 100%"
        >
          <uni-easyinput
            :inputBorder="false"
            :value="bankNameLabel"
            placeholder="请选择银行"
            suffixIcon="right"
            disabled
            :styles="{ disableColor: '#fff', borderColor: '#fff', color: '#333!important' }"
          />
        </picker>
      </view>
      <!-- 开户地址 -->
      <view class="card-title" v-show="state.accountInfo.type === '2'">开户地址</view>
      <view
        class="input-box ss-flex ss-col-center border-bottom"
        v-show="state.accountInfo.type === '2'"
      >
        <view class="unit" />
        <uni-easyinput
          :inputBorder="false"
          class="ss-flex-1 ss-p-l-10"
          v-model="state.accountInfo.bankAddress"
          placeholder="请输入开户地址"
        />
      </view>
      <button
        class="ss-reset-button save-btn ui-BG-Main-Gradient ui-Shadow-Main"
        :disabled="!rulesReady || state.withdrawTypes.length === 0"
        @tap="onConfirm"
      >
        确认提现
      </button>
    </view>

    <!-- 提现规则 -->
    <view class="draw-notice">
      <view class="title ss-m-b-30">提现规则</view>
      <view v-for="rule in withdrawalRules" :key="rule.label" class="draw-list">
        <view class="rule-label">{{ rule.label }}</view>
        <view class="rule-value">{{ rule.value }}</view>
      </view>
      <view v-if="state.rulesLoadFailed" class="rule-error">
        实时规则数据更新失败，请刷新页面后重试
      </view>
    </view>

    <!-- 选择提现账户 -->
    <account-type-select
      :show="state.accountSelect"
      @close="onAccountSelect(false)"
      round="10"
      v-model="state.accountInfo"
      :methods="state.withdrawTypes"
    />
  </s-layout>
</template>

<script setup>
  import { onBeforeMount, reactive, computed } from 'vue';
  import sheep from '@/sheep';
  import accountTypeSelect from './components/account-type-select.vue';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import TradeConfigApi from '@/sheep/api/trade/config';
  import BrokerageApi from '@/sheep/api/trade/brokerage';
  import WithdrawApi from './withdraw-api';
  import DictApi from '@/sheep/api/system/dict';
  import SLayout from '@/sheep/components/s-layout/s-layout.vue';
  import { getWeixinPayChannelCode, goBindWeixin } from '@/sheep/platform/pay';
  import {
    buildWithdrawalRules,
    getWithdrawalAmountError,
    getWithdrawalAmountHint,
    isWithdrawalConfigValid,
    yuanToFen,
  } from '@/sheep/helper/withdrawal.mjs';

  const headerBg = sheep.$url.css('/static/img/shop/user/withdraw_bg.png');
  const statusBarHeight = sheep.$platform.device.statusBarHeight * 2;

  const state = reactive({
    accountInfo: {
      // 提现表单
      type: undefined,
      userAccount: undefined,
      userName: undefined,
      qrCodeUrl: undefined,
      bankName: undefined,
      bankAddress: undefined,
    },

    accountSelect: false,

    brokerageInfo: {}, // 分销信息
    brokerageLoaded: false,

    frozenDays: undefined, // 冻结天数
    minPrice: undefined, // 最低提现金额
    withdrawTypes: undefined, // 提现方式
    rulesLoaded: false,
    rulesLoadFailed: false,
    bankList: [], // 银行字典数据
    bankListSelectedIndex: '', // 选中银行 bankList 的 index
  });

  const bankNameLabel = computed(() => {
    if (!state.accountInfo.bankName || !state.bankList || state.bankList.length === 0) {
      return '';
    }
    const item = state.bankList.find((it) => it.value === state.accountInfo.bankName);
    return item ? item.label : '';
  });

  const rulesReady = computed(() => state.rulesLoaded && state.brokerageLoaded);

  const withdrawalRules = computed(() =>
    buildWithdrawalRules({
      availablePrice: state.brokerageInfo.brokeragePrice,
      minPrice: state.minPrice,
      frozenDays: state.frozenDays,
      withdrawTypes: state.withdrawTypes,
    }),
  );

  const amountHint = computed(() =>
    getWithdrawalAmountHint(state.accountInfo.price, {
      rulesReady: rulesReady.value,
      minPrice: state.minPrice,
      availablePrice: state.brokerageInfo.brokeragePrice,
    }),
  );

  const withdrawAll = () => {
    if (!rulesReady.value) return;
    const price = state.brokerageInfo.brokeragePrice;
    if (!price || price <= 0) {
      sheep.$helper.toast('当前无可提现金额');
      return;
    }
    state.accountInfo.price = fen2yuan(price);
  };

  // 打开提现方式的弹窗
  const onAccountSelect = (e) => {
    if (e && !rulesReady.value) {
      sheep.$helper.toast(
        state.rulesLoadFailed ? '提现规则加载失败，请稍后再试' : '提现规则加载中，请稍后',
      );
      return;
    }
    state.accountSelect = e;
  };

  // 提交提现
  const onConfirm = async () => {
    const amountError = getWithdrawalAmountError(state.accountInfo.price, {
      rulesReady: rulesReady.value,
      minPrice: state.minPrice,
      availablePrice: state.brokerageInfo.brokeragePrice,
    });
    if (amountError) {
      const errorMessages = {
        'rules-unavailable': '提现规则加载失败，请稍后再试',
        invalid: '请输入正确的提现金额',
        'below-minimum': `最低提现金额为 ${fen2yuan(state.minPrice)} 元`,
        'above-available': '提现金额不能超过当前可提现金额',
      };
      sheep.$helper.toast(errorMessages[amountError]);
      return;
    }
    if (state.withdrawTypes.length === 0) {
      sheep.$helper.toast('暂无可用提现方式');
      return;
    }
    if (!state.accountInfo.type) {
      sheep.$helper.toast('请选择提现方式');
      return;
    }
    let openid;
    if (state.accountInfo.type === '5') {
      openid = await sheep.$platform.useProvider('wechat').getOpenid(true);
      // 如果获取不到 openid，微信无法发起支付，此时需要引导
      if (!openid) {
        goBindWeixin();
        return;
      }
    }

    // 提交请求
    const data = {
      ...state.accountInfo,
      price: yuanToFen(state.accountInfo.price),
    };
    if (state.accountInfo.type === '5') {
      data.userAccount = openid;
      data.transferChannelCode = getWeixinPayChannelCode();
    } else if (state.accountInfo.type === '6' || state.accountInfo.type === '2') {
      delete data.transferChannelCode;
    } else {
      delete data.userAccount;
      delete data.transferChannelCode;
    }
    let { code } = await WithdrawApi.createBrokerageWithdraw(data);
    if (code !== 0) {
      return;
    }
    // 提示
    uni.showModal({
      title: '操作成功',
      content: '您的提现申请已成功提交',
      cancelText: '继续提现',
      confirmText: '查看记录',
      success: (res) => {
        if (res.confirm) {
          sheep.$router.go('/pages/commission/wallet', { type: 2 });
          return;
        }
        getBrokerageUser();
        state.accountInfo = {};
      },
    });
  };

  // 获得分销配置
  async function getWithdrawRules() {
    let { code, data } = await TradeConfigApi.getTradeConfig();
    if (code !== 0 || !isWithdrawalConfigValid(data)) {
      state.rulesLoadFailed = true;
      return;
    }
    state.minPrice = data.brokerageWithdrawMinPrice;
    state.frozenDays = data.brokerageFrozenDays;
    state.withdrawTypes = data.brokerageWithdrawTypes;
    state.rulesLoaded = true;
  }

  // 获得分销信息
  async function getBrokerageUser() {
    const { data, code } = await BrokerageApi.getBrokerageUser();
    if (
      code !== 0 ||
      !data ||
      typeof data.brokeragePrice !== 'number' ||
      !Number.isFinite(data.brokeragePrice) ||
      data.brokeragePrice < 0
    ) {
      state.rulesLoadFailed = true;
      return;
    }
    state.brokerageInfo = data;
    state.brokerageLoaded = true;
  }

  // 获取提现银行配置字典
  async function getDictDataListByType() {
    let { code, data } = await DictApi.getDictDataListByType('brokerage_bank_name');
    if (code !== 0) {
      return;
    }
    if (data && data.length > 0) {
      state.bankList = data;
    }
  }

  // 银行选择
  function bankChange(e) {
    const value = e.detail.value;
    state.bankListSelectedIndex = value;
    const item = state.bankList[value];
    state.accountInfo.bankName = item ? item.value : undefined;
  }

  onBeforeMount(() => {
    getWithdrawRules();
    getBrokerageUser();
    getDictDataListByType(); //获取银行字典数据
  });
</script>

<style lang="scss" scoped>
  :deep() {
    .uni-input-input {
      font-family: OPPOSANS !important;
    }
  }

  .wallet-num-box {
    padding: 0 40rpx 80rpx;
    background: var(--ui-BG-Main) v-bind(headerBg) center/750rpx 100% no-repeat;
    border-radius: 0 0 5% 5%;

    .num-title {
      font-size: 26rpx;
      font-weight: 500;
      color: $white;
      margin-bottom: 20rpx;
    }

    .wallet-num {
      font-size: 60rpx;
      font-weight: 500;
      color: $white;
      font-family: OPPOSANS;
    }

    .log-btn {
      width: 170rpx;
      height: 60rpx;
      line-height: 60rpx;
      border: 1rpx solid $white;
      border-radius: 30rpx;
      padding: 0;
      font-size: 26rpx;
      font-weight: 500;
      color: $white;
    }
  }

  // 提现输入卡片
  .draw-card {
    background-color: $white;
    border-radius: 20rpx;
    width: 690rpx;
    min-height: 560rpx;
    margin: -60rpx 30rpx 30rpx 30rpx;
    padding: 30rpx;
    position: relative;
    z-index: 3;
    box-sizing: border-box;

    .card-title {
      font-size: 30rpx;
      font-weight: 500;
      margin-bottom: 30rpx;
    }

    .bank-box {
      .name {
        font-size: 28rpx;
        font-weight: 500;
      }

      .bank-list {
        .empty-text {
          font-size: 28rpx;
          font-weight: 400;
          color: $dark-9;
        }

        .cicon-forward {
          color: $dark-9;
        }
      }

      .input-box {
        width: 624rpx;
        height: 100rpx;
        margin-bottom: 40rpx;

        .unit {
          font-size: 48rpx;
          color: #333;
          font-weight: 500;
        }

        .uni-easyinput__placeholder-class {
          font-size: 30rpx;
          height: 36rpx;
        }

        :deep(.uni-easyinput__content-input) {
          font-size: 48rpx;
        }
      }

      .save-btn {
        width: 616rpx;
        height: 86rpx;
        line-height: 86rpx;
        border-radius: 40rpx;
        margin-top: 80rpx;
      }
    }

    .bind-box {
      .placeholder-text {
        font-size: 26rpx;
        color: $dark-9;
      }

      .add-btn {
        width: 100rpx;
        height: 50rpx;
        border-radius: 25rpx;
        line-height: 50rpx;
        font-size: 22rpx;
        color: var(--ui-BG-Main);
        background-color: var(--ui-BG-Main-light);
      }
    }

    .input-box {
      width: 624rpx;
      height: 100rpx;
      margin-bottom: 40rpx;

      .unit {
        font-size: 48rpx;
        color: #333;
        font-weight: 500;
      }

      .uni-easyinput__placeholder-class {
        font-size: 30rpx;
      }

      :deep(.uni-easyinput__content-input) {
        font-size: 48rpx;
      }
    }

    .save-btn {
      width: 616rpx;
      height: 86rpx;
      line-height: 86rpx;
      border-radius: 40rpx;
      margin-top: 80rpx;

      &[disabled] {
        background: #d8d8d8;
        color: #999999;
        opacity: 1;
      }
    }
  }

  .amount-hint {
    font-size: 24rpx;
    line-height: 36rpx;
    color: #e64340;
    margin-top: -30rpx;
    margin-bottom: 20rpx;
  }

  .withdraw-all-btn {
    flex: 0 0 auto;
    font-size: 24rpx;
    color: var(--ui-BG-Main);
    white-space: nowrap;
    padding: 8rpx 16rpx;
    margin-left: 10rpx;
  }

  // 提现规则
  .draw-notice {
    width: 684rpx;
    background: #ffffff;
    border: 2rpx solid #fffaee;
    border-radius: 20rpx;
    margin: 20rpx 32rpx 0 32rpx;
    padding: 30rpx;
    box-sizing: border-box;

    .title {
      font-weight: 500;
      color: #333333;
      font-size: 30rpx;
    }

    .draw-list {
      display: flex;
      align-items: flex-start;
      gap: 16rpx;
      min-height: 46rpx;
      font-size: 24rpx;
      color: #999999;
      line-height: 46rpx;

      .rule-label {
        flex: 0 0 156rpx;
        color: #666666;
        font-weight: 500;
      }

      .rule-value {
        flex: 1;
        color: #999999;
        word-break: break-all;
      }
    }

    .rule-error {
      margin-top: 12rpx;
      font-size: 24rpx;
      line-height: 36rpx;
      color: #e64340;
    }
  }
</style>
