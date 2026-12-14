<template>
  <s-layout title="退货退款详情">
    <view class="apply-return">
      <view class="return-card">
        <view class="info-row"
          ><text>退货原因</text
          ><text class="info-value">{{ state.afterSale.applyReason || '—' }}</text></view
        >
        <view class="info-row"
          ><text>退货件数</text
          ><text class="info-value">{{ state.afterSale.count ?? '—' }} 件</text></view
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
          >预约时间：{{ formatShipmentTime(state.shipment.appointmentTime) }}</view
        >
        <view class="shipment-row"
          >费用承担：{{ feePayerText(state.shipment.feePayer)
          }}<text v-if="state.shipment.actualFee != null"
            >（￥{{ fen2yuan(state.shipment.actualFee) }}）</text
          ></view
        >
        <view v-if="state.shipment.waybillNo" class="trace-link" @tap="showTraces">
          {{ state.queryingTraces ? '查询中…' : '查看物流轨迹' }}
        </view>
        <button v-if="canCancelShipment" class="cancel-btn ss-reset-button" @tap="cancelShipment"
          >取消取件</button
        >
      </view>

      <view v-if="canArrangeReturn" class="return-card delivery-card">
        <view class="card-title">寄件方式</view>
        <view class="delivery-tabs">
          <view class="delivery-tab" :class="{ active: !state.showManual }" @tap="state.showManual = false">
            <text class="sicon-delivery" />
            上门取件
          </view>
          <view class="delivery-tab" :class="{ active: state.showManual }" @tap="state.showManual = true">
            <text class="cicon-box" />
            自行寄回
          </view>
        </view>
        <template v-if="!state.showManual">
          <view class="form-row" @tap="openAppointment">
            <text>上门时间</text>
            <view class="row-value appointment-value">
              {{ state.appointmentTime ? dayjs(state.appointmentDate).format('M月D日') + ' ' + slotLabel(state.appointmentTime) : '请选择上门时间' }}
              <text class="cicon-forward" />
            </view>
          </view>
          <view class="address-row" @tap="chooseAddress">
            <view class="address-label">寄件地址<view class="edit-link">选择 / 新增</view></view>
            <view v-if="state.pickupAddress" class="address-content">
              <view class="address-main">{{ state.pickupAddress.detailAddress || state.pickupAddress.addressText }}</view>
              <view class="address-contact">{{ state.pickupAddress.areaName }}</view>
              <view class="address-contact">{{ state.contactName }}　{{ state.contactMobile }}</view>
            </view>
            <view v-else class="address-content">请选择寄件地址</view>
            <text class="cicon-forward" />
          </view>
        </template>
        <view class="address-row" @tap="openReturnRecipient">
          <view class="address-label">
            {{ state.showManual ? '商家收货地址' : '商家地址' }}
            <view v-if="!state.showManual" class="edit-link"><uni-icons type="compose" size="14" color="#dc1736" /> 修改</view>
          </view>
          <view v-if="merchant" class="address-content">
            <view class="address-main">{{ merchant.detailAddress || merchant.address }}</view>
            <view class="address-contact">{{ merchant.provinceName }}{{ merchant.cityName }}{{ merchant.districtName }}</view>
            <view class="address-contact">{{ merchant.name }}　{{ merchant.phone }}</view>
          </view>
          <view v-else class="address-contact">{{ state.showManual ? '请联系客服确认收货地址' : '请填写商家地址' }}</view>
        </view>
        <template v-if="state.showManual">
          <view class="form-row">
            <text>物流公司</text>
            <picker :value="state.expressIndex" :range="state.expresses" range-key="name" @change="bindPickerChange">
              <view class="row-value">{{ state.expresses[state.expressIndex]?.name || '请选择' }}<text class="cicon-forward" /></view>
            </picker>
          </view>
          <view class="form-row">
            <text>物流单号</text>
            <input v-model="state.logisticsNo" maxlength="64" placeholder="请填写物流单号" />
          </view>
        </template>
        <view class="fee-row"><text>预估费用</text><text class="fee-value">到付</text></view>
      </view>
      <view v-if="canArrangeReturn" class="return-card">
        <view class="card-title">补充描述</view>
        <view class="description">
          <textarea v-if="!state.showAppointment && !state.showRecipient" v-model="state.returnDescription"
            maxlength="200" placeholder="请填写补充描述" :cursor-spacing="100" />
          <text>{{ state.returnDescription.length }}/200</text>
        </view>
        <view v-if="state.media.length" class="media">
          <view v-for="(file, index) in state.media" :key="index" class="attachment">
            <image :src="file.thumbnail" mode="aspectFill" />
            <text v-if="file.video" class="video-tag">视频</text>
            <view class="remove" @tap="state.media.splice(index, 1)">×</view>
          </view>
        </view>
        <view v-if="state.media.length < 4" class="upload" @tap="addMedia">
          <uni-icons type="plusempty" color="#dc1736" size="17" />
          上传图片或30秒内视频 <text>({{ state.media.length }}/4)</text>
        </view>
      </view>
      <view v-else-if="state.returnRecipient && state.shipmentLoaded" class="return-card">
        <view class="card-title">商家收件地址</view>
        <view class="address-main">{{ state.returnRecipient.address }}</view>
        <view class="address-contact">{{ state.returnRecipient.name }} {{ state.returnRecipient.phone }}</view>
      </view>
    </view>
    <su-fixed v-if="canArrangeReturn" bottom placeholder>
      <view class="footer-actions">
        <button class="contact-btn ss-reset-button" @tap="onContactKefu">联系客服</button>
        <button
          class="submit-btn ss-reset-button ui-BG-Main-Gradient"
          :loading="state.submitting"
          :disabled="state.submitting || state.uploading"
          @tap="state.showManual ? subRefund() : createShipment()"
          >提交</button
        >
      </view>
    </su-fixed>

    <su-popup :show="state.showAppointment" round="20" @close="closeAppointment">
      <view class="edit-sheet">
        <view class="sheet-title"
          >选择上门时间<text class="sheet-close" @tap="closeAppointment">×</text></view
        >
        <view class="sheet-subtitle">具体上门时间以快递员联系为准</view>
        <view class="form-row"
          ><text>预约日期</text
          ><picker
            mode="date"
            :value="state.appointmentDraftDate"
            :start="beijingDate(state.now)"
            @change="changeDate"
            ><view class="row-value"
              >{{ state.appointmentDraftDate }}<text class="cicon-forward" /></view></picker
        ></view>
        <view class="slot-grid">
          <button v-for="slot in slots" :key="slot" class="slot ss-reset-button"
            :class="{ selected: slot === state.appointmentDraftTime }"
            :disabled="!available(state.appointmentDraftDate, slot, state.now)"
            @tap="selectSlot(slot)">{{ slotLabel(slot) }}</button>
        </view>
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
        <view class="sheet-subtitle">默认使用原订单发货人信息</view>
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
        <button
          class="sheet-submit ss-reset-button ui-BG-Main-Gradient"
          @tap="saveReturnRecipient"
          >仅本次使用</button
        >
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
  import { onLoad, onUnload } from '@dcloudio/uni-app';
  import { computed, reactive } from 'vue';
  import dayjs from 'dayjs';
  import sheep from '@/sheep';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';
  import DeliveryApi from '@/sheep/api/trade/delivery';
  import AddressApi from '@/sheep/api/member/address';
  import FileApi from '@/sheep/api/infra/file';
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
    queryingTraces: false,
    waitingForReturn: false,
    weight: '1',
    contactName: '',
    contactMobile: '',
    appointmentDate: '',
    appointmentTime: '',
    now: Date.now(),
    submitting: false,
    showManual: false,
    logisticsNo: '',
    showAppointment: false,
    appointmentDraftDate: '',
    appointmentDraftTime: '',
    showRecipient: false,
    recipientDraft: {},
    pickupRecipient: null,
    returnDescription: '',
    media: [],
    uploading: false,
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

  const merchant = computed(() => state.showManual ? state.returnRecipient :
    state.pickupRecipient || state.afterSale.pickupRecipient || state.returnRecipient);
  const slots = Array.from({ length: 11 }, (_, i) => String(i + 9).padStart(2, '0') + ':00');
  const beijingDate = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
  const slotStart = (date, time) => Date.parse(date + 'T' + time + ':00+08:00');
  const slotLabel = (time) => time + '–' + (Number(time.slice(0, 2)) + 1) + ':00';
  const available = (date, time, now = Date.now()) => slots.includes(time) && slotStart(date, time) > now;
  let clock;
  onUnload(() => clearInterval(clock));

  function nextSlot(earliest) {
    const date = beijingDate(earliest);
    const time = slots.find((slot) => slotStart(date, slot) >= earliest);
    return time ? { date, time } : { date: beijingDate(earliest + 86400000), time: slots[0] };
  }

  function openAppointment() {
    state.now = Date.now();
    const next = nextSlot(state.now + 1);
    const valid = available(state.appointmentDate, state.appointmentTime);
    state.appointmentDraftDate = valid ? state.appointmentDate : next.date;
    state.appointmentDraftTime = valid ? state.appointmentTime : next.time;
    state.showAppointment = true;
    clearInterval(clock);
    clock = setInterval(() => { state.now = Date.now(); }, 1000);
  }

  function closeAppointment() {
    clearInterval(clock);
    state.showAppointment = false;
  }

  function changeDate(event) {
    const date = event.detail.value;
    state.appointmentDraftDate = date;
    if (!available(date, state.appointmentDraftTime)) {
      state.appointmentDraftTime = slots.find((slot) => available(date, slot)) || '';
    }
  }

  function selectSlot(slot) {
    state.now = Date.now();
    if (available(state.appointmentDraftDate, slot)) state.appointmentDraftTime = slot;
  }

  function confirmAppointment() {
    if (!available(state.appointmentDraftDate, state.appointmentDraftTime)) {
      sheep.$helper.toast('请选择晚于当前时间的取件时段');
      return;
    }
    state.appointmentDate = state.appointmentDraftDate;
    state.appointmentTime = state.appointmentDraftTime;
    closeAppointment();
  }

  function openReturnRecipient() {
    if (!canArrangeReturn.value || state.submitting || state.showManual) return;
    const recipient = merchant.value || {};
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

  function saveReturnRecipient() {
    if (!canArrangeReturn.value || state.showManual || state.submitting) return;
    const data = Object.fromEntries(Object.entries(state.recipientDraft).map(([key, value]) => [key, value.trim()]));
    if (!data.name || !data.provinceName || !data.cityName || !data.districtName || !data.detailAddress) {
      sheep.$helper.toast('请完整填写收件人、所在地区和详细地址');
      return;
    }
    if (!/^(1\d{10}|0\d{2,3}-?\d{7,8}(-\d{1,6})?)$/.test(data.phone)) {
      sheep.$helper.toast('请输入正确的手机号或固定电话');
      return;
    }
    state.pickupRecipient = data;
    state.showRecipient = false;
  }

  function returnDetails() {
    return {
      returnDescription: state.returnDescription.trim(),
      returnMediaUrls: state.media.map((file) => file.url),
    };
  }

  async function addMedia() {
    if (state.uploading || state.submitting || state.media.length >= 4) return;
    state.uploading = true;
    try {
      const { tempFiles } = await uni.chooseMedia({
        count: 4 - state.media.length, mediaType: ['image', 'video'], maxDuration: 30,
      });
      for (const file of tempFiles) {
        const video = file.fileType === 'video';
        if (video && file.duration > 30) {
          sheep.$helper.toast('请选择30秒以内的视频');
          continue;
        }
        const res = await FileApi.uploadFile(file.tempFilePath, 'after-sale');
        if (res?.code !== 0 || !res.data) {
          sheep.$helper.toast(res?.msg || '上传失败，请重试');
          break;
        }
        state.media.push({ url: res.data, thumbnail: video ? file.thumbTempFilePath : file.tempFilePath, video });
      }
    } catch (error) {
      if (!error?.errMsg?.includes('cancel')) sheep.$helper.toast('选择或上传凭证失败');
    } finally {
      state.uploading = false;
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
    if (state.submitting || state.uploading || !canArrangeReturn.value) return;
    const express = state.expresses[state.expressIndex];
    if (!express) {
      sheep.$helper.toast('请先选择物流公司');
      return;
    }
    const data = {
      id: state.id,
      logisticsId: express.id,
      logisticsNo: state.logisticsNo.trim(),
      ...returnDetails(),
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
    return { ...item, name, mobile, areaName, addressText };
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
        if (!state.appointmentTime) {
          const earliest = Math.max(Date.now() + 1, dayjs(state.preview.appointmentTime).valueOf() || 0);
          const next = nextSlot(earliest);
          state.appointmentDate = next.date;
          state.appointmentTime = next.time;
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
        const previous = state.shipment?.status;
        state.shipment = shipmentRes.data;
        if (['CANCELLED', 'CREATE_FAILED'].includes(state.shipment?.status)) {
          state.pickupRecipient = null;
          state.requestNo = '';
          uni.removeStorageSync(`return-shipment-request-${state.id}`);
          if (previous && !(await loadClaim())) throw new Error('退货地址读取失败');
        }
        state.shipmentLoaded = true;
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
    if (state.submitting || state.uploading) return;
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
    if (!available(state.appointmentDate, state.appointmentTime)) {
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
        appointmentTime: slotStart(state.appointmentDate, state.appointmentTime),
        returnRecipient: state.pickupRecipient || undefined,
        ...returnDetails(),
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
      await loadClaim().catch(() => false);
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

  function formatShipmentTime(value) {
    if (!value) return '';
    const time = dayjs(/^\d{13}$/.test(String(value)) ? Number(value) : value);
    return time.isValid() ? time.format('YYYY-MM-DD HH:mm') : '';
  }

  async function showTraces() {
    const waybill = state.shipment?.waybillNo;
    if (!waybill || state.queryingTraces) return;
    state.queryingTraces = true;
    try {
      const response = await AfterSaleApi.getReturnShipmentTraces(state.id);
      if (state.shipment?.waybillNo !== waybill) return;
      if (response?.code !== 0 || !Array.isArray(response.data)) {
        sheep.$helper.toast('物流轨迹查询失败，请稍后重试');
        return;
      }
      const traces = response.data;
      if (traces.length) await refreshShipment();
      if (state.shipment?.waybillNo !== waybill) return;
      const content = traces.map((item) => [
        formatShipmentTime(item.occurredTime || item.operateTime || item.time),
        item.description || item.content,
        item.location,
      ].filter(Boolean).join(' ')).join('\n');
      uni.showModal({
        title: '物流轨迹',
        content: content || '暂未同步到物流轨迹，请稍后再试，或凭运单号在顺丰官方渠道查询。',
        showCancel: false,
      });
    } catch {
      sheep.$helper.toast('物流轨迹查询失败，请稍后重试');
    } finally {
      state.queryingTraces = false;
    }
  }

  // 获得快递物流列表
  async function getExpressList() {
    const { code, data } = await DeliveryApi.getDeliveryExpressList();
    if (code !== 0) {
      return;
    }
    state.expresses = data;
  }

  async function loadClaim() {
    const { code, data } = await AfterSaleApi.getAfterSale(state.id);
    if (code !== 0 || !data) return false;
    state.afterSale = data;
    state.returnRecipient = data.returnRecipient;
    state.waitingForReturn = data.way === 20 && data.status === 20;
    return true;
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
    loadClaim();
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
    background: #f6f6f7;
    color: #202028;
    font-size: 28rpx;
    padding-bottom: 8rpx;
  }
  .return-card {
    background: #fff;
    padding: 24rpx 38rpx;
    margin-bottom: 16rpx;
  }
  .card-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 30rpx;
    font-weight: 600;
    margin-bottom: 12rpx;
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
  .shipment-status,
  .appointment-value,
  .edit-link,
  .trace-link {
    color: var(--ui-BG-Main);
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
    font-size: 28rpx;
    font-weight: 500;
  }
  .delivery-tab.active {
    border-color: var(--ui-BG-Main);
    color: var(--ui-BG-Main);
    background: var(--ui-BG-Main-tag);
  }
  .delivery-tab > text {
    font-size: 38rpx;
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
    text-align: right;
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
  .edit-link {
    margin-top: 12rpx;
    font-size: 24rpx;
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
  .fee-value {
    font-weight: 600;
    color: #202028;
  }
  .description {
    margin-top: 20rpx;
    padding: 24rpx;
    background: #f6f6f8;
    border-radius: 14rpx;
    min-height: 146rpx;
    position: relative;
    textarea { width: 100%; height: 114rpx; font-size: 28rpx; }
    text { position: absolute; bottom: 16rpx; right: 20rpx; color: #8e8e99; font-size: 22rpx; }
  }
  .upload, .media {
    display: flex;
    align-items: center;
    margin-top: 24rpx;
    gap: 16rpx;
  }
  .upload {
    border: 2rpx dashed #d9d9e0;
    border-radius: 12rpx;
    height: 88rpx;
    justify-content: center;
    font-size: 26rpx;
    text { color: #8e8e99; }
  }
  .attachment {
    position: relative;
    image { width: 150rpx; height: 150rpx; border-radius: 12rpx; }
    .remove, .video-tag {
      position: absolute;
      color: white;
      background: rgba(0, 0, 0, 0.6);
      text-align: center;
    }
    .remove { right: -6rpx; top: -6rpx; width: 44rpx; line-height: 44rpx; border-radius: 50%; }
    .video-tag { left: 0; bottom: 8rpx; padding: 4rpx 8rpx; font-size: 22rpx; }
  }
  .slot-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18rpx;
    margin: 32rpx 0;
  }
  .slot {
    margin: 0;
    border: 2rpx solid #dedee4;
    border-radius: 14rpx;
    font-size: 26rpx;
    line-height: 80rpx;
    color: #22222a;
    &.selected { color: #dc1736; background: #fff5f6; border-color: #dc1736; }
    &[disabled] { color: #aaaab3; background: #f5f5f6; border-color: transparent; }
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
