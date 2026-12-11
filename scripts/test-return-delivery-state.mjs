import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import dayjs from 'dayjs';
import { computed, reactive } from 'vue';

const source = readFileSync(new URL('../pages/order/aftersale/return-delivery.vue', import.meta.url), 'utf8');
const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^\s*import .*?;$/gm, '');
const setup = new Function('computed', 'reactive', 'uni', 'AfterSaleApi', 'sheep', 'onLoad', 'onUnload', 'AddressApi', 'dayjs',
  script + '\nreturn { state, refreshShipment, cancelShipment, canArrangeReturn, loadPickup, createShipment, chooseAddress, onAddressSelected };');

for (const status of ['CANCELLED', 'UNKNOWN', 'CANCEL_REQUESTED', 'PICKUP_PENDING']) {
  test('read carrier status after cancellation: ' + status, async () => {
    const messages = [];
    const page = setup(computed, reactive, {
      showModal: async () => ({ confirm: true }),
      showToast: ({ title }) => messages.push(title),
      removeStorageSync() {},
    }, {
      cancelReturnShipment: async () => ({ code: 0 }),
      getReturnShipment: async () => ({ code: 0, data: { status } }),
    }, { $helper: { toast: (message) => messages.push(message) } }, () => {}, () => {}, {}, dayjs);
    Object.assign(page.state, { waitingForReturn: true, shipment: { status: 'PICKUP_PENDING' } });
    await page.cancelShipment();
    assert.equal(page.state.shipment.status, status);
    assert.equal(page.canArrangeReturn.value, status === 'CANCELLED');
    assert.equal(messages.includes('已取消'), status === 'CANCELLED');
  });
}

test('a failed status lookup keeps the form closed until a successful retry', async () => {
  let response = { code: 1 };
  const page = setup(computed, reactive, {}, { getReturnShipment: async () => response },
    { $helper: { toast() {} } }, () => {}, () => {}, {}, dayjs);
  page.state.waitingForReturn = true;
  await page.refreshShipment();
  assert.equal(page.state.shipmentReadFailed, true);
  assert.equal(page.canArrangeReturn.value, false);
  response = { code: 0, data: null };
  await page.refreshShipment();
  assert.equal(page.canArrangeReturn.value, true);
  page.state.waitingForReturn = false;
  assert.equal(page.canArrangeReturn.value, false);
});

function bookingPage(response, storedShipment = null, router = {}) {
  const messages = [];
  const requests = [];
  const appointment = new Date(2099, 4, 12, 16, 25);
  const page = setup(computed, reactive, {
    setStorageSync() {}, removeStorageSync() {},
    showToast: ({ title }) => messages.push(title),
  }, {
    previewReturnShipment: async () => ({ code: 0, data: { appointmentTime: appointment.getTime() } }),
    getReturnShipment: async () => ({ code: 0, data: storedShipment }),
    createReturnShipment: async (id, payload) => { requests.push(payload); return response; },
  }, { $router: router, $helper: { toast: (message) => messages.push(message) } }, () => {}, () => {}, {
    getAddressList: async () => ({ code: 0, data: [{ id: 3, name: '测试', mobile: '13900000000' }] }),
  }, dayjs);
  return { page, messages, requests, appointment };
}

test('round-trips the selected local pickup minute as epoch milliseconds', async () => {
  const { page, messages, requests, appointment } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } });
  await page.loadPickup();
  assert.equal(page.state.appointmentDate, '2099-05-12');
  assert.equal(page.state.appointmentTime, '16:25');
  await page.createShipment();
  assert.equal(requests[0].appointmentTime, appointment.getTime());
  assert.equal(messages.at(-1), '预约成功');
});

test('rejects elapsed pickup times before booking', async () => {
  const { page, requests, messages } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } });
  await page.loadPickup();
  Object.assign(page.state, { appointmentDate: '2000-01-01', appointmentTime: '06:25' });
  await page.createShipment();
  assert.equal(requests.length, 0);
  assert.match(messages.at(-1), /时间/);
});

for (const response of [
  { code: 1, msg: '当前暂不支持上门取件，请填写其他物流单号' },
  { code: 0, data: { status: 'CREATE_FAILED', errorMessage: '该时段无法上门取件' } },
]) {
  test('shows the booking error returned by the service for code ' + response.code, async () => {
    const { page, messages } = bookingPage(response);
    await page.loadPickup();
    Object.assign(page.state, { appointmentDate: '2099-05-12', appointmentTime: '16:25' });
    await page.createShipment();
    assert.equal(messages.at(-1), response.msg ?? response.data.errorMessage);
  });
}

test('keeps the same request number when a timeout leaves the booking unresolved', async () => {
  const { page, requests } = bookingPage(false);
  await page.loadPickup();
  await page.createShipment();
  await page.createShipment();
  assert.equal(requests.length, 2);
  assert.ok(requests[0].requestNo);
  assert.equal(requests[1].requestNo, requests[0].requestNo);
});

test('recovers an existing booking after an incomplete create response', async () => {
  const shipment = { status: 'PICKUP_PENDING', waybillNo: 'SF001' };
  const { page, messages } = bookingPage({ code: 0, data: null }, shipment);
  await page.loadPickup();
  await page.createShipment();
  assert.deepEqual(page.state.shipment, shipment);
  assert.ok(!messages.includes('预约成功'));
});

test('keeps a booking in progress when the server returns CREATING on replay', async () => {
  const { page, messages } = bookingPage({ code: 0, data: { status: 'CREATING' } });
  await page.loadPickup();
  await page.createShipment();
  assert.ok(page.state.requestNo);
  assert.ok(!messages.includes('预约成功'));
  assert.equal(page.state.shipment.status, 'CREATING');
});

test('submits only once when the booking button is tapped twice before rendering', async () => {
  const { page, requests } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } });
  await page.loadPickup();
  await Promise.all([page.createShipment(), page.createShipment()]);
  assert.equal(requests.length, 1);
});

test('selects the preview address by ID when two recipients share the street address', async () => {
  const page = setup(computed, reactive, {}, {
    previewReturnShipment: async () => ({ code: 0, data: { addressId: 2, pickupAddress: '1号' } }),
  }, {}, () => {}, () => {}, {
    getAddressList: async () => ({ code: 0, data: [
      { id: 1, name: '甲', detailAddress: '1号', defaultStatus: true },
      { id: 2, name: '乙', detailAddress: '1号' },
    ] }),
  }, dayjs);
  await page.loadPickup();
  assert.equal(page.state.contactName, '乙');
  assert.equal(page.state.pickupAddress.id, 2);
});

test('the whole pickup address row opens the address book with one saved address', async () => {
  const routes = [];
  const { page } = bookingPage(null, null, { go: (...args) => routes.push(args) });
  await page.loadPickup();
  assert.ok(/<view[^>]*@tap="chooseAddress"[^>]*>\s*<(?:text|view)[^>]*>取件地址</.test(source));
  page.chooseAddress();
  const [path, query, options] = routes[0];
  assert.equal(path, '/pages/user/address/list');
  assert.equal(query.type, 'selectByChannel');
  let receive;
  options.success({ eventChannel: { once(event, callback) {
    assert.equal(event, 'SELECT_ADDRESS');
    receive = callback;
  } } });
  receive({ addressInfo: { id: 7, name: '买家' } });
  assert.equal(page.state.pickupAddress.id, 7);
});

for (const id of [3, 4]) {
  test('rebooks with the selected address after editing or adding it, ID ' + id, async () => {
    const { page, requests } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } }, { status: 'CANCELLED' });
    page.state.waitingForReturn = true;
    await page.refreshShipment();
    assert.equal(page.canArrangeReturn.value, true);
    await page.loadPickup();
    page.onAddressSelected({ addressInfo: {
      id, name: '新联系人', mobile: '13800000000', areaName: '四川省 乐山市 峨眉山市', detailAddress: '新地址',
    } });
    await page.createShipment();
    assert.equal(requests[0].addressId, id);
    assert.equal(requests[0].detailAddress, '新地址');
    assert.equal(requests[0].contactName, '新联系人');
    assert.equal(requests[0].contactMobile, '13800000000');
    assert.equal(page.state.pickupAddress.addressText, '四川省 乐山市 峨眉山市 新地址');
  });
}

test('a late initial pickup response preserves a manual selection', async () => {
  const { page, requests } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } });
  const loading = page.loadPickup();
  page.onAddressSelected({ addressInfo: { id: 4, name: '买家', mobile: '13800000000' } });
  await loading;
  await page.createShipment();
  assert.equal(requests[0].addressId, 4);
});


test('address list failure still loads the appointment preview and allows selecting an address', async () => {
  const page = setup(computed, reactive, {}, {
    previewReturnShipment: async () => ({ code: 0, data: { appointmentTime: new Date(2099, 4, 12, 16, 25).getTime() } }),
  }, {}, () => {}, () => {}, {
    getAddressList: async () => { throw new Error('offline'); },
  }, dayjs);
  await page.loadPickup();
  assert.equal(page.state.appointmentTime, '16:25');
  assert.equal(page.state.pickupAddress, null);
  page.onAddressSelected({ addressInfo: { id: 7, name: '买家' } });
  assert.equal(page.state.pickupAddress.id, 7);
});
