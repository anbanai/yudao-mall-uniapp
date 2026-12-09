import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { computed, reactive } from 'vue';

const source = readFileSync(new URL('../pages/order/aftersale/return-delivery.vue', import.meta.url), 'utf8');
const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^\s*import .*?;$/gm, '');
const setup = new Function('computed', 'reactive', 'uni', 'AfterSaleApi', 'sheep', 'onLoad', 'onUnload',
  script + '\nreturn { state, refreshShipment, cancelShipment, canArrangeReturn };');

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
    }, { $helper: { toast: (message) => messages.push(message) } }, () => {}, () => {});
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
    { $helper: { toast() {} } }, () => {}, () => {});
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
