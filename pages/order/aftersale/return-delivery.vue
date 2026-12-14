<template>
  <s-layout title="退货退款详情">
    <view class="apply-return">
      <view class="return-card">
        <view class="card-title">退货信息<text class="card-note">已带入原申请</text></view>
        <view class="info-row"
          ><text>退货原因</text
          ><text class="info-value">{{ state.afterSale.applyReason || '—' }}</text></view
        >
        <view class="info-row"
          ><text>退货件数</text
          ><text class="info-value">{{ state.afterSale.count ?? '—' }} 件</text></view
        >
        <view class="info-row"
          ><text>申请退款金额</text
          ><text class="refund-price">{{
            state.afterSale.refundPrice == null ? '—' : '￥' + fen2yuan(state.afterSale.refundPrice)
          }}</text></view
        >
        <view class="info-row"
          ><text>金额退回方式</text><text class="info-value">原路返回</text></view
        >
      </view>

      <view v-if="state.shipmentReadFailed" class="return-card error-card" @tap="refreshShipment"
        >取件状态读取失败，点击重新查询</view
      >
      <view v-if="state.shipment?.status" class="return-card">
        <view class="card-title"
          >上门取件<text class="shipment-status">{{
            statusText(state.shipment.status)
          }}</text></view
        >
        <view v-if="state.shipment.waybillNo" class="shipment-row"
          >运单号：{{ state.shipment.waybillNo }}</view
        >
        <view v-if="state.shipment.appointmentTime" class="shipment-row"
          >预约时间：{{ dayjs(state.shipment.appointmentTime).format('YYYY-MM-DD HH:mm') }}</view
        >
        <view class="shipment-row"
          >费用承担：{{ feePayerText(state.shipment.feePayer)
          }}<text v-if="state.shipment.actualFee != null"
            >（￥{{ fen2yuan(state.shipment.actualFee) }}）</text
          ></view
        >
        <view class="trace-link" @tap="showTraces">查看物流轨迹</view>
        <button v-if="canCancelShipment" class="cancel-btn ss-reset-button" @tap="cancelShipment"
          >取消取件</button
        >
      </view>

      <view v-if="canArrangeReturn" class="return-card delivery-card">
        <view class="card-title">寄件方式</view>
        <view class="delivery-tabs">
          <view
            class="delivery-tab"
            :class="{ active: !state.showManual }"
            @tap="state.showManual = false"
          >
            <uni-icons
              type="home"
              size="24"
              :color="!state.showManual ? 'var(--ui-BG-Main)' : '#666'"
            />
            <view
              ><view class="tab-title">上门取件</view
              ><view class="tab-subtitle">顺丰快递上门</view></view
            >
          </view>
          <view
            class="delivery-tab"
            :class="{ active: state.showManual }"
            @tap="state.showManual = true"
          >
            <uni-icons
              type="paperplane"
              size="24"
              :color="state.showManual ? 'var(--ui-BG-Main)' : '#666'"
            />
            <view
              ><view class="tab-title">自行寄回</view
              ><view class="tab-subtitle">填写物流单号</view></view
            >
          </view>
        </view>
        <template v-if="!state.showManual">
          <view class="form-row" @tap="openAppointment">
            <text>上门时间</text
            ><view class="row-value appointment-value"
              >{{
                state.appointmentDate && state.appointmentTime
                  ? dayjs(state.appointmentDate).format('M月D日') + ' ' + state.appointmentTime
                  : '请选择上门时间'
              }}<text class="cicon-forward"
            /></view>
          </view>
          <view class="address-row" @tap="chooseAddress">
            <view class="address-label">寄件地址</view>
            <view class="address-content"
              ><view class="address-main">{{
                state.pickupAddress?.addressText || '请选择寄件地址'
              }}</view
              ><view v-if="state.pickupAddress" class="address-contact"
                >{{ state.contactName }} {{ state.contactMobile }}</view
              ></view
            >
            <text class="cicon-forward" />
          </view>
          <view class="address-manage" @tap="chooseAddress"
            >选择其他地址 / 新增收货地址 <text class="cicon-forward"
          /></view>
          <view class="form-row"
            ><text>寄件联系人</text
            ><input v-model="state.contactName" maxlength="64" placeholder="请输入联系人"
          /></view>
          <view class="form-row"
            ><text>联系电话</text
            ><input
              v-model="state.contactMobile"
              type="number"
              maxlength="11"
              placeholder="请输入手机号"
          /></view>
        </template>
        <view class="address-row merchant-address" @tap="openReturnRecipient">
          <view class="merchant-heading"
            ><text>商家地址</text><text class="edit-link">修改 <text class="cicon-forward" /></text
          ></view>
          <view v-if="state.returnRecipient" class="address-content"
            ><view class="address-main">{{ state.returnRecipient.address }}</view
            ><view class="address-contact"
              >{{ state.returnRecipient.name }} {{ state.returnRecipient.phone }}</view
            ></view
          >
          <view v-else class="address-contact">请填写商家确认的退货收件地址</view>
        </view>
        <template v-if="!state.showManual">
          <view class="form-row"
            ><text>包裹重量</text
            ><view class="weight-input"
              ><input v-model="state.weight" type="digit" placeholder="重量" /><text>kg</text></view
            ></view
          >
          <view class="fee-row"
            ><text>预估运费</text
            ><view
              ><text v-if="state.preview?.feePayer" class="fee-tag">{{
                feePayerText(state.preview.feePayer)
              }}</text
              ><text class="fee-value">{{
                state.preview?.estimatedFee == null
                  ? '以实际计费为准'
                  : '￥' + fen2yuan(state.preview.estimatedFee)
              }}</text></view
            ></view
          >
          <view class="fee-note">以快递员实际称重计费为准</view>
        </template>
        <template v-else>
          <view class="form-row"
            ><text>物流公司</text
            ><picker
              :value="state.expressIndex"
              :range="state.expresses"
              range-key="name"
              @change="bindPickerChange"
              ><view class="row-value"
                >{{ state.expresses[state.expressIndex]?.name || '请选择物流公司'
                }}<text class="cicon-forward" /></view></picker
          ></view>
          <view class="form-row"
            ><text>物流单号</text
            ><input v-model="state.logisticsNo" maxlength="64" placeholder="请填写物流单号"
          /></view>
          <view class="manual-hint">请按商家地址寄回商品，并填写物流单号。</view>
        </template>
      </view>
      <view v-else-if="state.returnRecipient" class="return-card">
        <view class="card-title">商家收件地址</view
        ><view class="address-main">{{ state.returnRecipient.address }}</view
        ><view class="address-contact"
          >{{ state.returnRecipient.name }} {{ state.returnRecipient.phone }}</view
        >
      </view>
    </view>
    <su-fixed v-if="canArrangeReturn" bottom placeholder>
      <view class="footer-actions">
        <button class="contact-btn ss-reset-button" @tap="onContactKefu">联系客服</button>
        <button
          class="submit-btn ss-reset-button ui-BG-Main-Gradient"
          :loading="state.submitting"
          :disabled="state.submitting || state.savingRecipient"
          @tap="state.showManual ? subRefund() : createShipment()"
          >{{ state.showManual ? '提交物流单号' : '预约上门取件' }}</button
        >
      </view>
    </su-fixed>

    <su-popup :show="state.showAppointment" round="20" @close="state.showAppointment = false">
      <view class="edit-sheet">
        <view class="sheet-title"
          >选择上门时间<text class="sheet-close" @tap="state.showAppointment = false">×</text></view
        >
        <view class="sheet-subtitle">具体上门时间以快递员联系为准</view>
        <view class="form-row"
          ><text>预约日期</text
          ><picker
            mode="date"
            :value="state.appointmentDraftDate"
            :start="state.minDate"
            @change="state.appointmentDraftDate = $event.detail.value"
            ><view class="row-value"
              >{{ state.appointmentDraftDate }}<text class="cicon-forward" /></view></picker
        ></view>
        <view class="form-row"
          ><text>预约时间</text
          ><picker
            mode="time"
            :value="state.appointmentDraftTime"
            @change="state.appointmentDraftTime = $event.detail.value"
            ><view class="row-value"
              >{{ state.appointmentDraftTime || '请选择时间'
              }}<text class="cicon-forward" /></view></picker
        ></view>
        <button class="sheet-submit ss-reset-button ui-BG-Main-Gradient" @tap="confirmAppointment"
          >确定</button
        >
      </view>
    </su-popup>
    <su-popup :show="state.showRecipient" round="20" @close="state.showRecipient = false">
      <view class="edit-sheet">
        <view class="sheet-title"
          >编辑商家地址<text class="sheet-close" @tap="state.showRecipient = false">×</text></view
        >
        <view class="sheet-subtitle">请填写商家确认的退货收件信息</view>
        <view class="form-row"
          ><text>收件人</text
          ><input v-model="state.recipientDraft.name" maxlength="64" placeholder="请输入收件人"
        /></view>
        <view class="form-row"
          ><text>联系电话</text
          ><input
            v-model="state.recipientDraft.phone"
            maxlength="32"
            placeholder="手机号或固定电话"
        /></view>
        <view class="form-row"
          ><text>所在地区</text>
          <picker
            v-if="state.areas.length"
            mode="multiSelector"
            :range="recipientRegionRange"
            :value="state.regionIndexes"
            @columnchange="changeRecipientRegionColumn"
            @change="confirmRecipientRegion"
          >
            <view class="row-value"
              >{{
                [
                  state.recipientDraft.provinceName,
                  state.recipientDraft.cityName,
                  state.recipientDraft.districtName,
                ]
                  .filter(Boolean)
                  .join(' ') || '请选择所在地区'
              }}<text class="cicon-forward"
            /></view>
          </picker>
          <view v-else class="row-value" @tap="loadRecipientAreas"
            >点击加载地区<text class="cicon-forward"
          /></view>
        </view>
        <view class="form-row detail-address"
          ><text>详细地址</text
          ><textarea
            v-model="state.recipientDraft.detailAddress"
            maxlength="255"
            placeholder="请输入街道、门牌号等"
          />
        </view>
        <view class="scope-note"
          >仅本次退货使用。下次退货仍默认使用当前订单关联商家的默认退货地址。</view
        >
        <button
          class="sheet-submit ss-reset-button ui-BG-Main-Gradient"
          :loading="state.savingRecipient"
          :disabled="state.savingRecipient"
          @tap="saveReturnRecipient"
          >本次退货使用此地址</button
        >
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
  import { onLoad } from '@dcloudio/uni-app';
  import { computed, reactive } from 'vue';
  import dayjs from 'dayjs';
  import sheep from '@/sheep';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';
  import DeliveryApi from '@/sheep/api/trade/delivery';
  import AddressApi from '@/sheep/api/member/address';
  import AreaApi from '@/sheep/api/system/area';
  import { showKefuModal } from '@/sheep/hooks/useModal';

  const state = reactive({
    id: 0, // 售后编号
    afterSale: {},
    expressIndex: 0, // 选中的 expresses 下标
    expresses: [], // 可选的快递列表
    pickupAddress: null,
    preview: null,
    returnRecipient: null,
    shipment: null,
    shipmentLoaded: false,
    shipmentReadFailed: false,
    waitingForReturn: false,
    weight: '1',
    contactName: '',
    contactMobile: '',
    appointmentDate: '',
    appointmentTime: '',
    minDate: dayjs().format('YYYY-MM-DD'),
    submitting: false,
    showManual: false,
    logisticsNo: '',
    showAppointment: false,
    appointmentDraftDate: '',
    appointmentDraftTime: '',
    showRecipient: false,
    recipientDraft: {},
    savingRecipient: false,
    areas: [],
    regionIndexes: [0, 0, 0],
    requestNo: '',
  });

  let addressChosen = false;
  const canArrangeReturn = computed(() =>
    state.waitingForReturn && state.shipmentLoaded &&
    (!state.shipment || ['CREATE_FAILED', 'CANCELLED'].includes(state.shipment.status)),
  );
  const canCancelShipment = computed(() =>
    state.shipmentLoaded && ['CREATING', 'PICKUP_PENDING'].includes(state.shipment?.status),
  );
  const recipientRegionRange = computed(() => {
    const cities = state.areas[state.regionIndexes[0]]?.children || [];
    const districts = cities[state.regionIndexes[1]]?.children || [];
    return [state.areas, cities, districts].map((items) => items.map((item) => item.name));
  });

  function openAppointment() {
    state.appointmentDraftDate = state.appointmentDate || dayjs().format('YYYY-MM-DD');
    state.appointmentDraftTime = state.appointmentTime;
    state.showAppointment = true;
  }

  function confirmAppointment() {
    const appointment = dayjs(`${state.appointmentDraftDate}T${state.appointmentDraftTime}:00`);
    if (!state.appointmentDraftTime || !appointment.isValid() || appointment.valueOf() <= Date.now()) {
      sheep.$helper.toast('请选择晚于当前时间的取件时间');
      return;
    }
    state.appointmentDate = state.appointmentDraftDate;
    state.appointmentTime = state.appointmentDraftTime;
    state.showAppointment = false;
  }

  function openReturnRecipient() {
    if (!canArrangeReturn.value || state.submitting || state.savingRecipient) return;
    const recipient = state.returnRecipient || {};
    state.recipientDraft = {
      name: recipient.name || '', phone: recipient.phone || '',
      provinceName: recipient.provinceName || '', cityName: recipient.cityName || '',
      districtName: recipient.districtName || '', detailAddress: recipient.detailAddress || '',
    };
    state.showRecipient = true;
    loadRecipientAreas();
  }

  async function loadRecipientAreas() {
    try {
      if (!state.areas.length) {
        const cached = uni.getStorageSync('areaData');
        if (Array.isArray(cached) && cached.length) state.areas = cached;
        else {
          const { code, data } = await AreaApi.getAreaTree();
          if (code === 0 && Array.isArray(data) && data.length) {
            state.areas = data;
            uni.setStorageSync('areaData', data);
          }
        }
      }
      const province = Math.max(0, state.areas.findIndex((item) => item.name === state.recipientDraft.provinceName));
      const cities = state.areas[province]?.children || [];
      const city = Math.max(0, cities.findIndex((item) => item.name === state.recipientDraft.cityName));
      const district = Math.max(0, (cities[city]?.children || []).findIndex((item) => item.name === state.recipientDraft.districtName));
      state.regionIndexes = [province, city, district];
    } catch {
      sheep.$helper.toast('地区加载失败，请点击所在地区重试');
    }
  }

  function changeRecipientRegionColumn(event) {
    const { column, value } = event.detail;
    state.regionIndexes[column] = value;
    for (let index = column + 1; index < 3; index++) state.regionIndexes[index] = 0;
  }

  function confirmRecipientRegion(event) {
    state.regionIndexes = event.detail.value;
    const [province, city, district] = state.regionIndexes;
    const provinceArea = state.areas[province];
    const cityArea = provinceArea?.children?.[city];
    Object.assign(state.recipientDraft, {
      provinceName: provinceArea?.name || '', cityName: cityArea?.name || '',
      districtName: cityArea?.children?.[district]?.name || '',
    });
  }

  async function saveReturnRecipient() {
    if (!canArrangeReturn.value || state.savingRecipient || state.submitting) return;
    const data = Object.fromEntries(Object.entries(state.recipientDraft).map(([key, value]) => [key, value.trim()]));
    if (!data.name || !data.provinceName || !data.cityName || !data.districtName || !data.detailAddress) {
      sheep.$helper.toast('请完整填写收件人、所在地区和详细地址');
      return;
    }
    if (!/^(1\d{10}|0\d{2,3}-?\d{7,8}(-\d{1,6})?)$/.test(data.phone)) {
      sheep.$helper.toast('请输入正确的手机号或固定电话');
      return;
    }
    state.savingRecipient = true;
    try {
      const { code, data: recipient } = await AfterSaleApi.updateReturnRecipient(state.id, data);
      if (code !== 0) return;
      state.returnRecipient = recipient;
      state.showRecipient = false;
      uni.showToast({ title: '本次退货地址已更新', icon: 'none' });
    } catch {
      sheep.$helper.toast('地址保存失败，请重试');
    } finally {
      state.savingRecipient = false;
    }
  }

  function onContactKefu() {
    void showKefuModal({}, sheep.$router);
  }

  function fen2yuan(value) {
    return ((Number(value) || 0) / 100).toFixed(2);
  }

  function statusText(status) {
    return (
      {
        CREATING: '创建中',
        UNKNOWN: '处理中',
        PICKUP_PENDING: '运单已生成，等待顺丰更新物流',
        PICKED_UP: '已揽收',
        IN_TRANSIT: '运输中',
        DELIVERED: '已签收',
        CREATE_FAILED: '创建失败',
        CANCEL_REQUESTED: '取消中',
        CANCELLED: '已取消',
        EXCEPTION: '异常',
      }[status] ||
      status ||
      '未知'
    );
  }

  function feePayerText(value) {
    return (
      {
        MERCHANT: '商家承担',
        BUYER_PAY_ON_DELIVERY: '用户到付',
        BUYER_DEDUCT_REFUND: '从退款扣除',
        USER_PAY: '用户到付',
        REFUND_DEDUCT: '从退款扣除',
      }[value] ||
      value ||
      '以实际结算为准'
    );
  }

  function bindPickerChange(e) {
    state.expressIndex = e.detail.value;
  }

  async function subRefund() {
    if (state.submitting || state.savingRecipient || !canArrangeReturn.value) return;
    const express = state.expresses[state.expressIndex];
    if (!express) {
      sheep.$helper.toast('请先选择物流公司');
      return;
    }
    const data = {
      id: state.id,
      logisticsId: express.id,
      logisticsNo: state.logisticsNo.trim(),
    };
    if (!data.logisticsNo) {
      sheep.$helper.toast('请填写物流单号');
      return;
    }
    state.submitting = true;
    try {
      const { code } = await AfterSaleApi.deliveryAfterSale(data);
      if (code !== 0) return;
      await sheep.$store('user').refreshOrderCount();
      uni.showToast({ title: '填写退货成功' });
      sheep.$router.go('/pages/order/aftersale/detail', { id: state.id });
    } finally {
      state.submitting = false;
    }
  }

  function normalizeAddress(item) {
    const name = item.name || item.consignee || item.receiverName || '';
    const mobile = item.mobile || item.receiverMobile || '';
    const areaName = item.areaName || [item.provinceName, item.cityName, item.districtName].filter(Boolean).join(' ');
    const addressText =
      item.addressText ||
      [areaName, item.detailAddress || item.address]
        .filter(Boolean)
        .join(' ');
    return { ...item, name, mobile, addressText };
  }

  async function loadPickup() {
    const addressRes = await AddressApi.getAddressList().catch(() => null);
    const addresses = addressRes?.code === 0 && Array.isArray(addressRes.data) ? addressRes.data : [];
    if (!addressChosen && addresses.length) {
      setPickupAddress(addresses.find((item) => item.defaultStatus) || addresses[0]);
    }
    try {
      const previewRes = await AfterSaleApi.previewReturnShipment(state.id);
      if (previewRes.code === 0) {
        state.preview = previewRes.data || {};
        const previewAddress = addresses.find((item) => String(item.id) === String(state.preview.addressId));
        if (!addressChosen && previewAddress && previewAddress.id !== state.pickupAddress?.id) {
          setPickupAddress(previewAddress);
        }
        state.weight = String(state.preview.defaultWeight || state.preview.packageWeight || 1);
        if (state.preview.appointmentTime) {
          const appointment = dayjs(state.preview.appointmentTime);
          state.appointmentDate = appointment.format('YYYY-MM-DD');
          state.appointmentTime = appointment.format('HH:mm');
        }
      }
    } catch {
      state.preview = null;
    }
  }

  async function refreshShipment() {
    state.shipmentLoaded = false;
    state.shipmentReadFailed = false;
    try {
      const shipmentRes = await AfterSaleApi.getReturnShipment(state.id);
      if (shipmentRes.code === 0) {
        state.shipment = shipmentRes.data;
        state.shipmentLoaded = true;
        if (['CANCELLED', 'CREATE_FAILED'].includes(state.shipment?.status)) {
          state.requestNo = '';
          uni.removeStorageSync(`return-shipment-request-${state.id}`);
        }
        return;
      }
    } catch {
      // The status may still be pending at the carrier.
    }
    state.shipmentReadFailed = true;
    sheep.$helper.toast('取件状态读取失败，请重试');
  }

  function setPickupAddress(item) {
    const address = normalizeAddress(item);
    state.pickupAddress = address;
    state.contactName = address.name;
    state.contactMobile = address.mobile;
  }

  function chooseAddress() {
    sheep.$router.go('/pages/user/address/list', { type: 'selectByChannel' }, {
      success: ({ eventChannel }) => eventChannel.once('SELECT_ADDRESS', onAddressSelected),
    });
  }

  async function createShipment() {
    if (state.submitting || state.savingRecipient) return;
    if (!state.pickupAddress?.id) {
      sheep.$helper.toast('请选择取件地址');
      return;
    }
    if (!(Number(state.weight) > 0)) {
      sheep.$helper.toast('请输入有效的包裹重量');
      return;
    }
    if (!state.contactName || !/^1\d{10}$/.test(state.contactMobile)) {
      sheep.$helper.toast('请填写正确的联系人和手机号');
      return;
    }
    if (!state.appointmentDate || !state.appointmentTime) {
      sheep.$helper.toast('请选择预约取件时间');
      return;
    }
    const appointment = dayjs(`${state.appointmentDate}T${state.appointmentTime}:00`);
    if (!appointment.isValid() || appointment.valueOf() <= Date.now()) {
      sheep.$helper.toast('请选择晚于当前时间的取件时间');
      return;
    }
    state.submitting = true;
    if (!state.requestNo) {
      state.requestNo = `mini-${state.id}-${Date.now()}`;
      uni.setStorageSync(`return-shipment-request-${state.id}`, state.requestNo);
    }
    const address = state.pickupAddress;
    try {
      const response = await AfterSaleApi.createReturnShipment(state.id, {
        requestNo: state.requestNo,
        addressId: address.id,
        contactName: state.contactName,
        contactMobile: state.contactMobile,
        provinceName: address.provinceName,
        cityName: address.cityName,
        districtName: address.districtName,
        detailAddress: address.detailAddress || address.address,
        packageWeight: Number(state.weight),
        appointmentTime: appointment.valueOf(),
      });
      const { code, data, msg } = response || {};
      if (code != null && code !== 0) {
        state.showManual = true;
        state.requestNo = '';
        uni.removeStorageSync(`return-shipment-request-${state.id}`);
        sheep.$helper.toast(msg || '预约失败，请稍后重试');
        return;
      }
      if (!data?.status) {
        sheep.$helper.toast('预约结果待确认，请查看取件状态');
        await refreshShipment();
        return;
      }
      state.shipment = data;
      if (state.shipment.status === 'CREATE_FAILED') {
        state.showManual = true;
        state.requestNo = '';
        uni.removeStorageSync(`return-shipment-request-${state.id}`);
        sheep.$helper.toast(state.shipment.errorMessage || '顺丰取件单创建失败，请稍后重试');
        return;
      }
      if (['CREATING', 'UNKNOWN'].includes(state.shipment.status)) {
        sheep.$helper.toast('正在确认取件结果，请稍后查看状态');
        return;
      }
      state.requestNo = '';
      uni.removeStorageSync(`return-shipment-request-${state.id}`);
      if (state.shipment.status === 'PICKUP_PENDING') {
        uni.showToast({ title: '预约成功' });
      } else {
        sheep.$helper.toast(statusText(state.shipment.status));
      }
    } catch {
      sheep.$helper.toast('预约结果待确认，请查看取件状态');
      await refreshShipment();
    } finally {
      state.submitting = false;
    }
  }

  async function cancelShipment() {
    const result = await uni.showModal({ title: '提示', content: '确定取消本次上门取件吗？' });
    if (!result.confirm) return;
    const { code } = await AfterSaleApi.cancelReturnShipment(state.id);
    if (code === 0) {
      await refreshShipment();
      if (!state.shipmentLoaded) return;
      if (state.shipment?.status === 'CANCELLED') {
        uni.showToast({ title: '已取消' });
      } else {
        sheep.$helper.toast('取件取消结果待确认');
      }
    }
  }

  async function showTraces() {
    const { code, data } = await AfterSaleApi.getReturnShipmentTraces(state.id);
    if (code !== 0) return;
    const traces = data || [];
    if (!traces.length) {
      sheep.$helper.toast('暂无物流轨迹');
      return;
    }
    uni.showModal({
      title: '物流轨迹',
      content: traces
        .map(
          (item) =>
            `${item.occurredTime || item.operateTime || item.time || ''} ${
              item.description || item.content || ''
            }`,
        )
        .join('\n'),
      showCancel: false,
    });
  }

  // 获得快递物流列表
  async function getExpressList() {
    const { code, data } = await DeliveryApi.getDeliveryExpressList();
    if (code !== 0) {
      return;
    }
    state.expresses = data;
  }

  onLoad((options) => {
    if (!options.id) {
      sheep.$helper.toast(`缺少订单信息，请检查`);
      return;
    }
    state.id = options.id;
    state.showManual = options.mode === 'manual';
    state.requestNo = uni.getStorageSync(`return-shipment-request-${state.id}`) || '';
    // 获得快递物流列表
    getExpressList();
    AfterSaleApi.getAfterSale(state.id).then(({ code, data }) => {
      if (code === 0 && data) {
        state.afterSale = data;
        state.returnRecipient = data.returnRecipient;
        state.waitingForReturn = data.way === 20 && data.status === 20;
      }
    });
    refreshShipment();
    loadPickup();
  });

  function onAddressSelected(event = {}) {
    if (!event.addressInfo?.id) return;
    addressChosen = true;
    setPickupAddress(event.addressInfo);
  }
</script>
<style lang="scss" scoped>
  .apply-return {
    padding: 24rpx;
  }
  .return-card {
    background: #fff;
    border-radius: 20rpx;
    padding: 24rpx 28rpx;
    margin-bottom: 24rpx;
  }
  .card-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 30rpx;
    font-weight: 600;
    margin-bottom: 12rpx;
  }
  .card-note {
    color: #999;
    font-size: 22rpx;
    font-weight: 400;
  }
  .info-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24rpx;
    min-height: 76rpx;
    color: #666;
    font-size: 28rpx;
  }
  .info-value {
    color: #333;
    text-align: right;
  }
  .refund-price,
  .shipment-status,
  .appointment-value,
  .edit-link,
  .trace-link {
    color: var(--ui-BG-Main);
  }
  .refund-price {
    font-size: 32rpx;
    font-weight: 600;
  }
  .shipment-status {
    font-size: 26rpx;
    font-weight: 400;
  }
  .shipment-row {
    color: #666;
    font-size: 26rpx;
    line-height: 44rpx;
  }
  .trace-link {
    font-size: 26rpx;
    margin-top: 12rpx;
  }
  .cancel-btn {
    margin: 20rpx 0 0;
    border: 1rpx solid #ddd;
    border-radius: 30rpx;
    padding: 0 28rpx;
    line-height: 56rpx;
    font-size: 26rpx;
    color: #666;
  }
  .error-card {
    color: var(--ui-BG-Main);
    font-size: 26rpx;
    text-align: center;
  }
  .delivery-tabs {
    display: flex;
    gap: 20rpx;
    padding: 12rpx 0;
  }
  .delivery-tab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16rpx;
    border: 1rpx solid #e5e5e5;
    border-radius: 16rpx;
    padding: 22rpx 8rpx;
  }
  .delivery-tab.active {
    border-color: var(--ui-BG-Main);
    color: var(--ui-BG-Main);
    background: var(--ui-BG-Main-tag);
  }
  .tab-title {
    font-size: 28rpx;
    font-weight: 500;
  }
  .tab-subtitle {
    font-size: 22rpx;
    color: #999;
    margin-top: 6rpx;
  }
  .active .tab-subtitle {
    color: var(--ui-BG-Main);
    opacity: 0.7;
  }
  .form-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24rpx;
    min-height: 96rpx;
    border-bottom: 1rpx solid #f0f0f0;
    color: #666;
    font-size: 28rpx;
  }
  .form-row > text {
    flex-shrink: 0;
  }
  .form-row > input {
    flex: 1;
    min-width: 0;
    text-align: right;
    color: #333;
    font-size: 28rpx;
  }
  .form-row picker {
    flex: 1;
    min-width: 0;
  }
  .row-value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10rpx;
    text-align: right;
    font-size: 26rpx;
  }
  .cicon-forward {
    color: #aaa;
    font-size: 26rpx;
    flex-shrink: 0;
  }
  .address-row {
    display: flex;
    align-items: center;
    gap: 20rpx;
    border-bottom: 1rpx solid #f0f0f0;
    padding: 24rpx 0;
  }
  .address-label {
    color: #666;
    font-size: 28rpx;
    flex-shrink: 0;
  }
  .address-content {
    flex: 1;
    min-width: 0;
  }
  .address-main {
    color: #333;
    font-size: 28rpx;
    line-height: 1.6;
    word-break: break-all;
  }
  .address-contact {
    color: #999;
    font-size: 24rpx;
    line-height: 1.6;
    margin-top: 8rpx;
  }
  .address-manage {
    padding: 18rpx 0;
    text-align: right;
    color: var(--ui-BG-Main);
    font-size: 24rpx;
  }
  .merchant-address {
    display: block;
  }
  .merchant-heading {
    display: flex;
    justify-content: space-between;
    color: #666;
    font-size: 28rpx;
    margin-bottom: 10rpx;
  }
  .edit-link {
    font-size: 24rpx;
  }
  .weight-input {
    display: flex;
    align-items: center;
    gap: 12rpx;
  }
  .weight-input input {
    width: 140rpx;
    text-align: right;
    font-size: 28rpx;
    color: #333;
  }
  .fee-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12rpx;
    padding-top: 28rpx;
    color: #666;
    font-size: 28rpx;
  }
  .fee-tag {
    font-size: 20rpx;
    background: #f6f6f6;
    border-radius: 6rpx;
    padding: 6rpx 10rpx;
    margin-right: 12rpx;
    color: #999;
  }
  .fee-value {
    color: #333;
    font-size: 28rpx;
  }
  .fee-note {
    color: #999;
    font-size: 22rpx;
    text-align: right;
    margin-top: 12rpx;
  }
  .manual-hint,
  .scope-note {
    background: #f7f7f8;
    border-radius: 12rpx;
    padding: 20rpx;
    color: #999;
    font-size: 24rpx;
    line-height: 1.7;
    margin-top: 24rpx;
  }
  .footer-actions {
    display: flex;
    gap: 24rpx;
    background: #fff;
    padding: 24rpx 30rpx;
  }
  .contact-btn {
    width: 220rpx;
    background: #f2f2f3;
    color: #666;
    font-size: 28rpx;
    border-radius: 44rpx;
    line-height: 88rpx;
  }
  .submit-btn {
    flex: 1;
    font-size: 30rpx;
    line-height: 88rpx;
    border-radius: 44rpx;
  }
  .edit-sheet {
    padding: 32rpx;
    background: #fff;
    border-radius: 20rpx 20rpx 0 0;
  }
  .edit-sheet .form-row > text {
    width: 128rpx;
  }
  .edit-sheet .form-row > input {
    text-align: left;
  }
  .sheet-title {
    position: relative;
    text-align: center;
    font-size: 34rpx;
    font-weight: 600;
    padding: 8rpx 44rpx;
  }
  .sheet-close {
    position: absolute;
    right: 0;
    top: 0;
    color: #999;
    font-size: 44rpx;
    font-weight: 400;
    padding: 0 8rpx;
  }
  .sheet-subtitle {
    text-align: center;
    color: #999;
    font-size: 24rpx;
    margin: 16rpx 0 20rpx;
  }
  .detail-address {
    align-items: flex-start;
    padding-top: 28rpx;
  }
  .detail-address textarea {
    flex: 1;
    min-width: 0;
    height: 140rpx;
    color: #333;
    font-size: 28rpx;
    line-height: 1.6;
  }
  .sheet-submit {
    width: 100%;
    border-radius: 44rpx;
    line-height: 88rpx;
    font-size: 30rpx;
    margin-top: 28rpx;
  }
</style>
