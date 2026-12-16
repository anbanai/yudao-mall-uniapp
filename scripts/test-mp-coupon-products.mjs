import assert from 'node:assert/strict';
import { test } from 'node:test';
import { couponProducts } from '../dist/build/mp-weixin/pages/coupon/products.js';

// 在 build:mp-weixin 后直接验发版包，防止源码已更新、微信包仍按全场券展示。
test('微信包「去使用」同时遵守专场排除名单和原价限制', async () => {
  const coupon = {
    status: 1,
    productScope: 1,
    generalProductScope: 3,
    productScopeValues: [11],
    usePrice: 9900,
  };
  const list = [11, 12, 13].map((id) => ({ id, price: 19800, stock: 1 }));
  const api = {
    getSpuPage: async () => ({ code: 0, data: { list, total: list.length } }),
    getSettlementProduct: async (ids) => ({
      code: 0,
      data: ids.split(',').map((spuId) => ({
        spuId,
        skus: [{ price: 19800, inStock: true, promotionPrice: spuId === '12' ? 16800 : null }],
      })),
    }),
  };
  const eligibleIds = async (stackWithPromotion) => {
    const page = await couponProducts(api, { ...coupon, stackWithPromotion }, 1);
    return page.list.map((item) => item.id);
  };
  assert.deepEqual(await eligibleIds(true), [12, 13]);
  assert.deepEqual(await eligibleIds(false), [13]);
});
