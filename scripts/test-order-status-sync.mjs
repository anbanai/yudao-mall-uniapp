import assert from 'node:assert/strict';
import { compile, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { runInNewContext } from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const orderMenu = await import('../sheep/helper/orderMenu.mjs').catch(() => null);
const orderStatus = await import('../sheep/helper/orderStatus.mjs').catch(() => null);

assert.ok(orderMenu, 'order menu mapping must be available as a testable module');
assert.ok(orderStatus, 'order status synchronization helpers must be available');

const reviewable = { id: 1, afterSaleStatus: 0, commentStatus: false, subOrderId: 11 };
const applying = { id: 2, afterSaleStatus: 10, commentStatus: false, subOrderId: 22 };
const refunded = { id: 3, afterSaleStatus: 20, commentStatus: false };
const reviewed = { id: 4, afterSaleStatus: 0, commentStatus: true };
const mixedOrder = {
  status: 30,
  commentStatus: false,
  deliveryType: 1,
  items: [reviewable, applying, refunded, reviewed],
  subOrders: [{ id: 11, logisticsNo: 'normal' }, { id: 22, logisticsNo: 'after-sale' }],
};
assert.deepEqual(orderStatus.commentableOrderItems(mixedOrder), [reviewable]);
assert.deepEqual(orderStatus.commentableOrderItems({ ...mixedOrder, status: 20 }), []);
assert.deepEqual(orderStatus.commentableOrderItems({ ...mixedOrder, items: [applying, refunded] }), []);
assert.deepEqual(orderStatus.orderAfterSaleTracking(mixedOrder), { subOrderId: 22 });
assert.equal(orderStatus.orderAfterSaleTracking({ ...mixedOrder, subOrders: [] }), null);
assert.deepEqual(orderStatus.orderAfterSaleTracking({
  ...mixedOrder, items: [refunded], subOrders: [], logisticsNo: 'legacy',
}), { subOrderId: null });

const now = Date.UTC(2026, 11, 11, 8);
assert.equal(typeof orderStatus.paymentCountdownText, 'function', '订单列表需要支付倒计时');
const unpaid = { status: 0, payExpireTime: now + 3601000 };
assert.equal(orderStatus.remainingPaymentSeconds(unpaid, now), 3601);
assert.equal(orderStatus.paymentCountdownText(3601), '剩余支付时间 01:00:01');
assert.equal(orderStatus.remainingPaymentSeconds(unpaid, now + 3600999), 1);
assert.equal(orderStatus.paymentCountdownText(1), '剩余支付时间 00:00:01');
assert.equal(orderStatus.remainingPaymentSeconds(unpaid, unpaid.payExpireTime), 0);
assert.equal(orderStatus.paymentCountdownText(0), '支付已超时');
assert.equal(orderStatus.paymentCountdownText(1769, true), '剩余付款时间29:29');
assert.equal(orderStatus.paymentCountdownText(3601, true), '剩余付款时间01:00:01');
assert.equal(orderStatus.remainingPaymentSeconds({ ...unpaid, status: 10 }, now), null);
for (const payExpireTime of [null, undefined, 0, 'invalid']) {
  assert.equal(orderStatus.remainingPaymentSeconds({ status: 0, payExpireTime }, now), null);
}

for (const [status, items, label] of [
  [10, [{ afterSaleStatus: 10 }], '售后中'],
  [10, [{ afterSaleStatus: 10 }, { afterSaleStatus: 0 }], ''],
  [10, [{ afterSaleStatus: 0 }], ''],
  [40, [{ afterSaleStatus: 20 }], '已退款'],
  [30, [{ afterSaleStatus: 30 }], '已换货'],
  [10, [{ afterSaleStatus: 20 }, { subOrderId: 1, subOrderStatus: 20 }], '部分已发货'],
]) {
  assert.equal(orderStatus.orderAfterSaleLabel(status, items), label);
}

const listPage = await readFile(resolve(projectRoot, 'pages/order/list.vue'), 'utf8');
const priceLine = listPage.match(/<view class="list-line">[\s\S]*?<\/view>/)[0];
const renderLine = compile(priceLine, { isCustomElement: () => true });
for (const [item, label] of [[applying, '售后中'], [refunded, '已退款']]) {
  const html = await renderToString(createSSRApp({
    setup: () => ({
      order: { id: 1, singleItem: true, preSaleDays: 7 }, item: { ...item, price: 4800, count: 1 },
      index: 0, secondsLeft: {}, fen2yuan: (price) => price / 100,
    }),
    render: renderLine,
  }));
  assert.ok(html.includes(label));
  assert.match(html, /预售 · 付款后7天内发货/);
  assert.doesNotMatch(html, /无理由退[货款]/, '我的订单不应逐件展示退货服务标签');
}

const pendingShipment = orderMenu.ORDER_MENU.find((item) => item.title === '待发货');
assert.deepEqual(pendingShipment, {
  title: '待发货',
  value: 2,
  icon: '/static/img/shop/order/no_send.png',
  path: '/pages/order/list',
  type: 'nosend',
  count: 'undeliveredCount',
});

const memberCenter = await readFile(resolve(projectRoot, 'pages/index/user.vue'), 'utf8');
const shortcutsSource = memberCenter.match(/const defaultShortcuts = (\[[\s\S]*?\n  \];)/)[1]
  .replace(/^const defaultShortcuts = /, '')
  .replace(/;$/, '');
const shortcuts = runInNewContext(shortcutsSource, {
  memberCenterAsset: (file) => file,
});
const orderPanelStart = memberCenter.indexOf('<view class="orders-panel">');
const orderPanelEnd = memberCenter.indexOf('<view v-if="shortcutSections.app.length"', orderPanelStart);
const orderPanel = memberCenter.slice(orderPanelStart, orderPanelEnd).trim();
const render = compile(orderPanel, { isCustomElement: () => true });
const orderShortcuts = shortcuts.filter((item) => item.section === 'order');
const orderCount = { unpaidCount: 1, undeliveredCount: 7, deliveredCount: 3, uncommentedCount: 0, afterSaleCount: 4 };
for (const isFormalLogin of [true, false]) {
  const html = await renderToString(createSSRApp({
    setup: () => ({ orderShortcuts, userStore: { numData: { orderCount } }, isFormalLogin, openOrderShortcut() {} }),
    render,
  }));
  const badges = [...html.matchAll(/<uni-badge[^>]* text="(\d+)"/g)].map(([, count]) => Number(count));
  assert.deepEqual(badges, isFormalLogin ? [1, 7, 3, 0, 4] : [0, 0, 0, 0, 0],
    '会员中心应向各订单入口传入当前账号的对应角标数量');
}

const normalized = orderStatus.normalizeOrderCount({
  allCount: 8,
  unpaidCount: 2,
  undeliveredCount: 1,
});
assert.deepEqual(normalized, {
  allCount: 8,
  unpaidCount: 2,
  undeliveredCount: 1,
  deliveredCount: 0,
  uncommentedCount: 0,
  afterSaleCount: 0,
});

const applied = [];
const requests = [];
const refresh = orderStatus.createOrderCountRefresher({
  fetchOrderCount: () => new Promise((resolve) => requests.push(resolve)),
  applyOrderCount: (value) => applied.push(value),
});
const first = refresh();
const second = refresh();
requests[1]({ code: 0, data: { deliveredCount: 2 } });
assert.deepEqual(await second, { ok: true });
requests[0]({ code: 0, data: { deliveredCount: 99 } });
assert.deepEqual(await first, { stale: true });
assert.equal(applied.length, 1);
assert.equal(applied[0].deliveredCount, 2);

const userStoreSource = await readFile(resolve(projectRoot, 'sheep/store/user.js'), 'utf8');
assert.match(userStoreSource, /refreshOrderCount/);
assert.match(userStoreSource, /normalizeOrderCount/);

for (const file of [
  'pages/order/list.vue',
  'pages/order/detail.vue',
  'pages/order/aftersale/apply.vue',
  'pages/order/aftersale/list.vue',
  'pages/order/aftersale/detail.vue',
  'pages/order/aftersale/return-delivery.vue',
  'pages/goods/comment/add.vue',
  'pages/pay/result.vue',
]) {
  const source = await readFile(resolve(projectRoot, file), 'utf8');
  assert.match(
    source,
    /refreshOrderCount\(/,
    `${file} must refresh order counts after state changes`,
  );
}

console.log('order status synchronization checks passed');
