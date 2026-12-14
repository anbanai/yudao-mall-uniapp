<!-- 收货地址的新增/编辑 -->
<template>
  <s-layout :title="state.model.id ? '编辑地址' : '新增地址'">
    <uni-forms
      ref="addressFormRef"
      v-model="state.model"
      :rules="rules"
      validateTrigger="bind"
      labelWidth="160"
      labelAlign="left"
      border
      :labelStyle="{ fontWeight: 'bold' }"
    >
      <view class="bg-white form-box ss-p-x-30">
        <uni-forms-item name="name" label="收货人" class="form-item">
          <uni-easyinput
            v-model="state.model.name"
            placeholder="请填写收货人姓名"
            :inputBorder="false"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
          />
        </uni-forms-item>

        <uni-forms-item name="mobile" label="联系电话" class="form-item">
          <uni-easyinput
            v-model="state.model.mobile"
            type="text"
            placeholder="请输入手机号或固定电话"
            :inputBorder="false"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
          >
          </uni-easyinput>
        </uni-forms-item>
        <uni-forms-item name="areaName" label="省市区" @tap="openRegionPicker" class="form-item">
          <uni-easyinput
            v-model="state.model.areaName"
            disabled
            :inputBorder="false"
            :styles="{ disableColor: '#fff', color: '#333' }"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
            placeholder="请选择省市区"
          >
            <template v-slot:right>
              <uni-icons type="right" />
            </template>
          </uni-easyinput>
        </uni-forms-item>
        <uni-forms-item
          name="detailAddress"
          label="详细地址"
          :formItemStyle="{ alignItems: 'flex-start' }"
          :labelStyle="{ lineHeight: '5em' }"
          class="textarea-item"
        >
          <uni-easyinput
            :inputBorder="false"
            type="textarea"
            v-model="state.model.detailAddress"
            placeholderStyle="color:#BBBBBB;font-size:30rpx;font-weight:400;line-height:normal"
            placeholder="请输入详细地址"
            clearable
          />
        </uni-forms-item>
      </view>
      <view class="ss-m-y-20 bg-white ss-p-x-30 ss-flex ss-row-between ss-col-center default-box">
        <view class="default-box-title"> 设为默认地址 </view>
        <su-switch style="transform: scale(0.8)" v-model="state.model.defaultStatus" />
      </view>
    </uni-forms>
    <su-fixed bottom :opacity="false" bg="" placeholder :noFixed="false" :index="10">
      <view class="footer-box ss-flex-col ss-row-between ss-p-20">
        <view class="ss-m-b-20">
          <button class="ss-reset-button save-btn ui-Shadow-Main" @tap="onSave">保存</button>
        </view>
        <button v-if="state.model.id" class="ss-reset-button cancel-btn" @tap="onDelete">
          删除
        </button>
      </view>
    </su-fixed>

    <!-- 省市区弹窗 -->
    <su-region-picker
      :areas="state.areas"
      :show="state.showRegion"
      @cancel="state.showRegion = false"
      @confirm="onRegionConfirm"
    />
  </s-layout>
</template>

<script setup>
  import SuSwitch from '../components/su-switch.vue';
  import SuRegionPicker from '../components/su-region-picker.vue';
  import { getCurrentInstance, ref, reactive, unref } from 'vue';
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import { resolveImportedRegion } from '@/sheep/helper/regionSelection.mjs';
  import { phone } from '@/sheep/validate/form';
  import AreaApi from '@/sheep/api/system/area';
  import AddressApi from '@/sheep/api/member/address';

  const page = getCurrentInstance().proxy;
  let fromProduct = false;
  const addressFormRef = ref(null);
  const state = reactive({
    showRegion: false,
    areas: [],
    model: {
      name: '',
      mobile: '',
      detailAddress: '',
      defaultStatus: false,
      areaName: '',
    },
    rules: {},
  });

  const rules = {
    name: {
      rules: [
        {
          required: true,
          errorMessage: '请输入收货人姓名',
        },
      ],
    },
    mobile: phone,
    detailAddress: {
      rules: [
        {
          required: true,
          errorMessage: '请输入详细地址',
        },
      ],
    },
    areaName: {
      rules: [
        {
          required: true,
          errorMessage: '请选择您的位置',
        },
      ],
    },
  };

  // 确认选择地区
  const onRegionConfirm = (e) => {
    state.model.areaName = [e.province_name, e.city_name, e.district_name]
      .filter(Boolean)
      .join(' ');
    state.model.areaId = e.district_id || e.city_id || e.province_id;
    state.showRegion = false;
  };

  let pendingAreas;
  async function loadAreas() {
    if (state.areas.length) return state.areas;
    const cached = uni.getStorageSync('areaData');
    if (Array.isArray(cached) && cached.length) {
      state.areas = cached;
    } else {
      pendingAreas ??= AreaApi.getAreaTree()
        .then((res) => {
          if (res?.code === 0 && Array.isArray(res.data) && res.data.length) {
            state.areas = res.data;
            uni.setStorageSync('areaData', res.data);
          }
        })
        .catch(() => {})
        .finally(() => {
          pendingAreas = undefined;
        });
      await pendingAreas;
    }
    return state.areas;
  }

  async function openRegionPicker() {
    if ((await loadAreas()).length) {
      state.showRegion = true;
    } else {
      sheep.$helper.toast('地区加载失败，请点击省市区重试');
    }
  }

  // 保存收货地址
  const onSave = async () => {
    // 参数校验
    const validate = await unref(addressFormRef)
      .validate()
      .catch((error) => {
        console.log('error: ', error);
      });
    if (!validate) {
      return;
    }

    // 提交请求
    const formData = {
      ...state.model,
    };
    const { code, data } =
      state.model.id > 0
        ? await AddressApi.updateAddress(formData)
        : await AddressApi.createAddress(formData);
    if (code === 0) {
      if (fromProduct) page.getOpenerEventChannel().emit('addressChanged', formData.id || data);
      sheep.$router.back();
    }
  };

  // 删除收货地址
  const onDelete = () => {
    uni.showModal({
      title: '提示',
      content: '确认从地址簿删除此地址？已下单的订单会保留下单时的收货信息。',
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AddressApi.deleteAddress(state.model.id);
        if (code === 0) {
          if (fromProduct) page.getOpenerEventChannel().emit('addressChanged');
          sheep.$router.back();
        }
      },
    });
  };

  async function fillWechatAddress(data) {
    Object.assign(state.model, {
      detailAddress: data.address,
      mobile: data.mobile,
      name: data.consignee,
    });
    const areas = await loadAreas();
    const region = resolveImportedRegion(areas, data);
    if (region) {
      Object.assign(state.model, region);
    } else {
      sheep.$helper.toast(
        areas.length ? '请手动选择对应的省市区' : '地区加载失败，请点击省市区重试',
      );
    }
  }

  onLoad(async (options) => {
    fromProduct = options.from === 'product';
    // 情况一：基于 id 获得收件地址
    if (options.id) {
      let { code, data } = await AddressApi.getAddress(options.id);
      if (code !== 0) {
        return;
      }
      state.model = data;
      return;
    }
    if (options.from === 'wechat') {
      page.getOpenerEventChannel().once('wechatAddress', fillWechatAddress);
      return;
    }
    // 兼容旧版地址导入链接
    if (options.data) {
      let data;
      try {
        // H5 路由可能已解码参数，避免再次解码地址中的百分号。
        const value = options.data;
        data = JSON.parse(value.startsWith('{') ? value : decodeURIComponent(value));
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
      } catch {
        sheep.$helper.toast('地址导入失败，请重新选择');
        return;
      }
      await fillWechatAddress(data);
    }
  });
</script>

<style lang="scss" scoped>
  :deep() {
    .uni-forms-item__label .label-text {
      font-size: 28rpx !important;
      color: #333333 !important;
      line-height: normal !important;
    }

    .uni-easyinput__content-input {
      font-size: 28rpx !important;
      color: #333333 !important;
      line-height: normal !important;
      padding-left: 0 !important;
    }

    .uni-easyinput__content-textarea {
      font-size: 28rpx !important;
      color: #333333 !important;
      line-height: normal !important;
      margin-top: 8rpx !important;
    }

    .uni-icons {
      font-size: 40rpx !important;
    }

    .is-textarea-icon {
      margin-top: 22rpx;
    }

    .is-disabled {
      color: #333333;
    }
  }

  .default-box {
    width: 100%;
    box-sizing: border-box;
    height: 100rpx;

    .default-box-title {
      font-size: 28rpx;
      color: #333333;
      line-height: normal;
    }
  }

  .footer-box {
    .save-btn {
      width: 710rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
      color: $white;
    }

    .cancel-btn {
      width: 710rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background: var(--ui-BG);
    }
  }
</style>
