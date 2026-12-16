import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from '@vue/compiler-sfc';
import { compile, computed, createSSRApp, reactive } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { couponProductRange, couponProducts } from '../pages/coupon/products.mjs';

const products = [{ id: 1 }, { id: 11 }, { id: 12, stock: 0 }, { id: 13 }];
const api = {
  getSpuListByIds: async () => ({ code: 0, data: products }),
  getSpuPage: async ({ pageNo, pageSize }) => ({
    code: 0,
    data: { list: products.slice((pageNo - 1) * pageSize, pageNo * pageSize), total: products.length },
  }),
};
const general = { productScope: 1, status: 1, productScopeValues: ['11', 11, 12, 13] };

async function loadCouponPage(name) {
  const source = await readFile(new URL(`../pages/coupon/${name}.vue`, import.meta.url), 'utf8');
  const { descriptor } = parse(source);
  const script = descriptor.scriptSetup.content.replace(/^\s*import\s+[\s\S]*?\s+from\s+'[^']+';\s*$/gm, '');
  const render = compile(descriptor.template.content, { isCustomElement: () => true });
  return (deps, bindings) => {
    const setup = new Function(...Object.keys(deps), script + `return { ${bindings} };`);
    const page = setup(...Object.values(deps));
    return {
      ...page,
      render: () => renderToString(createSSRApp({ setup: () => ({ ...deps, ...page }), render })),
    };
  };
}

test('coupon detail labels the selected goods as eligible or excluded before use', async () => {
  const createPage = await loadCouponPage('detail');
  for (const [mode, label] of [[2, '指定商品可用'], [3, '指定商品不可用']]) {
    const deps = {
      couponProductRange, reactive, computed, onLoad() {}, onReachBottom() {},
      fen2yuan: () => '0', parseCouponDetailEntry: () => ({ couponId: 9 }),
      sheep: {
        $url: { static: () => '', cdn: () => '' }, $helper: { timeFormat: () => '' },
        $platform: { share: { getShareInfo: () => ({}) } },
      },
      CouponApi: { getCoupon: async () => ({ code: 0, data: { ...general, id: 9, generalProductScope: mode, productScopeValues: [11] } }) },
      SpuApi: { getSpuListByIds: async (ids) => ({ code: 0, data: [{ id: Number(ids), name: '春茶' }] }) },
    };
    const page = createPage(deps, 'state, loadCouponDetail, shareInfo, requiresLogin, canClaimTemplate, productRange, handleCouponAction');
    await page.loadCouponDetail({ couponId: 9 });
    const html = await page.render();
    assert.ok(html.includes(label));
    assert.ok(!html.includes('全场通用'));
    assert.deepEqual(page.state.pagination.list.map((p) => p.id), [11]);
    if (mode === 3) assert.ok(html.includes('春茶'));
  }
});

test('the wallet explains exclusions and skips a fully excluded first page on use', async () => {
  const createPage = await loadCouponPage('list');
  const excluded = Array.from({ length: 12 }, (_, i) => i + 1);
  const coupon = {
    ...general, id: 9, name: '老客礼遇券', discountType: 1, discountPrice: 1000,
    generalProductScope: 3, productScopeValues: excluded,
  };
  const requests = [];
  const page = createPage({
    couponProductRange, couponProducts, reactive, onLoad() {}, onReachBottom() {},
    fen2yuanSimple: (value) => value / 100,
    CouponApi: { getCoupon: async () => ({ code: 0, data: coupon }) },
    SpuApi: {
      getSpuPage: async ({ pageNo }) => {
        requests.push(pageNo);
        const list = pageNo === 1 ? excluded.map((id) => ({ id })) : [{ id: 13 }];
        return { code: 0, data: { list, total: 13 } };
      },
    },
  }, 'state, tabMaps, loadCoupons, toggleRule, amountStyle, couponValue, fallbackDescription, loadMore');
  page.state.couponId = coupon.id;
  await page.loadCoupons(true);
  page.toggleRule(coupon.id);
  assert.match(await page.render(), /指定商品不可用/);
  assert.deepEqual(requests, [1, 2]);
  assert.deepEqual(page.state.products, [{ id: 13 }]);
  assert.equal(page.state.loadStatus, 'noMore');
});

test('general coupon includes only selected, in-stock SPUs and paginates by unique IDs', async () => {
  const coupon = { ...general, generalProductScope: 2 };
  assert.deepEqual(await couponProducts(api, coupon, 1, 2), { list: [{ id: 11 }], more: true });
  assert.deepEqual(await couponProducts(api, coupon, 2, 2), { list: [{ id: 13 }], more: false });
});

test('general coupon excludes entire pages without losing later eligible products', async () => {
  const coupon = { ...general, generalProductScope: 3, productScopeValues: [1, '11'] };
  assert.deepEqual(await couponProducts(api, coupon, 1, 2), { list: [], more: true });
  assert.deepEqual(await couponProducts(api, coupon, 2, 2), { list: [{ id: 13 }], more: false });
});

test('old and unrestricted general coupons ignore stale IDs, invalid restrictions do not show all goods', async () => {
  for (const generalProductScope of [undefined, 1]) {
    assert.deepEqual((await couponProducts(api, { ...general, generalProductScope }, 1)).list,
      [{ id: 1 }, { id: 11 }, { id: 13 }]);
  }
  for (const generalProductScope of [2, 3, 9]) {
    const coupon = { status: 1, productScope: 1, generalProductScope };
    assert.deepEqual(await couponProducts(api, coupon, 1), { list: [], more: false });
  }
});
