import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import dayjs from 'dayjs';
import { computed, reactive } from 'vue';

const source = readFileSync(new URL('../pages/order/aftersale/return-delivery.vue', import.meta.url), 'utf8');
const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^\s*import .*?;$/gm, '');
const setup = new Function('computed', 'reactive', 'uni', 'AfterSaleApi', 'sheep', 'onLoad', 'onUnload', 'AddressApi', 'dayjs', 'DeliveryApi', 'AreaApi',
  script + '\nreturn { state, showTraces, subRefund, closeAppointment, openAppointment, confirmAppointment, slots, slotLabel, formatAppointmentTime, refreshShipment, cancelShipment, canArrangeReturn, loadPickup, createShipment, chooseAddress, onAddressSelected, openReturnRecipient: typeof openReturnRecipient === "function" ? openReturnRecipient : undefined, saveReturnRecipient: typeof saveReturnRecipient === "function" ? saveReturnRecipient : undefined };');

function tracePage(query) {
  const messages = [];
  const page = setup(computed, reactive, { showModal: ({ content }) => messages.push(content) }, {
    getReturnShipmentTraces: query,
    getReturnShipment: async () => ({ code: 0, data: { waybillNo: 'SF001', status: 'PICKED_UP' } }),
  }, { $helper: { toast: text => messages.push(text) } }, () => {}, () => {}, {}, dayjs);
  page.state.shipment = { waybillNo: 'SF001', status: 'PICKUP_PENDING' };
  return { page, messages };
}

test('exchange pickup shows merchant-paid SF standard delivery without promising card billing', () => {
  assert.match(source, /isExchange \? '顺丰标快上门取件，商家到付' : '到付'/);
});

test('formats appointment records as their complete two-hour time slot', () => {
  const { page } = tracePage(async () => ({ code: 0, data: [] }));
  assert.equal(page.formatAppointmentTime('2026-12-14 15:00:00'), '2026-12-14 15:00–17:00');
});

test('one query for repeated taps refreshes the pickup status and formats trace times', async () => {
  let calls = 0;
  const { page, messages } = tracePage(async () => {
    calls++;
    const time = String(new Date(2026, 11, 14, 20, 39).getTime());
    return { code: 0, data: [{ time, content: '已揽收', location: '杭州' }] };
  });
  await Promise.all([page.showTraces(), page.showTraces()]);
  assert.equal(calls, 1);
  assert.equal(page.state.shipment.status, 'PICKED_UP');
  assert.deepEqual(messages, ['2026-12-14 20:39 已揽收 杭州']);
});

test('only a valid empty response displays the official tracking hint', async () => {
  const responses = [{ code: 0, data: [] }, { code: 501 }, null];
  const { page, messages } = tracePage(async () => responses.shift());
  for (let i = 0; i < 3; i++) await page.showTraces();
  assert.match(messages[0], /暂未同步.*顺丰官方/);
  assert.match(messages[1], /查询失败/);
  assert.match(messages[2], /查询失败/);
  assert.equal(page.state.shipment.status, 'PICKUP_PENDING');
});

test('no request without a waybill and no stale result after switching waybills', async () => {
  let calls = 0;
  const { page, messages } = tracePage(async () => {
    calls++;
    return { code: 0, data: [] };
  });
  const pending = page.showTraces();
  page.state.shipment = null;
  await pending;
  await page.showTraces();
  assert.equal(calls, 1);
  assert.deepEqual(messages, []);
});

test('a cancelled booking loads its own traces without refreshing the current booking', async () => {
  const queries = [];
  const { page, messages } = tracePage(async (...args) => {
    queries.push(args);
    return { code: 0, data: [{ description: '历史取件轨迹' }] };
  });
  page.state.id = 8;
  await page.showTraces({ id: 7, waybillNo: 'SF007' });
  assert.deepEqual(queries, [[8, 7]]);
  assert.deepEqual(messages, ['历史取件轨迹']);
  assert.equal(page.state.shipment.status, 'PICKUP_PENDING');
});

test('does not request pickup preview when an existing pickup shipment is present', async () => {
  let onPageLoad;
  let previewCalls = 0;
  const page = setup(computed, reactive, { getStorageSync() {} }, {
    getAfterSale: async () => ({ code: 0, data: { id: 8, way: 20, status: 30 } }),
    getReturnShipment: async () => ({ code: 0, data: { status: 'DELIVERED', waybillNo: 'SF001' } }),
    previewReturnShipment: async () => { previewCalls++; return { code: 0, data: {} }; },
  }, { $helper: { toast() {} } }, callback => { onPageLoad = callback; }, () => {}, {
    getAddressList: async () => ({ code: 0, data: [] }),
  }, dayjs, { getDeliveryExpressList: async () => ({ code: 0, data: [] }) });

  await onPageLoad({ id: 8 });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(page.state.shipment.status, 'DELIVERED');
  assert.equal(page.state.waitingForReturn, false);
  assert.equal(previewCalls, 0);
});

test('loads the approved reason, quantity and refund amount from the after-sale claim', async () => {
  let onPageLoad;
  const claim = { id: 8, way: 20, status: 20, applyReason: '商品破损', count: 2, refundPrice: 12800 };
  const page = setup(computed, reactive, { getStorageSync() {} }, {
    getAfterSale: async () => ({ code: 0, data: claim }),
    getReturnShipment: async () => ({ code: 0, data: null }),
    previewReturnShipment: async () => ({ code: 0, data: {} }),
  }, {}, callback => { onPageLoad = callback; }, () => {}, {
    getAddressList: async () => ({ code: 0, data: [] }),
  }, dayjs, { getDeliveryExpressList: async () => ({ code: 0, data: [] }) });
  await onPageLoad({ id: 8 });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(page.state.afterSale, claim);
});

function recipientPage() {
  const recipient = { name: '商家', phone: '13800000000', provinceName: '四川省', cityName: '成都市', districtName: '双流区', detailAddress: '原仓库' };
  const { page, requests } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } });
  Object.assign(page.state, { id: 8, waitingForReturn: true, shipmentLoaded: true, returnRecipient: recipient });
  return { page, recipient, requests };
}

test('prefills the configured return address when the order sender differs', async () => {
  const { page, recipient, requests } = recipientPage();
  page.state.afterSale.pickupRecipient = { ...recipient, detailAddress: '原发货地址' };
  await page.loadPickup();
  page.openReturnRecipient();
  assert.equal(page.state.recipientDraft.detailAddress, recipient.detailAddress);
  await page.createShipment();
  assert.equal(requests[0].returnRecipient, undefined);
});

test('only pickup submission uses the edited recipient, leaving the original untouched', async () => {
  const { page, recipient, requests } = recipientPage();
  await page.loadPickup();
  page.openReturnRecipient();
  Object.assign(page.state.recipientDraft, { detailAddress: ' 本次仓库 ', phone: '028-12345678' });
  await page.saveReturnRecipient();
  assert.equal(page.state.showRecipient, false);
  assert.equal(page.state.returnRecipient.detailAddress, recipient.detailAddress);
  page.state.showManual = true;
  page.openReturnRecipient();
  assert.equal(page.state.showRecipient, false);
  page.state.showManual = false;
  page.state.returnDescription = '包装有破损';
  await page.createShipment();
  assert.equal(requests[0].returnRecipient.detailAddress, '本次仓库');
  assert.equal(requests[0].returnRecipient.phone, '028-12345678');
  assert.equal(requests[0].returnDescription, '包装有破损');
});

test('invalid contact and active shipment prevent edits', async () => {
  const { page } = recipientPage();
  page.openReturnRecipient();
  page.state.recipientDraft.phone = '123';
  await page.saveReturnRecipient();
  assert.equal(page.state.showRecipient, true);
  page.state.recipientDraft.phone = '13800000000';
  page.state.shipment = { status: 'PICKUP_PENDING' };
  await page.saveReturnRecipient();
  assert.ok(!page.state.pickupRecipient);
});

test('manual returns send the note but never the pickup recipient', async () => {
  let sent;
  const page = setup(computed, reactive, {}, {
    deliveryAfterSale: async data => { sent = data; return { code: 1 }; },
  }, {}, () => {}, () => {}, {}, dayjs);
  Object.assign(page.state, { showManual: true, waitingForReturn: true, shipmentLoaded: true,
    expresses: [{ id: 20 }], expressIndex: 0, logisticsNo: 'SF1', returnDescription: '请核实', pickupRecipient: {} });
  await page.subRefund();
  assert.equal(sent.returnDescription, '请核实');
  assert.ok(!('returnRecipient' in sent));
});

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
      getAfterSale: async () => ({ code: 0, data: { way: 20, status: 20, returnRecipient: { name: '默认仓' } } }),
    }, { $helper: { toast: (message) => messages.push(message) } }, () => {}, () => {}, {}, dayjs);
    Object.assign(page.state, { waitingForReturn: true, shipment: { status: 'PICKUP_PENDING' },
      returnRecipient: { name: '预约时使用的仓库' } });
    await page.cancelShipment();
    assert.equal(page.state.returnRecipient.name, status === 'CANCELLED' ? '默认仓' : '预约时使用的仓库');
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

function bookingPage(response, storedShipment = null, router = {}, previewResponse) {
  const messages = [];
  const requests = [];
  const appointment = new Date('2099-05-12T16:25:00+08:00');
  const page = setup(computed, reactive, {
    setStorageSync() {}, removeStorageSync() {},
    showToast: ({ title }) => messages.push(title),
  }, {
    previewReturnShipment: async () => previewResponse ?? { code: 0, data: { appointmentTime: appointment.getTime() } },
    getReturnShipment: async () => ({ code: 0, data: storedShipment }),
    createReturnShipment: async (id, payload) => { requests.push(payload); return response; },
  }, { $router: router, $helper: { toast: (message) => messages.push(message) } }, () => {}, () => {}, {
    getAddressList: async () => ({ code: 0, data: [{ id: 3, name: '测试', mobile: '13900000000' }] }),
  }, dayjs);
  return { page, messages, requests, appointment };
}

for (const [code, msg] of [
  [1011000128, '原包裹签收后才可预约上门取件'],
  [1011000129, '原包裹已走原单退回，请通过原运单跟进，无需另约取件'],
]) {
  test(`hides return shipping methods when preview reports ${code}`, async () => {
    const { page, requests } = bookingPage({ code: 0 }, null, {}, { code, msg });
    Object.assign(page.state, { id: 8, waitingForReturn: true, shipmentLoaded: true });
    await page.loadPickup();
    assert.equal(page.state.returnBlockedMessage, msg);
    assert.equal(page.canArrangeReturn.value, false);
    await page.createShipment();
    assert.equal(requests.length, 0);
  });
}

test('shows the original-waybill message if the parcel starts to return after preview', async () => {
  const msg = '原包裹已走原单退回，请通过原运单跟进，无需另约取件';
  const { page } = bookingPage({ code: 1011000129, msg });
  Object.assign(page.state, { id: 8, waitingForReturn: true, shipmentLoaded: true });
  await page.loadPickup();
  await page.createShipment();
  assert.equal(page.state.returnBlockedMessage, msg);
  assert.equal(page.canArrangeReturn.value, false);
  assert.equal(page.state.showManual, false);
});

test('rounds the preview up to the next pickup slot and submits its start in Beijing time', async () => {
  const { page, messages, requests, appointment } = bookingPage({ code: 0, data: { status: 'PICKUP_PENDING' } });
  await page.loadPickup();
  assert.equal(page.state.appointmentDate, '2099-05-12');
  assert.equal(page.state.appointmentTime, '17:00');
  await page.createShipment();
  assert.equal(requests[0].appointmentTime, Date.parse('2099-05-12T17:00:00+08:00'));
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
    Object.assign(page.state, { appointmentDate: '2099-05-12', appointmentTime: '17:00' });
    await page.createShipment();
    assert.equal(messages.at(-1), response.msg ?? response.data.errorMessage);
    assert.equal(page.state.showManual, true);
  });

  test('exchange keeps pickup mode after booking failure for code ' + response.code, async () => {
    const { page, requests } = bookingPage(response);
    page.state.afterSale.way = 30;
    await page.loadPickup();
    await page.createShipment();
    assert.equal(requests.length, 1);
    assert.equal(page.state.showManual, false);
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

test('a replay of a cancelled booking reloads the current booking and its history', async () => {
  const history = [{ id: 7, waybillNo: 'SF007' }];
  const current = { status: 'PICKUP_PENDING', waybillNo: 'SF008', cancelledShipments: history };
  const { page, messages } = bookingPage({ code: 0, data: { status: 'CANCELLED' } }, current);
  await page.loadPickup();
  await page.createShipment();
  assert.deepEqual(page.state.shipment, current);
  assert.deepEqual(page.state.cancelledShipments, history);
  assert.ok(!messages.includes('已取消'));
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
    previewReturnShipment: async () => ({ code: 0, data: { appointmentTime: new Date('2099-05-12T16:25:00+08:00').getTime() } }),
  }, {}, () => {}, () => {}, {
    getAddressList: async () => { throw new Error('offline'); },
  }, dayjs);
  await page.loadPickup();
  assert.equal(page.state.appointmentTime, '17:00');
  assert.equal(page.state.pickupAddress, null);
  page.onAddressSelected({ addressInfo: { id: 7, name: '买家' } });
  assert.equal(page.state.pickupAddress.id, 7);
});

test('offers five two-hour pickup slots between 09:00 and 19:00', () => {
  const { page } = bookingPage(null);
  assert.deepEqual(page.slots.map(page.slotLabel), [
    '09:00–11:00', '11:00–13:00', '13:00–15:00', '15:00–17:00', '17:00–19:00',
  ]);
});

test('at 17:00 the last slot expires and the picker defaults to tomorrow morning', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-14T15:30:00+08:00') });
  const { page } = bookingPage(null);
  t.after(page.closeAppointment);
  page.openAppointment();
  assert.equal(page.state.appointmentDraftTime, '17:00');
  t.mock.timers.tick(90 * 60 * 1000);
  page.confirmAppointment();
  assert.equal(page.state.showAppointment, true);
  page.openAppointment();
  assert.equal(page.state.appointmentDraftDate, '2026-12-15');
  assert.equal(page.state.appointmentDraftTime, '09:00');
});

test('rejects a pickup starting halfway through a two-hour slot', async () => {
  const { page, requests } = bookingPage(null);
  await page.loadPickup();
  page.state.appointmentTime = '16:00';
  await page.createShipment();
  assert.equal(requests.length, 0);
});

test('a 19:00 pickup preview defaults to the next morning', async () => {
  const { page } = bookingPage(null, null, {}, {
    code: 0, data: { appointmentTime: Date.parse('2099-05-12T19:00:00+08:00') },
  });
  await page.loadPickup();
  assert.equal(page.state.appointmentDate, '2099-05-13');
  assert.equal(page.state.appointmentTime, '09:00');
});
