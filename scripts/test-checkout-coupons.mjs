import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from '@vue/compiler-sfc';
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { buildMerchantRemarks, groupOrderItems, groupShippingOrigins } from '../sheep/helper/orderMerchant.mjs';
import * as points from '../sheep/helper/orderPoints.mjs';

const file = new URL('../pages/order/confirm.vue', import.meta.url);
const setup = parse(await readFile(file, 'utf8')).descriptor.scriptSetup.content;
const script = setup.replace(/^\s*import\s+[\s\S]*?\s+from\s+'[^']+';/gm, '');
const creates = [];
const settlements = [];
let response;
let createCode = 500;
const api = {
  settlementOrder: (payload) => {
    settlements.push(payload);
    if (!payload.deliveryType) return { code: 0, data: quote };
    return response;
  },
  createOrder: (data) => {
    creates.push(data);
    return { code: createCode };
  },
};
let loadPage;
const context = {
  ...points,
  groupOrderItems,
  buildMerchantRemarks,
  groupShippingOrigins,
  computed,
  nextTick,
  reactive,
  ref,
  watch,
  OrderApi: api,
  onLoad(callback) { loadPage = callback; },
  TradeConfigApi: { getTradeConfig: async () => ({ code: 0, data: { deliveryPickUpEnabled: true } }) },
  DeliveryTypeEnum: { EXPRESS: { type: 1 }, PICK_UP: { type: 2 } },
  sheep: { $helper: { toast() {} } },
};
const page = new Function(
  ...Object.keys(context),
  `${script}
  return { state, addressState, getOrderInfo, onSelectCoupon, onConfirm, submitOrder, pointView, usedCouponCount, merchantGroups, merchantRemarks };`,
)(...Object.values(context));

// 同一商家同一发货地合包，跨商家续号，重新计价后从 1 开始。
page.state.orderInfo.items = [
  { merchantId: 1, shippingOriginId: 10, senderCity: '乐山' },
  { merchantId: 2, shippingOriginId: 20, senderCity: '成都' },
  { merchantId: 1, shippingOriginId: 10, senderCity: '乐山' },
  { merchantId: 1, shippingOriginId: 11, senderCity: '眉山' },
  { merchantId: 3, shippingOriginId: 30, senderCity: '杭州' },
];
const parcelNumbers = () => page.merchantGroups.value.map(({ parcels }) =>
  parcels.map((parcel) => parcel.parcelIndex),
);
assert.deepEqual(parcelNumbers(), [[1, 2], [3], [4]]);
page.state.orderInfo.items = page.state.orderInfo.items.filter((item) => item.shippingOriginId !== 11);
assert.deepEqual(parcelNumbers(), [[1], [2], [3]]);

const quote = {
  type: 0,
  coupons: [
    { id: 1, match: true },
    { id: 2, match: false },
    { id: 3, match: false },
    { id: 4, match: true },
  ],
  effectiveCouponIds: [1],
  couponExclusionReasons: { 2: '差 5 元', 3: '商品不匹配', 4: '不能叠加' },
  price: { payPrice: 900, couponPrice: 100 },
  items: [
    { skuId: 101, count: 1, merchantId: 1, shippingOriginId: 10 },
    { skuId: 102, count: 1, merchantId: 2, shippingOriginId: 11 },
    { skuId: 103, count: 1, merchantId: 1, shippingOriginId: 12 },
  ],
};
page.state.orderPayload.items = quote.items;
response = { code: 0, data: quote };
await page.getOrderInfo();
assert.equal(page.usedCouponCount.value, 1);
assert.deepEqual(
  page.state.couponInfo.filter((c) => c.match).map((c) => c.id),
  [1, 4],
  'a coupon rejected by this combination remains selectable on its own',
);
assert.deepEqual(
  page.state.couponInfo.slice(1).map((c) => c.mismatchReason),
  Object.values(quote.couponExclusionReasons),
);
page.merchantRemarks[1] = '  分开包装  ';
page.merchantRemarks[2] = '请轻放';
await page.submitOrder();
assert.deepEqual(creates[0].merchantRemarks, { 1: '分开包装', 2: '请轻放' });
assert.equal('remark' in creates[0], false);
assert.deepEqual(creates[0].couponIds, [1]);
assert.equal(creates[0].couponId, 1);
assert.equal(creates[0].expectedPayPrice, 900);

let resolve;
response = new Promise((done) => {
  resolve = done;
});
const pending = page.onSelectCoupon([2]);
page.onConfirm();
assert.equal(creates.length, 1, 'must wait for the confirmed quote');
resolve({ code: 500 });
await pending;
await page.submitOrder();
assert.deepEqual(creates[1].couponIds, [1], 'failed selection preserves the last quote');
assert.equal(creates[1].expectedPayPrice, 900);

response = {
  code: 0,
  data: { ...quote, effectiveCouponIds: [], price: { payPrice: 1000, couponPrice: 0 } },
};
await page.onSelectCoupon([]);
assert.equal(page.usedCouponCount.value, 0);
await page.submitOrder();
assert.deepEqual(creates[2].merchantRemarks, { 1: '分开包装', 2: '请轻放' });
assert.equal('merchantRemarks' in settlements.at(-1), false);
assert.deepEqual(creates[2].couponIds, []);
assert.equal(creates[2].couponId, undefined);
assert.equal(creates[2].expectedPayPrice, 1000);

// 用户保留使用积分的偏好。互斥券报价使用 0 分，严格建单也必须使用 0 分。
page.state.pointStatus = true;
response = { code: 0, data: { ...quote, allowPointStack: false, usePoint: 0, maxUsePoint: 100 } };
await page.onSelectCoupon([1]);
await page.submitOrder();
assert.equal(creates.at(-1).pointStatus, false, 'strict create must use quoted point selection');
assert.equal(page.pointView.value.disabled, true);
response = {
  code: 0,
  data: {
    ...quote,
    effectiveCouponIds: [],
    allowPointStack: true,
    usePoint: 100,
    maxUsePoint: 100,
  },
};
await page.onSelectCoupon([]);
assert.equal(
  settlements.at(-1).pointStatus,
  true,
  'removing the coupon restores the point preference',
);
await page.submitOrder();
assert.equal(creates.at(-1).pointStatus, true);

// 成功报价后改地址、改配送方式或改自提门店，任一试算失败都不能沿用旧价。
async function changeDelivery(change) {
  page.addressState.value = { ...page.addressState.value, ...change };
  await nextTick();
  await new Promise((resolve) => setImmediate(resolve));
}
response = { code: 0, data: quote };
await changeDelivery({ deliveryType: 1, addressInfo: { id: 51 } });
const beforeChange = creates.length;
response = { code: 500 };
await changeDelivery({ addressInfo: { id: 52 } });
await page.onConfirm();
assert.equal(creates.length, beforeChange, 'failed address quote cannot create an order');
response = { code: 0, data: { ...quote, price: { couponPrice: 100, payPrice: 1100 } } };
await page.getOrderInfo();
await page.submitOrder();
assert.equal(creates.at(-1).addressId, 52);
assert.equal(creates.at(-1).expectedPayPrice, 1100);
response = { code: 500 };
await changeDelivery({
  deliveryType: 2,
  pickUpInfo: { id: 41 },
  receiverName: '测试',
  receiverMobile: '13800000000',
});
await page.onConfirm();
assert.equal(creates.length, beforeChange + 1, 'failed delivery type quote cannot create an order');
response = { code: 0, data: quote };
await page.getOrderInfo();
response = { code: 500 };
const requestsBeforeStoreChange = settlements.length;
await changeDelivery({ pickUpInfo: { id: 42 } });
assert.equal(settlements.length, requestsBeforeStoreChange + 1, 'changing pickup store re-quotes');
await page.onConfirm();
assert.equal(creates.length, beforeChange + 1, 'failed store quote cannot create an order');
response = { code: 0, data: quote };
await page.getOrderInfo();
await page.submitOrder();
assert.equal(creates.at(-1).pickUpStoreId, 42);
assert.equal(creates.at(-1).expectedPayPrice, 900);

// A late default-delivery failure must not override a newer successful choice.
response = new Promise((done) => { resolve = done; });
const initialization = loadPage({ data: JSON.stringify({ items: quote.items }) });
await nextTick();
await new Promise((done) => setImmediate(done));
response = { code: 0, data: quote };
await changeDelivery({ addressInfo: { id: 88 } });
const requestsAfterAddressChange = settlements.length;
resolve({ code: 1011003007 });
await initialization;
assert.equal(page.state.deliveryUnsupported, false);
assert.equal(page.addressState.value.deliveryType, 1, 'keep the successful express delivery quote');
assert.equal(settlements.length, requestsAfterAddressChange);

// 快递计价失败时，即使后台开启了自提，也应保留收货地址供用户重试。
response = { code: 500 };
await loadPage({ data: JSON.stringify({ items: quote.items, addressInfo: { id: 88 } }) });
assert.equal(page.addressState.value.deliveryType, 1);
assert.equal(settlements.length, requestsAfterAddressChange + 1);
assert.equal(settlements.at(-1).addressId, 88);
assert.equal(page.state.quoteValid, false);

// 仅配送区域错误禁用提交。修改已有地址后，即使 ID 相同，也必须重新计价。
page.state.orderInfo = { items: [], price: {} };
response = { code: '1011003007' };
await changeDelivery({ addressInfo: { id: 89, areaId: 810000 } });
assert.equal(page.state.deliveryUnsupported, true);
assert.equal(page.state.quoteValid, false);
assert.deepEqual(page.state.orderInfo.items, quote.items, 'show item preview for unavailable default address');
assert.equal(page.state.orderInfo.price.payPrice, undefined, 'preview is never a valid quote');
const blockedRequests = [settlements.length, creates.length];
await page.onConfirm();
await page.submitOrder();
assert.deepEqual([settlements.length, creates.length], blockedRequests);
response = { code: 0, data: quote };
await changeDelivery({ addressInfo: { id: 89, areaId: 110105 } });
assert.equal(page.state.deliveryUnsupported, false);
assert.equal(page.state.quoteValid, true);
createCode = 1011003007;
await page.submitOrder();
assert.equal(page.state.deliveryUnsupported, true, 'coverage may change after quotation');
assert.equal(page.state.quoteValid, false);
response = { code: 1011003001 };
await changeDelivery({ addressInfo: { id: 90 } });
assert.equal(page.state.deliveryUnsupported, false, 'purchase limits are not delivery errors');
response = { code: 0, data: quote };
await changeDelivery({ deliveryType: 2 });
assert.equal(page.state.deliveryUnsupported, false);
assert.equal(page.state.quoteValid, true);

const pickerFile = new URL('../pages/order/components/s-coupon-select.vue', import.meta.url);
const pickerScript = parse(
  await readFile(pickerFile, 'utf8'),
).descriptor.scriptSetup.content.replace(/^\s*import\s+[\s\S]*?\s+from\s+'[^']+';/gm, '');
const props = reactive({ modelValue: quote.coupons, selectedIds: [1], show: true });
const notices = [];
const picker = new Function(
  'uni',
  'defineProps',
  'defineEmits',
  'computed',
  'reactive',
  'watch',
  `${pickerScript}
return { state, toggleCoupon };`,
)(
  { showToast({ title }) { notices.push(title); } },
  () => props,
  () => () => {},
  computed,
  reactive,
  watch,
);
picker.toggleCoupon(1);
props.show = false;
await nextTick();
props.show = true;
await nextTick();
assert.deepEqual(picker.state.couponIds, [1], 'discard unconfirmed selection when reopening');
props.modelValue = [1, 2, 3, 4, 5].map((id) => ({ id, match: true, canStack: id !== 5 }));
picker.toggleCoupon(2);
picker.toggleCoupon(3);
picker.toggleCoupon(4);
assert.deepEqual(picker.state.couponIds, [1, 2, 3]);
assert.match(notices.at(-1), /最多选择3张/);
picker.toggleCoupon(1);
picker.toggleCoupon(4);
assert.deepEqual(picker.state.couponIds, [2, 3, 4]);
picker.toggleCoupon(4);
picker.toggleCoupon(5);
assert.deepEqual(picker.state.couponIds, [2, 3]);
assert.match(notices.at(-1), /单独使用/);
picker.toggleCoupon(2);
picker.toggleCoupon(3);
picker.toggleCoupon(5);
picker.toggleCoupon(1);
assert.deepEqual(picker.state.couponIds, [5]);
console.log('checkout coupon eligibility, submit, re-quote and picker checks passed');
