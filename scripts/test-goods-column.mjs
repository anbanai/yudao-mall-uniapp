import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import {
  getGoodsSubtitle,
  getGoodsTitle,
  shouldShowMarketPrice,
  shouldShowGoodsSubtitle,
} from '../sheep/components/s-goods-column/goods-column.mjs';

assert.equal(getGoodsTitle({ name: 'Tea A' }), 'Tea A');
assert.equal(getGoodsSubtitle({ introduction: 'A fresh tea' }), 'A fresh tea');
assert.equal(shouldShowGoodsSubtitle({ name: 'Tea A', introduction: ' Tea A ' }), false);
assert.equal(shouldShowGoodsSubtitle({ name: 'Tea A', introduction: 'A fresh tea' }), true);
assert.equal(shouldShowGoodsSubtitle({ name: 'Tea A' }), false);
assert.equal(shouldShowMarketPrice({ price: 6800, marketPrice: 6800 }), false);
assert.equal(shouldShowMarketPrice({ price: 6800, marketPrice: 0 }), false);
assert.equal(shouldShowMarketPrice({ price: 6800, marketPrice: null }), false);
assert.equal(shouldShowMarketPrice({ price: 0, marketPrice: 6801 }), false);
assert.equal(shouldShowMarketPrice({ price: 6800, marketPrice: 6799 }), false);
assert.equal(shouldShowMarketPrice({ price: 6800, marketPrice: 6801 }), true);
assert.equal(
  shouldShowMarketPrice({ price: 6800, promotionPrice: 5800, promotionType: 4, marketPrice: 6000 }),
  true,
);
assert.equal(
  shouldShowMarketPrice(
    { price: 6800, marketPrice: 7000 },
    { marketPrice: { show: false } },
  ),
  false,
);
assert.equal(
  shouldShowMarketPrice({ price: 6800, marketPrice: 7000 }, { price: { show: false } }),
  false,
);
assert.equal(
  shouldShowMarketPrice(
    { price: 6800, marketPrice: 7000, activityType: 4 },
    { marketPrice: { show: true } },
  ),
  true,
);
assert.equal(
  shouldShowMarketPrice({ marketPrice: 7000 }, { marketPrice: { show: true } }, 'point'),
  true,
);

const goodsColumnSource = await readFile(
  new URL('../sheep/components/s-goods-column/s-goods-column.vue', import.meta.url),
  'utf8',
);
assert.match(
  goodsColumnSource,
  /\.price-unit\s*\{[\s\S]*?margin-right:\s*4rpx;/,
  'product card prices should leave visible space after the currency symbol',
);
const compactLayouts = goodsColumnSource.match(/size === 'xs'[\s\S]*?size === 'md'/)?.[0] || '';
assert.match(compactLayouts, /shouldShowMarketPrice\(data, goodsFields, variant\)/);
assert.equal(
  [...compactLayouts.matchAll(/shouldShowMarketPrice\(data, goodsFields, variant\)/g)].length,
  2,
  'two-column and three-column product-list cards should render the configured market price',
);
assert.match(compactLayouts, /goodsFields\.marketPrice\?\.color/);

console.log('goods column display checks passed');
