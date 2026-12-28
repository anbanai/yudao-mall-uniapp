import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { afterSaleCandidates, reorderItems } from '../sheep/helper/orderStatus.mjs';
import { createExpressTrackLoader, shipmentStatus } from '../sheep/helper/orderLogistics.mjs';
import { couponProducts } from '../pages/coupon/products.mjs';

test('only eligible order items can enter after-sales, and repurchase uses the original SKUs', () => {
  const items = [0, 10, 20].map((afterSaleStatus, id) => ({ id, skuId: id + 1, count: 2, afterSaleStatus }));
  for (const status of [0, 40]) assert.deepEqual(afterSaleCandidates({ status, items }), []);
  for (const status of [10, 20, 30]) assert.deepEqual(afterSaleCandidates({ status, items }), [items[0]]);
  assert.deepEqual(reorderItems({ type: 0, items }), [1, 2, 3].map((skuId) => ({ skuId, count: 2 })));
  assert.deepEqual(reorderItems({ type: 4, items }), []);
  assert.deepEqual(reorderItems({ type: 0, items: [{}] }), []);
});

test('after-sale entry respects server eligibility and expires at the exact deadline', () => {
  const item = { afterSaleStatus: 0, canApplyAfterSale: false };
  const order = { status: 30, items: [item], afterSaleExpireTime: 1200 };
  assert.deepEqual(afterSaleCandidates(order, 1199), []);
  item.canApplyAfterSale = true;
  assert.deepEqual(afterSaleCandidates(order, 1199), [item]);
  assert.deepEqual(afterSaleCandidates(order, 1200), []);
  item.afterSaleStatus = 20;
  assert.deepEqual(afterSaleCandidates(order, 1199), []);
});

test('carrier events are authoritative only for explicit states', () => {
  const parcel = { logisticsNo: 'SF100' };
  assert.equal(shipmentStatus({}, []), '暂无发货信息');
  assert.equal(shipmentStatus(parcel, []), '已发货');
  assert.equal(shipmentStatus(parcel, [{ content: '【运输中】请及时签收' }]), '已发货');
  assert.equal(shipmentStatus(parcel, [{ content: '已揽收' }]), '已揽收');
  assert.equal(shipmentStatus(parcel, [{ content: '【已签收】门卫代收' }]), '已签收');
});

test('coupon scope matches checkout, including category and availability filtering', async () => {
  const items = [{ id: 1, categoryId: 11 }, { id: 2, categoryId: 12 }, { id: 3, categoryId: 11, stock: 0 }];
  const api = {
    getSpuPage: async (query) => {
      assert.equal(query.pageNo, 1);
      if (query.categoryIds) assert.equal(query.categoryIds, '11');
      return { code: 0, data: { list: items, total: 3 } };
    },
    getSpuListByIds: async (query) => {
      assert.equal(query, '2');
      return { code: 0, data: items };
    },
  };
  const all = { status: 1, productScope: 1 };
  assert.deepEqual((await couponProducts(api, all, 1)).list, items.slice(0, 2));
  const category = { ...all, productScope: 3, productScopeValues: [11] };
  assert.deepEqual(await couponProducts(api, category, 1), { list: [items[0]], more: false });
  const specific = { ...all, productScope: 2, productScopeValues: [2, 2, 1] };
  assert.deepEqual(await couponProducts(api, specific, 1, 1), { list: [items[1]], more: true });
  for (const invalid of [{ status: 3 }, { productScope: 2 }, { productScope: 3 }, { productScope: 99 }, { couponType: 2 }]) {
    assert.deepEqual(await couponProducts({}, { ...all, ...invalid }, 1), { list: [], more: false });
  }
  await assert.rejects(couponProducts({ getSpuPage: async () => ({ code: 500 }) }, all, 1));
});

test('single group has no duplicate heading, multiple groups keep their filter', () => {
  const page = readFileSync(new URL('../pages/goods/group-list.vue', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /selectedGroupNames/);
  assert.match(page, /v-if="state.configuredGroupIds.length > 1" class="group-filter"/);
  assert.match(page, /@tap="openFilter"/);
});

test('a chronological carrier response displays the latest event first', async () => {
  const data = [{ time: 1, content: '已揽收' }, { time: 2, content: '已签收' }];
  const load = createExpressTrackLoader({
    getOrderExpressTrackList: async () => ({ code: 0, data }),
    onStateChange() {},
  });
  const { tracks } = await load(1);
  assert.equal(shipmentStatus({}, tracks), '已签收');
  assert.equal(data[0].content, '已揽收');
});

test('newcomer template never falls back to ordinary claim when qualification is missing', async () => {
  const source = readFileSync(new URL('../pages/coupon/detail.vue', import.meta.url), 'utf8');
  const state = { id: 9, coupon: { newcomerOnly: true, canTake: true }, newcomer: null };
  const calls = [];
  const getCoupon = new Function('state', 'CouponApi', 'sheep', 'uni',
    source.slice(source.indexOf('  async function getCoupon()'), source.indexOf('  function handleCouponAction')) +
      'return getCoupon;')(
    state,
    { takeNewcomerCoupon(id) { calls.push(id); return { code: 0, data: { reasonCode: 'CLAIMED' } }; } },
    { $router: { requireFormalAuth: (fn) => fn() } },
    { showToast() {} },
  );
  await getCoupon();
  assert.deepEqual(calls, [9]);
  assert.equal(state.coupon.canTake, false);
});

test('a group that is still forming cannot enter the after-sale application', () => {
  const order = { type: 3, status: 10, combinationStatus: 0, items: [{ id: 8, afterSaleStatus: 0 }] };
  assert.deepEqual(afterSaleCandidates(order), []);
  assert.deepEqual(afterSaleCandidates({ ...order, combinationStatus: 1 }), order.items);
});

test('buy again restores the full order when the pending shipment tab only returns part of it', async () => {
  const { loadReorderItems } = await import('../sheep/helper/orderStatus.mjs');
  const first = { skuId: 9, count: 2 };
  const second = { skuId: 15, count: 1 };
  const row = { id: 19, type: 0, productCount: 3, items: [first] };
  const full = { ...row, items: [first, second] };
  assert.deepEqual(await loadReorderItems(full, () => assert.fail('unnecessary detail request')), full.items);
  assert.deepEqual(await loadReorderItems(row, async (id) => {
    assert.equal(id, row.id);
    return { code: 0, data: full };
  }), full.items);
  for (const data of [null, row, { ...full, id: 99 }, { ...full, type: 3 }]) {
    assert.deepEqual(await loadReorderItems(row, async () => ({ code: 0, data })), []);
  }
  assert.deepEqual(await loadReorderItems(row, async () => ({ code: 500 })), []);
});
