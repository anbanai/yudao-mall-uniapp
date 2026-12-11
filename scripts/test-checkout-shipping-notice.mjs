import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const helperUrl = new URL('../sheep/helper/orderShippingNotice.mjs', import.meta.url);
assert.ok(existsSync(helperUrl), 'checkout shipping notice helper should exist');
const { getOrderShippingNotice } = await import(helperUrl.href);

test('returns the trimmed notice for express delivery', () => {
  assert.equal(getOrderShippingNotice('  运费提醒  ', 1), '运费提醒');
});

test('hides the notice for pickup, missing, or whitespace-only values', () => {
  assert.equal(getOrderShippingNotice('运费提醒', 2), '');
  assert.equal(getOrderShippingNotice(undefined, 1), '');
  assert.equal(getOrderShippingNotice(' \n  ', 1), '');
});

test('preserves multiline notice content', () => {
  assert.equal(getOrderShippingNotice('第一行\n第二行', 1), '第一行\n第二行');
});

test('renders the configured notice below address selection', () => {
  const confirmPage = readFileSync(new URL('../pages/order/confirm.vue', import.meta.url), 'utf8');
  const addressIndex = confirmPage.indexOf('<AddressSelection');
  const noticeIndex = confirmPage.indexOf('v-if="shippingNotice"');
  const goodsIndex = confirmPage.indexOf('<!-- 商品信息 -->');

  assert.match(confirmPage, /deliveryShippingNotice/);
  assert.ok(addressIndex >= 0 && addressIndex < noticeIndex);
  assert.ok(noticeIndex < goodsIndex);
});
