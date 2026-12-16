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

test('仅原价券先排除指定商品，再按有货规格过滤活动价、会员价并显示可用的最低价', async () => {
  const coupon = {
    ...general,
    generalProductScope: 3,
    productScopeValues: ['1'],
    stackWithPromotion: false,
    usePrice: 9900,
  };
  const list = [1, 2, 3, 4, 5].map((id) => ({ id, price: 5000, stock: 2 }));
  const regular = { price: 8000, inStock: true };
  const special = { price: 5000, inStock: true, activityPrice: 4000, promotionPrice: 4000 };
  const batches = [];
  const spuApi = {
    getSpuPage: async () => ({ code: 0, data: { list, total: list.length } }),
    getSettlementProduct: async (ids) => {
      batches.push(ids);
      return {
        code: 0,
        data: [
          { spuId: '4', skus: [special, { ...regular, price: 9000 }, regular] },
          { spuId: 3, skus: [{ ...regular, memberPrice: 6000, promotionPrice: 6000 }] },
          { spuId: 2, skus: [special, { ...regular, inStock: false }] },
          { spuId: 5, skus: [{ price: 0, inStock: true }] },
        ],
      };
    },
  };
  const result = await couponProducts(spuApi, coupon, 1);
  assert.deepEqual(result.list, [{ id: 4, price: 8000, stock: 2 }], '可凑单的原价规格应保留');
  assert.deepEqual(batches, ['2,3,4,5']);
  assert.match(couponProductRange(coupon).label, /原价/);
  const stackable = await couponProducts(spuApi, { ...coupon, stackWithPromotion: true }, 1);
  assert.deepEqual(stackable.list, list.slice(1));
  assert.equal(batches.length, 1, '允许叠加时无需请求活动价');
});

test('仅原价券排除单件即享满减的商品，保留未达活动门槛和仅包邮的商品', async () => {
  const coupon = {
    status: 1,
    productScope: 2,
    productScopeValues: [1, 2, 3, 4],
    stackWithPromotion: false,
  };
  const list = [1, 2, 3, 4].map((id) => ({ id, price: 19800 }));
  const quote = (spuId, conditionType, ...rules) => ({
    spuId,
    skus: [{ price: 19800, inStock: true }],
    rewardActivity: { conditionType, rules },
  });
  const spuApi = {
    getSpuListByIds: async () => ({ code: 0, data: list }),
    getSettlementProduct: async () => ({
      code: 0,
      data: [
        quote(1, 10, { limit: 19800, discountPrice: 1000 }),
        quote(2, 20, { limit: 2, discountPrice: 1000 }),
        quote(
          3,
          10,
          { limit: 5000, discountPrice: 200 },
          { limit: 9900, discountPrice: 0, freeDelivery: true },
        ),
        quote(4, 20, { limit: 1, discountPrice: 500 }),
      ],
    }),
  };
  assert.deepEqual(
    (await couponProducts(spuApi, coupon, 1)).list.map((item) => item.id),
    [2, 3],
  );
});

test('仅原价券缺少报价、库存或售价时提示重试，不误报为没有适用商品', async () => {
  const coupon = {
    ...general,
    generalProductScope: 2,
    productScopeValues: [11],
    stackWithPromotion: false,
  };
  for (const data of [
    [],
    [{ spuId: 11, skus: [{ price: 19800 }] }],
    [{ spuId: 11, skus: [{ inStock: true }] }],
  ]) {
    const spuApi = { ...api, getSettlementProduct: async () => ({ code: 0, data }) };
    await assert.rejects(couponProducts(spuApi, coupon, 1), /价格信息不完整/);
  }
});

test('仅原价品类券只核对匹配分类的有货商品，整页不可用时返回空列表', async () => {
  const coupon = { status: 1, productScope: 3, productScopeValues: [6], stackWithPromotion: false };
  const list = [
    { id: 1, categoryId: 6, stock: 0 },
    { id: 2, categoryId: 7, stock: 8 },
    { id: 3, categoryId: 6, stock: 1 },
  ];
  const batches = [];
  const spuApi = {
    getSpuPage: async () => ({ code: 0, data: { list, total: 3 } }),
    getSettlementProduct: async (ids) => {
      batches.push(ids);
      return {
        code: 0,
        data: [{ spuId: 3, skus: [{ inStock: true, price: 19800, promotionPrice: 0 }] }],
      };
    },
  };
  assert.deepEqual(await couponProducts(spuApi, coupon, 1), { list: [], more: false });
  assert.deepEqual(batches, ['3']);
});

test('原价券整页无可用商品时继续翻页，价格查询失败时不展示未校验商品且可原页重试', async () => {
  const createPage = await loadCouponPage('list');
  const coupon = { id: 9, status: 1, productScope: 1, stackWithPromotion: false };
  const pages = [];
  const page = createPage(
    {
      couponProducts,
      reactive,
      onLoad() {},
      onReachBottom() {},
      CouponApi: { getCoupon: async () => ({ code: 0, data: coupon }) },
      SpuApi: {
        getSpuPage: async ({ pageNo, pageSize }) => {
          pages.push(pageNo);
          const list =
            pageNo === 1
              ? Array.from({ length: pageSize }, (_, i) => ({ id: i + 1 }))
              : [{ id: 13 }];
          return { code: 0, data: { list, total: 13 } };
        },
        getSettlementProduct: async (ids) => {
          if (pages.length === 2) return { code: 500 };
          return {
            code: 0,
            data: ids.split(',').map((spuId) => ({
              spuId,
              skus: [
                { price: 22800, inStock: true, promotionPrice: spuId === '13' ? null : 19800 },
              ],
            })),
          };
        },
      },
    },
    'state, loadCoupons, loadMore',
  );
  page.state.couponId = coupon.id;
  await page.loadCoupons(true);
  assert.deepEqual(page.state.products, []);
  assert.equal(page.state.productError, true);
  await page.loadMore();
  assert.deepEqual(pages, [1, 2, 2]);
  assert.deepEqual(
    page.state.products.map((item) => item.id),
    [13],
  );
  assert.equal(page.state.productError, false);
  assert.equal(page.state.loadStatus, 'noMore');
});
