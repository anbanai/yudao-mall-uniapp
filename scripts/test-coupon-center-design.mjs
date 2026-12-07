import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from '@vue/compiler-sfc';
import { reactive } from 'vue';

const source = await readFile(new URL('../pages/coupon/list.vue', import.meta.url), 'utf8');
const script = parse(source).descriptor.scriptSetup.content.replace(
  /^\s*import\s+[\s\S]*?\s+from\s+'[^']+';\s*$/gm,
  '',
);

const page = new Function(
  'reactive',
  'concat',
  'resetPagination',
  'CouponApi',
  'onLoad',
  'onReachBottom',
  'sheep',
  `${script}\nreturn { state, tabMaps };`,
)(
  reactive,
  (current, next) => [...current, ...next],
  (pagination) => {
    pagination.list = [];
    pagination.total = 0;
    pagination.pageNo = 1;
  },
  {},
  () => {},
  () => {},
  { $router: { go() {} } },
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

console.log('coupon center state checks passed');
