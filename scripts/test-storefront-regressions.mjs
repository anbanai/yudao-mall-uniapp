import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parse } from '@vue/compiler-sfc';
import { computed, nextTick, reactive, ref } from 'vue';
import { createExpressTrackLoader, loadOrderInfo } from '../sheep/helper/orderLogistics.mjs';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const goods = await read('pages/goods/components/product-detail.vue');
const confirm = await read('pages/order/confirm.vue');
const checkout = await import('../sheep/helper/orderMerchant.mjs');

test('collection remains available on the normal commerce navigation', async () => {
  const tabbar = await read('pages/goods/components/detail/detail-tabbar.vue');
  assert.ok(tabbar.includes('v-if="collectIcon"'));
  assert.ok(tabbar.includes('requireFormalAuth'));
});

test('order grouping keeps distinct merchant ids with the same display name', () => {
  assert.equal(typeof checkout.groupOrderItems, 'function');
  const cart = [{ merchantId: 11, merchantName: '茶商', skuId: 2 },
    { merchantId: 22, merchantName: '茶商', skuId: 3 }, { merchantId: 11, merchantName: '茶商', skuId: 4 }];
  const groups = checkout.groupOrderItems(cart);
  assert.deepEqual(groups.map((group) => group.items.map((item) => item.skuId)), [[2, 4], [3]]);
  assert.ok(confirm.includes(':key="merchant.key"'));
});

test('both checkout requests include only the active delivery mode fields', () => {
  const addressState = { value: { addressInfo: { id: 6 }, pickUpInfo: { id: 8 },
    receiverName: '测试', receiverMobile: '13800000000', deliveryType: 1 } };
  const start = confirm.indexOf('function buildDeliveryPayload(');
  assert.notEqual(start, -1, 'delivery fields should be shared by settlement and creation');
  const fn = new Function('addressState', confirm.slice(start, confirm.indexOf('\n  }', start) + 4) + '\n return buildDeliveryPayload;')(addressState);
  assert.deepEqual(fn(), { deliveryType: 1, addressId: 6 });
  addressState.value.deliveryType = 2;
  assert.deepEqual(fn(), { deliveryType: 2, pickUpStoreId: 8, receiverName: '测试', receiverMobile: '13800000000' });
  assert.equal(confirm.split('...buildDeliveryPayload()').length - 1, 2);
});

test('checkout sends per-merchant order remarks and both order pages label remarks consistently', async () => {
  const list = await read('pages/order/list.vue');
  const detail = await read('pages/order/detail.vue');
  assert.ok(confirm.includes('订单备注'));
  assert.ok(list.includes('order.userRemark'));
  assert.ok(detail.includes('state.orderInfo.userRemark'));
  assert.ok(list.includes('订单备注：'));
  assert.ok(detail.includes('订单备注'));
});

test('checkout keeps a separate trimmed remark for each merchant', () => {
  const { buildMerchantRemarks } = checkout;
  assert.deepEqual(buildMerchantRemarks([
    { id: 11 }, { id: 22 }, { id: 33 }, { id: null },
  ], { 11: '  请轻放  ', 22: '  ', 33: '分装', 44: '已移除', null: '无编号' }), { 11: '请轻放', 33: '分装' });
});

test('an ordinary product exposes its activity directly below the main price', async () => {
  const pos = goods.indexOf('<detail-activity-tip');
  assert.ok(pos > goods.indexOf('class="price-range"') && pos < goods.indexOf('class="title-row"'));
  const tip = await read('pages/goods/components/detail/detail-activity-tip.vue');
  assert.ok(tip.includes('拼团价') && tip.includes('秒杀价'));
});

test('posting reviews stops on failure and returning to a product refreshes its preview', async () => {
  const posting = await read('pages/goods/comment/add.vue');
  const card = await read('pages/goods/components/detail/detail-comment-card.vue');
  assert.ok(posting.includes('if (result?.code !== 0) return'));
  assert.ok(card.includes('props.refreshKey'));
  assert.ok(goods.includes(':refresh-key="refreshKey"'));
});

test('portrait product labels fit the gallery and failed images offer a retry', async () => {
  assert.ok(goods.includes('imageMode="aspectFit"'));
  const gallery = await read('sheep/ui/su-swiper/su-swiper.vue');
  assert.ok(gallery.includes('重新加载') && gallery.includes('@error='));
});

test('orders show the result of the owning group and ordinary orders omit it', async () => {
  const { combinationStatusLabel } = await import('../sheep/helper/orderStatus.mjs');
  assert.deepEqual([0, 1, 2, undefined].map((status) => combinationStatusLabel({ type: 3, combinationStatus: status })),
    ['拼团中', '拼团成功', '拼团失败', '']);
  assert.equal(combinationStatusLabel({ type: 0, combinationStatus: 0 }), '');
});

test('order detail only exposes deletion when the server returns the delete action', async () => {
  const detail = await read('pages/order/detail.vue');
  assert.match(detail, /v-if="state\.orderInfo\.buttons\?\.includes\('delete'\)"/);
  assert.doesNotMatch(detail, /isCompletedOrder\s*\|\|\s*state\.orderInfo\.buttons\?\.includes\('delete'\)/);
});

test('tapping either the newcomer poster or its button triggers the same action once', async () => {
  const block = await read('sheep/components/s-coupon-block/s-coupon-block.vue');
  const card = block.slice(block.indexOf('v-for="item in newcomerCoupons"'), block.indexOf('</s-block>'));
  assert.ok(card.includes('class="newcomer-coupon" @tap="onNewcomerAction(item)"'));
  assert.ok(card.includes('@tap.stop="onNewcomerAction(item)"'));
});

test('seckill and group checkout verify current activity time, and starting a group clears its previous leader', async () => {
  for (const page of ['groupon', 'seckill']) {
    const activity = await read('pages/goods/' + page + '.vue');
    assert.ok(activity.includes('if (!canPurchaseNow()) return'));
  }
  const group = await read('pages/goods/groupon.vue');
  const create = group.slice(group.indexOf('function onCreateGroupon'), group.indexOf('function onJoinGroupon'));
  assert.ok(create.includes('state.combinationHeadId = null'));
});

test('order details keep fulfillment items and unassigned legacy items in their own groups', () => {
  const subOrders = [
    { id: 11, merchantName: '同名茶店', logisticsNo: 'A' },
    { id: 12, merchantName: '同名茶店', buyerRemark: '单独包装' },
  ];
  const items = [
    { id: 1, subOrderId: '12' },
    { id: 2, subOrderId: 11 },
    { id: 3, subOrderId: 90, merchantName: '其他茶店' },
    { id: 4 },
  ];
  const groups = checkout.orderFulfillmentGroups({ subOrders, items });
  assert.deepEqual(groups.map((group) => group.items.map((item) => item.id)), [[2], [1], [3], [4]]);
  assert.equal(groups[0].subOrder.logisticsNo, 'A');
  assert.equal(groups[1].subOrder.buyerRemark, '单独包装');
  assert.deepEqual(groups.slice(2).map((group) => group.name), ['其他茶店', '商家待核实']);
  assert.deepEqual(checkout.orderFulfillmentGroups({}), []);
});

test('order detail does not repeat merchant headings for multi-merchant orders', async () => {
  const detail = await read('pages/order/detail.vue');
  const template = parse(detail).descriptor.template.content;
  assert.doesNotMatch(template, /class="merchant-section"/);
  assert.equal((template.match(/v-for="[^"]* in merchantGroups"/g) || []).length, 1);
  assert.equal((template.match(/@tap="showFulfillment\(group\)"/g) || []).length, 1);
});

async function orderDetailPage(overrides = {}) {
  const source = await read('pages/order/detail.vue');
  const setup = parse(source).descriptor.scriptSetup.content.replace(/^\s*import[\s\S]*?;/gm, '');
  const hooks = {};
  const dependencies = {
    sheep: { $url: { css: (value) => value } },
    onLoad: (callback) => { hooks.load = callback; },
    onShow: (callback) => { hooks.show = callback; },
    computed, nextTick, reactive, ref,
    orderFulfillmentGroups: checkout.orderFulfillmentGroups,
    usePaymentClock: () => ref(Date.now()),
    handleOrderButtons: (order) => { order.buttons = ['confirm']; },
    OrderApi: { getOrderDetail: async () => ({ code: 0, data: { id: 1, items: [] } }) },
    DeliveryApi: {},
    PayOrderApi: {},
    ...overrides,
  };
  const page = new Function(...Object.keys(dependencies), setup +
    '\nreturn { state, getOrderDetail, systemStore, pickUpVerifyRef, merchantGroups, remarkEditor, openBuyerRemark, saveBuyerRemark };')(...Object.values(dependencies));
  return { ...page, hooks };
}

test('buyer remarks keep same-name merchants separate and share one editor across parcels', () => {
  const order = { subOrders: [
    { id: 10, merchantId: 11, merchantName: '茶店', buyerRemark: '轻放', buyerRemarkEditable: true },
    { id: 20, merchantId: 11, merchantName: '茶店', buyerRemark: '轻放', buyerRemarkEditable: true },
    { id: 30, merchantId: 22, merchantName: '茶店', buyerRemark: '冷藏', buyerRemarkEditable: false },
    { id: 40, merchantId: 33, merchantName: '茶庄', buyerRemarkEditable: true },
    { id: 50, merchantId: 44, merchantName: '茶馆', merchantRemark: '后台备注' },
  ] };
  const rows = checkout.orderBuyerRemarks(order);
  assert.deepEqual(rows.map(({ merchantId, text, editable }) => [merchantId, text, editable]),
    [[11, '轻放', true], [22, '冷藏', false], [33, '', true]]);
  assert.deepEqual(checkout.orderFulfillmentGroups(order).map((group) => group.remark?.text),
    ['轻放', undefined, '冷藏', '', undefined]);
  assert.deepEqual(checkout.orderBuyerRemarks({ userRemark: '整单' }), []);
});

test('buyer edits and clears only the selected merchant, reloads, and cannot edit a locked parcel', async () => {
  const calls = [];
  let text = '';
  const page = await orderDetailPage({
    OrderApi: {
      getOrderDetail: async () => ({ code: 0, data: { id: 4, items: [], subOrders: [
        { id: 3, merchantId: 9, buyerRemark: text, buyerRemarkEditable: true },
        { id: 5, merchantId: 8, buyerRemark: '不动', buyerRemarkEditable: false },
      ] } }),
      updateBuyerRemark: async (data) => {
        calls.push(data);
        text = data.buyerRemark;
        return { code: 0 };
      },
    },
  });
  await page.getOrderDetail(4);
  page.openBuyerRemark(page.merchantGroups.value[1].remark);
  assert.equal(page.remarkEditor.value, null);
  for (const input of ['  分装  ', '改为轻放', '  ']) {
    const remark = page.merchantGroups.value[0].remark;
    page.openBuyerRemark(remark);
    assert.equal(page.remarkEditor.value.text, text);
    page.remarkEditor.value.text = input;
    assert.equal(remark.text, text);
    await page.saveBuyerRemark();
    assert.equal(page.remarkEditor.value, null);
    assert.equal(page.merchantGroups.value[0].remark.text, input.trim());
    assert.equal(page.merchantGroups.value[1].remark.text, '不动');
  }
  assert.deepEqual(calls, [
    { id: 4, merchantId: 9, buyerRemark: '分装' },
    { id: 4, merchantId: 9, buyerRemark: '改为轻放' },
    { id: 4, merchantId: 9, buyerRemark: '' },
  ]);
});

test('a stale buyer editor closes if the server has started printing', async () => {
  let editable = true;
  const page = await orderDetailPage({
    OrderApi: {
      getOrderDetail: async () => ({ code: 0, data: { id: 4, items: [], subOrders: [
        { id: 3, merchantId: 9, buyerRemark: '已制单', buyerRemarkEditable: editable },
      ] } }),
      updateBuyerRemark: async () => {
        editable = false;
        return { code: 1234 };
      },
    },
  });
  await page.getOrderDetail(4);
  page.openBuyerRemark(page.merchantGroups.value[0].remark);
  page.remarkEditor.value.text = '晚到的备注';
  await page.saveBuyerRemark();
  assert.equal(page.remarkEditor.value, null);
  assert.equal(page.merchantGroups.value[0].remark.text, '已制单');
  assert.equal(page.merchantGroups.value[0].remark.editable, false);
});

test('buyer remark updates send a PUT body including an explicit empty string for clearing', async () => {
  const api = (await read('sheep/api/trade/order.js')).replace(/^import .*$/gm, '')
    .replace('export default OrderApi;', 'return OrderApi;');
  const { updateBuyerRemark } = new Function('request', api)((request) => request);
  const data = { id: 1, merchantId: 2, buyerRemark: '' };
  const request = updateBuyerRemark(data);
  assert.equal(request.method, 'PUT');
  assert.equal(request.url, '/trade/order/update-buyer-remark');
  assert.deepEqual(request.data, data);
});

test('order detail loads through both order-id and payment-order entry points', async () => {
  const requests = [];
  const page = await orderDetailPage({
    OrderApi: { getOrderDetail: async (...args) => {
      requests.push(args);
      return { code: 0, data: { id: args[0], items: [] } };
    } },
    PayOrderApi: { getOrder: async (...args) => {
      assert.deepEqual(args, [undefined, undefined, 'PAY-2']);
      return { code: 0, data: { merchantOrderId: 2 } };
    } },
  });
  await page.hooks.load({ id: 1 });
  assert.equal(page.state.orderInfo.id, 1);
  assert.deepEqual(page.state.orderInfo.buttons, ['confirm']);
  await page.hooks.load({ payOrderNo: 'PAY-2' });
  assert.equal(page.state.orderInfo.id, 2);
  assert.equal(page.state.loadError, '');
  assert.deepEqual(requests, [[1, true], [2, true]]);
});

test('order detail exits loading when requests fail or the order is missing', async () => {
  for (const response of [undefined, { code: 500 }, { code: 0, data: null }]) {
    const page = await orderDetailPage({
      OrderApi: { getOrderDetail: async () => response },
    });
    await page.hooks.load({ id: 1 });
    assert.ok(page.state.loadError);
    assert.deepEqual(page.state.orderInfo, {});
  }
  const page = await orderDetailPage({
    OrderApi: { getOrderDetail: async () => { throw new Error('network'); } },
  });
  await page.hooks.load({ id: 1 });
  assert.equal(page.state.loadError, '订单加载失败，请返回重试');
});

test('payment-order lookup failures and missing entry parameters exit loading', async () => {
  for (const getOrder of [
    async () => { throw new Error('network'); },
    async () => ({ code: 500 }),
    async () => ({ code: 0, data: null }),
  ]) {
    const page = await orderDetailPage({ PayOrderApi: { getOrder } });
    await page.hooks.load({ payOrderNo: 'PAY-2' });
    assert.ok(page.state.loadError);
    assert.deepEqual(page.state.orderInfo, {});
  }
  const page = await orderDetailPage();
  await page.hooks.load({});
  assert.equal(page.state.loadError, '缺少订单编号');
});

test('pickup store lookup failures preserve the order and its verification code', async () => {
  for (const getDeliveryPickUpStore of [
    async () => { throw new Error('network'); },
    async () => ({ code: 500, data: { id: 99 } }),
    async () => ({ code: 0, data: { id: 8 } }),
  ]) {
    const codes = [];
    const page = await orderDetailPage({
      OrderApi: { getOrderDetail: async () => ({ code: 0,
        data: { id: 1, deliveryType: 2, payStatus: true, pickUpStoreId: 8, pickUpVerifyCode: '1234' } }) },
      DeliveryApi: { getDeliveryPickUpStore },
    });
    page.pickUpVerifyRef.value = { markCode: (code) => codes.push(code) };
    await page.hooks.load({ id: 1 });
    assert.equal(page.state.orderInfo.id, 1);
    assert.equal(page.state.loadError, '');
    assert.deepEqual(codes, ['1234']);
    assert.notEqual(page.systemStore.value.id, 99);
  }
});

test('late order responses and failures cannot overwrite a newer order', async () => {
  for (const failOldRequest of [false, true]) {
    const requests = [];
    const page = await orderDetailPage({
      OrderApi: { getOrderDetail: () => new Promise((resolve, reject) => requests.push({ resolve, reject })) },
    });
    const first = page.getOrderDetail(1);
    const second = page.getOrderDetail(2);
    requests[1].resolve({ code: 0, data: { id: 2 } });
    await second;
    if (failOldRequest) requests[0].reject(new Error('network'));
    else requests[0].resolve({ code: 0, data: { id: 1 } });
    await first;
    assert.equal(page.state.orderInfo.id, 2);
    assert.equal(page.state.loadError, '');
  }
});

test('late pickup responses cannot replace current pickup data', async () => {
  let resolveStore;
  const codes = [];
  const page = await orderDetailPage({
    OrderApi: { getOrderDetail: async (id) => ({ code: 0,
      data: { id, deliveryType: 2, payStatus: true, pickUpStoreId: id, pickUpVerifyCode: String(id) } }) },
    DeliveryApi: { getDeliveryPickUpStore: (id) => id === 1
      ? new Promise((resolve) => { resolveStore = resolve; })
      : Promise.resolve({ code: 0, data: { id } }) },
  });
  page.pickUpVerifyRef.value = { markCode: (code) => codes.push(code) };
  const first = page.getOrderDetail(1);
  await Promise.resolve();
  await page.getOrderDetail(2);
  resolveStore({ code: 0, data: { id: 1 } });
  await first;
  assert.equal(page.systemStore.value.id, 2);
  assert.deepEqual(codes, ['2']);
});

test('a newer order loaded during the render tick prevents stale pickup codes', async () => {
  const ticks = [];
  const codes = [];
  const page = await orderDetailPage({
    nextTick: () => new Promise((resolve) => ticks.push(resolve)),
    OrderApi: { getOrderDetail: async (id) => ({ code: 0,
      data: { id, deliveryType: 2, payStatus: true, pickUpVerifyCode: String(id) } }) },
  });
  page.pickUpVerifyRef.value = { markCode: (code) => codes.push(code) };
  const first = page.getOrderDetail(1);
  await Promise.resolve();
  const second = page.getOrderDetail(2);
  await Promise.resolve();
  ticks[1]();
  await second;
  ticks[0]();
  await first;
  assert.deepEqual(codes, ['2']);
});

test('order details recover from a failed request and retain long-press copy', async () => {
  let attempts = 0;
  const page = await orderDetailPage({
    OrderApi: { getOrderDetail: async () => {
      if (++attempts === 1) throw new Error('network');
      return { code: 0, data: { id: 1 } };
    } },
  });
  await page.getOrderDetail(1);
  assert.ok(page.state.loadError);
  await page.getOrderDetail(1);
  assert.equal(page.state.orderInfo.id, 1);
  assert.equal(page.state.loadError, '');
  const detail = await read('pages/order/detail.vue');
  assert.match(detail, /<text\b[^>]*@longpress\.stop="onCopy"[^>]*>\{\{ state\.orderInfo\.no \}\}<\/text>/);
  assert.ok(detail.includes('openOrderLogistics(state.orderInfo.id, subOrder.id)'));
});

test('logistics text preserves every digit and recognizes complete mobile numbers', async () => {
  const source = await read('pages/order/components/HighlightNumberText.vue');
  const script = parse(source).descriptor.script.content.replace('export default', 'return');
  const component = new Function(script)();
  const content = '单号123456789012，联系13800138000或13900139000，尾号1234';
  const parts = component.computed.formattedContent.call({ content });
  assert.equal(parts.map((part) => part.text).join(''), content);
  assert.deepEqual(parts.filter((part) => part.isPhone).map((part) => part.text), ['13800138000', '13900139000']);
  assert.deepEqual(component.computed.formattedContent.call({ content: '' }), []);
  const calls = [];
  const context = { $emit: (...args) => calls.push(args) };
  parts.forEach((part) => component.methods.handleClick.call(context, part));
  assert.deepEqual(calls, [
    ['number-click', { number: '123456789012' }],
    ['phone-click', { phoneNumber: '13800138000' }],
    ['phone-click', { phoneNumber: '13900139000' }],
    ['number-click', { number: '1234' }],
  ]);
});

async function logisticsPage(OrderApi) {
  const source = await read('pages/order/express/log.vue');
  const setup = parse(source).descriptor.scriptSetup.content.replace(/^\s*import[\s\S]*?;/gm, '');
  const hooks = {};
  const dependencies = {
    sheep: {},
    onLoad: (callback) => { hooks.load = callback; },
    computed, reactive, ref, OrderApi, createExpressTrackLoader, loadOrderInfo,
  };
  const page = new Function(...Object.keys(dependencies), setup +
    '\nreturn { state, selectedParcel, shipment, parcelItems, trackExpanded, visibleTracks, selectParcel };')(
    ...Object.values(dependencies),
  );
  return { ...page, hooks };
}

test('logistics entry selects a shipped parcel and switching resets the expanded timeline', async () => {
  const requests = [];
  const tracks = Array.from({ length: 4 }, (_, index) => ({ content: String(index) }));
  const parcels = [{ id: 11 }, { id: 12, logisticsNo: 'SF12' }];
  const page = await logisticsPage({
    getOrderDetail: async () => ({ code: 0, data: { id: 1, subOrders: parcels,
      items: [{ id: 101, subOrderId: 11 }, { id: 102, subOrderId: '12' }] } }),
    getOrderExpressTrackList: async (...args) => {
      requests.push(args);
      return { code: 0, data: tracks };
    },
  });
  page.hooks.load({ id: '1' });
  await new Promise(setImmediate);
  assert.equal(page.selectedParcel.value.id, 12);
  assert.equal(page.shipment.value.logisticsNo, 'SF12');
  assert.deepEqual(page.parcelItems.value.map((item) => item.id), [102]);
  assert.equal(page.state.trackStatus, 'success');
  assert.equal(page.visibleTracks.value.length, 2);
  page.trackExpanded.value = true;
  assert.equal(page.visibleTracks.value.length, 4);
  page.selectParcel(parcels[0]);
  await new Promise(setImmediate);
  assert.equal(page.trackExpanded.value, false);
  assert.equal(page.visibleTracks.value.length, 2);
  assert.deepEqual(page.parcelItems.value.map((item) => item.id), [101]);
  assert.deepEqual(requests, [['1', 12], ['1', 11]]);
});

test('logistics entry preserves explicit parcel ids and can select the legacy shipment', async () => {
  for (const subOrderId of ['11', undefined, null]) {
    const requests = [];
    const info = { id: 1, logisticsNo: 'LEGACY',
      items: subOrderId === null ? [{ id: 101 }, { id: 102, subOrderId: 12 }] : [{ id: 101 }],
      subOrders: subOrderId !== undefined ? [{ id: 11 }, { id: 12, logisticsNo: 'SF12' }] : [] };
    const page = await logisticsPage({
      getOrderDetail: async () => ({ code: 0, data: info }),
      getOrderExpressTrackList: async (...args) => {
        requests.push(args);
        return { code: 0, data: [] };
      },
    });
    page.hooks.load(subOrderId === null ? { id: '1', legacy: '1' } : { id: '1', subOrderId });
    await new Promise(setImmediate);
    assert.deepEqual(requests, [['1', subOrderId]]);
    assert.equal(page.state.trackStatus, 'empty');
    if (subOrderId) assert.equal(page.selectedParcel.value.id, 11);
    else {
      assert.equal(page.shipment.value.logisticsNo, 'LEGACY');
      assert.deepEqual(page.parcelItems.value.map((item) => item.id), [101]);
    }
  }
});
