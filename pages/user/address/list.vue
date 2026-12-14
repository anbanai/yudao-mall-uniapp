<!-- 收件地址列表 -->
<template>
  <s-layout title="收货地址">
    <view v-if="state.list.length">
      <s-address-item
        v-for="item in state.list"
        :key="item.id"
        :item="item"
        @tap="onSelect(item)"
      />
    </view>

    <su-fixed bottom placeholder bg="bg-white">
      <view class="footer-box ss-flex">
        <!-- 微信小程序和微信H5 -->
        <button
          v-if="['WechatMiniProgram', 'WechatOfficialAccount'].includes(sheep.$platform.name)"
          @tap="importWechatAddress"
          class="ss-reset-button sync-wxaddress ss-flex ss-row-center ss-col-center"
        >
          <text class="cicon-weixin ss-p-r-10" style="color: #09bb07; font-size: 40rpx"></text>
          导入微信地址
        </button>
        <button
          class="add-btn ss-reset-button"
          @tap="sheep.$router.go('/pages/user/address/edit')"
        >
          新增收货地址
        </button>
      </view>
    </su-fixed>
    <s-empty
      v-if="state.list.length === 0 && !state.loading"
      text="暂无收货地址"
      icon="/static/data-empty.png"
    />
  </s-layout>
</template>

<script setup>
  import SAddressItem from '../components/s-address-item.vue';
  import { getCurrentInstance, reactive } from 'vue';
  import { onLoad, onShow } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import AddressApi from '@/sheep/api/member/address';

  const page = getCurrentInstance().proxy;
  let selectionChannel;
  const state = reactive({
    list: [], // 地址列表
    loading: true,
    openType: '', // 页面打开类型
  });

  // 选择收货地址
  const onSelect = (addressInfo) => {
    if (state.openType === 'selectByChannel') {
      selectionChannel.emit('SELECT_ADDRESS', { addressInfo });
    } else if (state.openType === 'select') {
      uni.$emit('SELECT_ADDRESS', { addressInfo });
    } else {
      return;
    }
    sheep.$router.back();
  };

  // 导入微信地址
  function importWechatAddress() {
    const success = (res) => {
      const address = {
        consignee: res.userName,
        mobile: res.telNumber,
        province_name: res.provinceName,
        city_name: res.cityName,
        district_name: res.countyName || res.countryName,
        address: res.detailInfo || [res.streetName, res.detailInfoNew].filter(Boolean).join(''),
      };
      sheep.$router.go(
        '/pages/user/address/edit',
        { from: 'wechat' },
        {
          success: ({ eventChannel }) => eventChannel.emit('wechatAddress', address),
        },
      );
    };
    const fail = (err) => {
      const message = err?.errMsg || '';
      if (/cancel/i.test(message)) return;
      console.warn('微信地址导入失败', message);
      sheep.$helper.toast('微信地址获取失败，请重试或手动新增');
    };
    // #ifdef MP-WEIXIN
    uni.chooseAddress({ success, fail });
    // #endif
    // #ifdef H5
    sheep.$platform.useProvider('wechat').jsWxSdk.openAddress({ success, error: fail });
    // #endif
  }

  onLoad((option) => {
    if (option.type) {
      state.openType = option.type;
    }
    if (state.openType === 'selectByChannel') {
      selectionChannel = page.getOpenerEventChannel();
    }
  });

  onShow(async () => {
    try {
      const res = await AddressApi.getAddressList();
      state.list = res?.code === 0 && Array.isArray(res.data) ? res.data : [];
    } catch {
      state.list = [];
    } finally {
      state.loading = false;
    }
  });
</script>

<style lang="scss" scoped>
  .footer-box {
    padding: 10px 16px;
    gap: 12px;
    border-top: 1px solid var(--ui-BG-2);
    background: var(--ui-BG);

    .add-btn, .sync-wxaddress {
      flex: 1;
      height: 44px;
      border-radius: 24px;
      font-size: 15px;
      font-weight: 500;
    }

    .add-btn {
      background: var(--ui-BG-Main);
      color: var(--ui-BG-Main-TC);
    }

    .sync-wxaddress {
      border: 1px solid var(--ui-BG-3);
    }
  }
</style>
