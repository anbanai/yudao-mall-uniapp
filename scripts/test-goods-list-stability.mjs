import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compile, createSSRApp } from 'vue';
import { parse } from 'vue/compiler-sfc';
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
const mask = await readFile(
  new URL('../sheep/scss/style/_sold-out.scss', import.meta.url),
  'utf8',
);
// Compile the actual image subtrees, including custom layouts that bypass s-goods-column.
function compileImage(source, className) {
  const { descriptor, errors } = parse(source);
  assert.deepEqual(errors, []);
  function findBox(node) {
    if (node.tag === 'view' && node.props.some((prop) =>
      prop.name === 'class' && prop.value?.content.split(' ').includes(className),
    )) return node;
    for (const child of node.children ?? []) {
      const match = findBox(child);
      if (match) return match;
    }
  }
  const box = findBox(descriptor.template.ast);
  assert.ok(box, `missing image container: ${className}`);
  return compile(box.loc.source, {
    isCustomElement: (tag) => ['view', 'image', 'text'].includes(tag),
  });
}
const imageRenders = new Map();
for (const size of ['xs', 'sm', 'md', 'lg', 'sl']) {
  imageRenders.set(size, compileImage(goodsColumn, `${size}-img-box`));
}
imageRenders.set('md-fixed', imageRenders.get('md'));
for (const [file, className] of [
  ['pages/index/components/category-section.vue', 'product-image-box'],
  ['pages/index/components/first-two.vue', 'goods-img'],
  ['pages/coupon/detail.vue', 'excluded-cover'],
  ['sheep/components/s-redemption-grid/s-redemption-grid.vue', 'cover-box'],
  ['sheep/components/s-goods-item/s-goods-item.vue', 'img-box'],
]) {
  const source = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
  imageRenders.set(className, compileImage(source, className));
}
assert.match(goodsColumn, /const soldOut = computed\(\(\) => isSoldOut\(props.data\)\)/);
assert.match(mask, /pointer-events:\s*none/);
for (const [item, soldOut] of [
  [{ stock: 0, isPreSale: true }, true],
  [{ stock: 0 }, true],
  [{ stock: -1 }, true],
  [{ stock: 1, isPreSale: true }, false],
  [{ stock: null }, false],
  [{ stock: '' }, false],
  [{ stock: '0' }, true],
  [{ stock: ' ' }, false],
  [{ stock: false }, false],
  [{ stock: 2, spuStock: 0 }, true],
  [{ stock: 0, spuStock: 2 }, true],
  [{ stock: 2, spuStock: 1 }, false],
  [{ stock: 2, pointStock: 0 }, true],
  [{ stock: 0, pointStock: 2 }, true],
  [{ pointStock: 1 }, false],
  [{ stock: 3, seckillStock: 0 }, true],
  [{}, false],
]) {
  for (const [size, imageRender] of imageRenders) {
    const product = { ...item, picUrl: 'tea.jpg', image_wh: { w: 600, h: 300 } };
    const app = createSSRApp({
      setup: () => ({
        item: product, product, data: product, img: product.picUrl,
        sheep: { $url: { cdn: (url) => url } },
        isSoldOut: renderHelpers.isSoldOut,
        soldOut: renderHelpers.isSoldOut(item),
        goodsImage: product.picUrl, lazyLoad: true,
        fixedImage: size === 'md-fixed', fixedImageHeight: '345rpx',
      }),
      render: imageRender,
    });
    const html = await renderToString(app);
    assert.match(html, /tea\.jpg/);
    if (size === 'md') assert.match(html, /widthFix/);
    if (size === 'md-fixed') assert.match(html, /345rpx/);
    assert.equal(html.split('已售罄').length - 1, Number(soldOut), `${size}: ${JSON.stringify(item)}`);
  }
  const list = [{ id: 1, ...item }];
  for (const layout of ['single', 'left', 'right']) {
    const state = {
      iconStatus: layout === 'single',
      memberShop: true,
      pagination: { list, total: 1 },
      leftGoodsList: layout === 'left' ? list : [],
      rightGoodsList: layout === 'right' ? list : [],
    };
    for (const memberShop of [true, false]) {
      state.memberShop = memberShop;
      const app = createSSRApp({ setup: () => ({ state, ...renderHelpers }), render });
      let card;
      app.component('s-goods-column', (props) => {
        card = props;
        return null;
      });
      const html = await renderToString(app);
      assert.equal(card.data.id, 1);
      assert.equal(card.variant, memberShop ? 'memberShop' : 'list');
      assert.doesNotMatch(html, /已售罄|sold-out/, 'the list must not add a duplicate mask');
      if (state.iconStatus) {
        assert.equal(card.buttonShow !== false, !soldOut, 'hide buy button only when sold out');
      }
    }
  }
}

const { isCartItemSoldOut } = renderHelpers;
const cartItem = { unavailable: true, spu: { status: 1, stock: 5 }, sku: { stock: 0 } };
assert.equal(isCartItemSoldOut(cartItem), true);
assert.equal(isCartItemSoldOut({ ...cartItem, spu: { status: 0, stock: 0 } }), false);
assert.equal(isCartItemSoldOut({ ...cartItem, sku: null }), false);
assert.equal(isCartItemSoldOut({ ...cartItem, sku: { stock: 1 } }), false);
assert.equal(isCartItemSoldOut({ ...cartItem, spu: { status: 1, stock: 0 }, sku: { stock: 1 } }), true);

console.log('goods list stability checks passed');
