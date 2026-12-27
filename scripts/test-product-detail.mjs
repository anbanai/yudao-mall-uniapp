import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  getGoodsDisplayPrice,
  getActivityPriceRange,
  getCardPrices,
  getGoodsPriceRange,
  getSkuMemberPrice,
  getPointExchangeStatus,
  getPreSaleLabel,
  getRedeemedCount,
  getRemainingStock,
} from '../sheep/helper/productDetail.mjs';

assert.equal(getRemainingStock({}, { stock: 12 }), 12);
assert.equal(getRemainingStock({ id: 4, stock: 3 }, { stock: 12 }), 3);
assert.equal(getSkuMemberPrice({ price: 23900, memberPrice: 22900 }), 22900);
assert.equal(getSkuMemberPrice({ price: 23900, promotionType: 4, promotionPrice: 10000 }), 0);
assert.equal(getSkuMemberPrice({ price: 23900 }), 0);
const product = { price: 4800 };
let selectedSku = {};
let settlementSku = {};
assert.deepEqual(getGoodsDisplayPrice(selectedSku, settlementSku, product), {
  label: '正常价格',
  price: 4800,
});
selectedSku = { id: 4, price: 5200, promotionPrice: 4500 };
settlementSku = selectedSku;
assert.deepEqual(getGoodsDisplayPrice(selectedSku, settlementSku, product), {
  label: '活动价',
  price: 4500,
  originalPrice: 5200,
});
selectedSku = { id: 6, price: 5200 };
settlementSku = { id: 6, price: 5200, promotionPrice: 4300, promotionType: 6 };
assert.deepEqual(getGoodsDisplayPrice(selectedSku, settlementSku, product), {
  label: '会员价',
  price: 4300,
  originalPrice: 5200,
});
assert.deepEqual(getGoodsDisplayPrice(selectedSku, settlementSku, product, false), { label: '正常价格', price: 5200 });
selectedSku = { id: 5, price: 3900 };
settlementSku = selectedSku;
assert.deepEqual(getGoodsDisplayPrice(selectedSku, settlementSku, product), {
  label: '正常价格',
  price: 3900,
});
selectedSku = { id: 7, price: 5200, memberPrice: 4100 };
assert.deepEqual(getGoodsDisplayPrice(selectedSku, selectedSku, product, true), {
  label: '会员价',
  price: 4100,
  originalPrice: 5200,
});
assert.deepEqual(getGoodsDisplayPrice(selectedSku, selectedSku, product, false), {
  label: '正常价格',
  price: 5200,
});
assert.deepEqual(
  getGoodsPriceRange({
    skus: [
      { price: 4800, memberPrice: 4500, stock: 2 },
      { price: 5200, memberPrice: 4900, stock: 1 },
      { price: 6000, memberPrice: 5500, stock: 0 },
    ],
  }),
  { min: 4800, max: 5200 },
);
assert.deepEqual(
  getGoodsPriceRange(
    {
      skus: [
        { price: 4800, memberPrice: 4500, stock: 2 },
        { price: 5200, memberPrice: 4900, stock: 1 },
      ],
    },
    true,
  ),
  { min: 4500, max: 4900 },
);
assert.deepEqual(
  getGoodsPriceRange(
    {
      skus: [
        { price: 5200, promotionPrice: 4300, promotionType: 6, stock: 2 },
        { price: 6000, promotionPrice: 0, promotionType: 0, stock: 1 },
      ],
    },
    true,
  ),
  { min: 4300, max: 4300 },
);
assert.equal(getRedeemedCount({ totalStock: 20, stock: 7 }), 13);
assert.equal(getRedeemedCount({ totalStock: 4, stock: 8 }), 0);
const saleSkus = [
  { id: 1, stock: 2, price: 1000, promotionType: 4, promotionPrice: 800 },
  { id: 2, stock: 1, price: 1200, promotionType: 4, promotionPrice: 900 },
  { id: 3, stock: 1, price: 1000, promotionType: 6, promotionPrice: 700 },
  { id: 4, stock: 0, price: 100, promotionType: 4, promotionPrice: 50 },
];
assert.deepEqual(getActivityPriceRange({ skus: saleSkus }), { min: 800, max: 900 });
assert.deepEqual(getActivityPriceRange({}, saleSkus[1]), { min: 900, max: 900 });
assert.equal(getActivityPriceRange({}, saleSkus[2]), null);
const overlap = { id: 5, price: 1200, activityPrice: 1000, memberPrice: 800,
  promotionType: 6, promotionPrice: 800, stock: 2, inStock: true };
assert.deepEqual(getActivityPriceRange({}, overlap), { min: 1000, max: 1000 });
assert.equal(getSkuMemberPrice(overlap), 800);
assert.deepEqual(getCardPrices([overlap, { ...overlap, activityPrice: 300, memberPrice: 200, inStock: false }]),
  { regularPrice: 1200, activityPrice: 1000, memberPrice: 800 });
assert.deepEqual(getCardPrices(saleSkus.slice(0, 3)), { regularPrice: 1000, activityPrice: 800, memberPrice: 700 });
assert.deepEqual(getCardPrices([
  { price: 500, inStock: false },
  { price: 2000, memberPrice: 1800, inStock: true },
]), { regularPrice: 2000, activityPrice: 0, memberPrice: 1800 });
assert.equal(getPreSaleLabel({ isPreSale: true, deliveryDays: 5 }), '预售 · 付款后5天内发货');
assert.equal(getPreSaleLabel({ isPreSale: false, deliveryDays: 5 }), '');
assert.deepEqual(getPointExchangeStatus(99, 50, 2), {
  available: 99,
  required: 100,
  shortfall: 1,
  canExchange: false,
});
assert.equal(getPointExchangeStatus(100, 50, 2).canExchange, true);

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [
  goodsPage,
  tabbar,
  selector,
  orderConfirm,
  goodsList,
  userPage,
  goodsColumn,
  skuSelector,
] = await Promise.all([
  read('pages/goods/components/product-detail.vue'),
  read('pages/goods/components/detail/detail-tabbar.vue'),
  read('pages/goods/components/s-select-seckill-sku.vue'),
  read('pages/order/confirm.vue'),
  read('pages/goods/list.vue'),
  read('pages/index/user.vue'),
  read('sheep/components/s-goods-column/s-goods-column.vue'),
  read('sheep/components/s-select-sku/s-select-sku.vue'),
]);

const goodsTemplate = goodsPage.split('</template>')[0];
assert.match(goodsPage, /sheep\.\$url\.thumb\(state\.goodsInfo\.merchantLogoUrl\)/);
assert.match(goodsPage, /@error="logoFailed = true"/);
assert.match(goodsPage, /<uni-icons v-else type="shop"/);
assert.doesNotMatch(goodsPage, /merchantDescription|merchantIntro|supplier-intro|supplier-toggle/);
const cardTemplate = goodsColumn.split('<script')[0];
assert.doesNotMatch(goodsTemplate, /stock-summary|已售(?!罄)|已兑换|销量/);
assert.doesNotMatch(cardTemplate, /formatSales\(|formatStock\(|data\.(?:salesCount|stock)\b/);
assert.match(goodsList, /sort: 'salesCount'/);
assert.doesNotMatch(skuSelector, /formatStock\(/);
assert.match(skuSelector, /已售罄/);
assert.match(skuSelector, /v-if="pointMode"[^>]*>剩余库存 {{ exchangeStock }}/);
assert.match(goodsPage, /<s-select-sku[\s\S]*?:member="isLogin"/);
assert.match(
  skuSelector,
  /getGoodsDisplayPrice\(state\.selectedSku, state\.selectedSku, props\.goodsInfo, props\.member\)/,
);
assert.match(
  goodsPage,
  /function onSkuChange\(e\)\s*\{\s*state\.selectedSku = e;\s*state\.settlementSku = e;/,
);
assert.match(goodsPage, /AddressApi\.getAddressList\(\)/);
assert.match(goodsPage, /addressInfo: state\.deliveryAddress/);
assert.match(goodsPage, /:point-mode="pointMode"/);
assert.match(goodsPage, /:exchange-stock="remainingStock"/);
assert.match(tabbar, /cicon-home-o/);
assert.match(tabbar, /cicon-cart-o/);
assert.match(selector, /pointShortfall/);
assert.match(selector, /:disabled="isBuyDisabled"/);
assert.match(
  orderConfirm,
  /addressState\.value\.addressInfo = state\.orderPayload\.addressInfo \|\| \{\}/,
);
assert.match(orderConfirm, /addressId: addressState\.value\.addressInfo\.id/);
assert.match(goodsList, /memberShop: state\.memberShop \|\| undefined/);
assert.match(goodsList, /state\.memberShop = options\.memberShop === 'true'/);
assert.match(userPage, /key: 'member-shop', title: '会员商城'/);
assert.match(goodsColumn, /data\.memberPrice/);

console.log('product detail checks passed');
