import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compile, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

const renderHelpers = await import(
  '../sheep/components/s-goods-column/goods-list-render.mjs'
).catch(() => null);
assert.ok(renderHelpers, 'goods list render helpers must exist');

const { appendGoodsToColumns, appendUniqueGoods } = renderHelpers;
const first = { id: 1 };
const second = { id: 2 };
const third = { id: 3 };
const fourth = { id: 4 };
const left = [first];
const right = [second];
const leftReference = left;
const rightReference = right;

appendGoodsToColumns(left, right, [third, fourth]);

assert.equal(left, leftReference, 'pagination must keep the left column array');
assert.equal(right, rightReference, 'pagination must keep the right column array');
assert.deepEqual(left, [first, third], 'new even-indexed goods append to the left column');
assert.deepEqual(right, [second, fourth], 'new odd-indexed goods append to the right column');

const snowflakeId = '1937417281934481409';
const existing = [{ id: snowflakeId }];
const existingReference = existing;
const added = appendUniqueGoods(existing, [{ id: snowflakeId }, { id: '1937417281934481410' }]);
assert.equal(existing, existingReference, 'pagination must keep the source list array');
assert.deepEqual(
  added.map((item) => item.id),
  ['1937417281934481410'],
  'deduplication must preserve large string IDs without numeric precision loss',
);
assert.equal(existing.length, 2, 'only unseen goods are appended');

const offerProducts = [{ id: '20' }, { id: 30 }];
renderHelpers.applyProductOffers(offerProducts, [
  { spuId: 20, type: 1, activityId: 5, price: 190 },
  { spuId: 20, type: 3, activityId: 5, price: 250 },
  { spuId: 40, type: 1, activityId: 6, price: 0 },
]);
assert.deepEqual(offerProducts[0].promos, [
  { id: '1-5', title: '秒杀 ¥1.90起' },
  { id: '3-5', title: '拼团 ¥2.50起' },
]);
assert.deepEqual(offerProducts[1].promos, []);

const column = await import('../sheep/components/s-goods-column/goods-column.mjs');
assert.equal(column.getPreSaleDeliveryLabel({ isPreSale: false, deliveryDays: 7 }), '');
assert.equal(column.getPreSaleDeliveryLabel({ isPreSale: true }), '预售');
assert.equal(
  column.getPreSaleDeliveryLabel({ isPreSale: true, deliveryDays: 7 }),
  '预售',
  'product cards should show only the presale status',
);
assert.equal(
  column.getPreSaleDeliveryLabel({ isPreSale: true, deliveryDays: 0 }),
  '预售',
  'invalid delivery periods must not be presented as a commitment',
);
assert.equal(column.getGoodsImageHeight(345), 345, 'unknown dimensions reserve a square image');
assert.equal(
  column.getGoodsImageHeight(345, { w: 600, h: 300 }),
  172.5,
  'known image dimensions reserve their aspect ratio before loading',
);
assert.equal(
  column.getGoodsImageHeight(345, { w: 0, h: 300 }),
  345,
  'invalid image dimensions fall back to a square image',
);

const [listPage, goodsColumn] = await Promise.all([
  readFile(new URL('../pages/goods/list.vue', import.meta.url), 'utf8'),
  readFile(
    new URL('../sheep/components/s-goods-column/s-goods-column.vue', import.meta.url),
    'utf8',
  ),
]);
const shelves = await readFile(
  new URL('../sheep/components/s-goods-shelves/s-goods-shelves.vue', import.meta.url),
  'utf8',
);
assert.doesNotMatch(
  listPage,
  /:lazyLoad="false"/,
  'long product lists must retain native lazy loading to limit image decode pressure',
);
assert.match(
  goodsColumn,
  /lazyLoad:\s*\{[\s\S]*?default:\s*true/,
  'other surfaces must retain lazy image loading by default',
);
assert.match(goodsColumn, /preSaleDeliveryLabel/);
assert.match(
  goodsColumn,
  /class="sm-price-line"[\s\S]*?class="sm-goods-price[\s\S]*?preSaleDeliveryLabel/,
  'three-column cards should keep price on the left and the presale tag on the right',
);
assert.match(
  goodsColumn,
  /class="sm-img-box"[\s\S]*?:lazy-load="lazyLoad"/,
  'three-column cards must retain configurable native image lazy loading',
);
assert.match(shelves, /v-if="layoutType === 'threeCol'"/);

const cards = listPage.split('</su-popup>')[1].split('<uni-load-more')[0];
const render = compile(cards, {
  isCustomElement: (tag) => tag === 'view',
});
for (const [item, soldOut] of [
  [{ stock: 0, isPreSale: true }, true],
  [{ stock: 0 }, true],
  [{ stock: -1 }, true],
  [{ stock: 1, isPreSale: true }, false],
  [{ stock: null }, false],
  [{}, false],
]) {
  const list = [{ id: 1, ...item }];
  for (const layout of ['single', 'left', 'right']) {
    const state = {
      iconStatus: layout === 'single',
      pagination: { list, total: 1 },
      leftGoodsList: layout === 'left' ? list : [],
      rightGoodsList: layout === 'right' ? list : [],
    };
    const app = createSSRApp({ setup: () => ({ state, ...renderHelpers }), render });
    let card;
    app.component('s-goods-column', (props) => {
      card = props;
      return null;
    });
    const html = await renderToString(app);
    assert.equal(card.data.id, 1);
    assert.equal(html.includes('已售罄'), soldOut, `${layout} card with stock ${item.stock}`);
    if (state.iconStatus) {
      assert.equal(card.buttonShow !== false, !soldOut, 'hide buy button only when sold out');
    }
  }
}

console.log('goods list stability checks passed');
