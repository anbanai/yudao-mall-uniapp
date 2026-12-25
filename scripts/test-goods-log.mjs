import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from 'vue/compiler-sfc';
import { reactive } from 'vue';
import { isSoldOut } from '../sheep/components/s-goods-column/goods-list-render.mjs';
import { getCardPrices } from '../sheep/helper/productDetail.mjs';

const source = await readFile(new URL('../pages/user/goods-log.vue', import.meta.url), 'utf8');
const setup = parse(source).descriptor.scriptSetup.content.replace(/^\s*import[^;]+;/gm, '');
const now = Date.parse('2026-12-31T16:05:00Z');
const item = (id, createTime = now) => ({
  id, spuId: id + 100, createTime, stock: 5, specType: false, skus: [{ id: id + 200, stock: 5 }],
});
const page = (list, total = list.length) => ({ code: 0, data: { list, total } });

function mount(fetchPage, add = () => true, quotes = []) {
  const hooks = {};
  const context = {
    reactive, isSoldOut, getCardPrices,
    onLoad: (fn) => (hooks.load = fn),
    onReachBottom: (fn) => (hooks.bottom = fn),
    onShow: (fn) => (hooks.show = fn),
    uni: { pageScrollTo() {} },
    sheep: {
      $platform: {}, $helper: { toast() {} },
      $router: { requireFormalAuth: (fn) => fn() }, $store: () => ({ add }),
    },
    OrderApi: { getSettlementProduct: async () => ({ code: 0, data: quotes }) },
    SpuHistoryApi: { getBrowseHistoryPage: fetchPage },
    Date: class extends Date { static now() { return now; } },
  };
  const bindings = new Function(...Object.keys(context),
    setup + '\nreturn { state, selectRange, addToCart, submitCart };')(...Object.values(context));
  return { ...hooks, ...bindings };
}

test('history query encodes indexed time fields for the HTTP server', async () => {
  const api = await readFile(new URL('../sheep/api/product/history.js', import.meta.url), 'utf8');
  const history = new Function('request', api.replace(/^import[^;]+;/m, '')
    .replace('export default', 'return'))((config) => config);
  const params = { pageNo: 2, pageSize: 10, 'createTime[0]': '2026-12-31 00:00:00', 'createTime[1]': '2027-01-01 23:59:59' };
  const { url } = history.getBrowseHistoryPage(params);
  assert.doesNotMatch(url, /[\[\] ]/);
  const query = new URL(url, 'https://example.com').searchParams;
  for (const [key, value] of Object.entries(params)) assert.equal(query.get(key), String(value));
});

test('the SKU picker starts with a fresh quantity after reopening', () => {
  const view = mount(async () => page([]));
  const tea = { ...item(2), specType: true };
  view.addToCart(tea);
  view.state.goodsInfo.skus[0].goods_num = 4;
  view.state.goodsInfo = null;
  view.addToCart(tea);
  assert.equal(view.state.goodsInfo.skus[0].goods_num ?? 1, 1);
});

test('Beijing midnight and all four inclusive ranges across the year boundary', async () => {
  const calls = [];
  const view = mount(async (params) => { calls.push(params); return page([]); });
  await view.load();
  assert.equal(calls[0]['createTime[0]'], '2027-01-01 00:00:00');
  for (const index of [1, 2, 3]) await view.selectRange(index);
  assert.deepEqual(calls.map((q) => q['createTime[0]']), [
    '2027-01-01 00:00:00', '2026-12-30 00:00:00', '2026-12-26 00:00:00', '2026-12-03 00:00:00',
  ]);
  assert.ok(calls.every((q) => q.pageNo === 1 && q.pageSize === 10));
});

test('an older response cannot replace the new filter, retry resumes at the same page', async () => {
  let resolveOld;
  const calls = [];
  const view = mount(({ pageNo }) => {
    calls.push(pageNo);
    if (calls.length === 1) return new Promise((resolve) => (resolveOld = resolve));
    if (calls.length === 2) return page([item(1)], 3);
    if (calls.length === 3) return { code: 500 };
    return page([item(2), item(3, now - 3600000)], 3);
  });
  const old = view.load();
  await view.selectRange(1);
  resolveOld(page([item(9)]));
  await old;
  await view.bottom();
  await view.bottom();
  await view.bottom();
  assert.deepEqual(calls, [1, 1, 2, 2]);
  assert.deepEqual(view.state.list.map((row) => row.spuId), [101, 102, 103]);
  assert.deepEqual(view.state.list.map((row) => row.dateTitle), ['1月1日', '', '12月31日']);
});

test('direct add submits one SKU once, sold out is inert, multi-spec waits for selection', async () => {
  const cart = [];
  const view = mount(async () => page([]), async (sku) => { cart.push(sku); return true; });
  await Promise.all([view.addToCart(item(1)), view.addToCart(item(1))]);
  await view.addToCart({ ...item(2), stock: 0 });
  await view.addToCart({ ...item(3), specType: true, spuName: '绿茶' });
  assert.deepEqual(cart, [{ id: 201, goods_num: 1 }]);
  assert.equal(view.state.goodsInfo.name, '绿茶');
  await view.submitCart({ id: 203, stock: 5, goods_num: 2 });
  assert.deepEqual(cart[1], { id: 203, goods_num: 2 });
  assert.equal(view.state.goodsInfo, null);
});

test('报价已售罄时禁用足迹加购，即使初始商品库存充足', async () => {
  const added = [];
  const view = mount(async () => page([item(1)]), (sku) => added.push(sku), [
    { spuId: 101, skus: [{ id: 201, price: 9900, inStock: false }] },
  ]);
  await view.load();
  await new Promise(setImmediate); // 等待分页完成后异步返回的报价
  const [row] = view.state.list;
  assert.equal(row.soldOut, true);
  await view.addToCart(row);
  assert.deepEqual(added, []);
});
