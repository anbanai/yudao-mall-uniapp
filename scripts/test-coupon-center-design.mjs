import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from '@vue/compiler-sfc';
import { reactive } from 'vue';

const source = await readFile(new URL('../pages/coupon/list.vue', import.meta.url), 'utf8');
const script = parse(source).descriptor.scriptSetup.content.replace(
  /^\s*import\s+[\s\S]*?\s+from\s+'[^']+';\s*$/gm,
  '',
);

let openPage;
let reachBottom;
let failNext = false;
const requestedPages = [];
const api = {
  async getCouponPage({ pageNo, pageSize, status }) {
    if (pageSize === 1) return { code: 0, data: { total: 2 } };
    requestedPages.push({ pageNo, status });
    if (failNext) {
      failNext = false;
      throw new Error('network unavailable');
    }
    return { code: 0, data: { list: [{ id: pageNo }], total: 2 } };
  },
};
const page = new Function(
  'reactive', 'CouponApi', 'onLoad', 'onReachBottom',
  script + 'return { state, tabMaps, toggleRule };',
)(
  reactive, api,
  (callback) => { openPage = callback; },
  (callback) => { reachBottom = callback; },
);

assert.deepEqual(
  page.tabMaps.map(({ name }) => name),
  ['全部', '已使用', '未使用', '已过期'],
  'coupon center tabs should represent owned coupon states',
);
assert.deepEqual(
  page.tabMaps.map(({ status = null }) => status),
  [null, 2, 1, 3],
  'coupon tabs should query all, used, unused, and expired coupons',
);

for (const [type, status] of [['geted', 1], ['unused', 1], ['used', 2], ['invalid', 3], ['expired', 3], ['all', undefined]]) {
  openPage({ type });
  await new Promise(setImmediate);
  assert.deepEqual(requestedPages.at(-1), { pageNo: 1, status });
}
page.toggleRule(1);
assert.equal(page.state.expandedCouponId, 1);
page.toggleRule(1);
assert.equal(page.state.expandedCouponId, null);

failNext = true;
await reachBottom();
assert.equal(page.state.loadFailed, true);
assert.equal(page.state.loadStatus, 'more');
await reachBottom();
assert.deepEqual(requestedPages.slice(-2).map(({ pageNo }) => pageNo), [2, 2]);
assert.deepEqual(page.state.pagination.list.map(({ id }) => id), [1, 2]);
assert.equal(page.state.loadStatus, 'noMore');
console.log('coupon center state checks passed');
