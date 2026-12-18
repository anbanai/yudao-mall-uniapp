import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  mergePointActivitiesWithSpus,
  normalizePointSpu,
} from '../sheep/components/s-point-block/point-block.mjs';

const pointBlockSource = readFileSync(
  new URL('../sheep/components/s-point-block/s-point-block.vue', import.meta.url),
  'utf8',
);
const goodsColumnSource = readFileSync(
  new URL('../sheep/components/s-goods-column/s-goods-column.vue', import.meta.url),
  'utf8',
);

const activities = [
  { id: 7, spuId: 101, stock: 4, totalStock: 10, point: 300, price: 1200 },
  { id: 15, spuId: 999, stock: 2, totalStock: 2, point: 500, price: 800 },
  { id: 8, spuId: 102, stock: 6, totalStock: 12, point: 400, price: 1600 },
];
const spus = [
  { id: 102, name: 'Tea B', introduction: 'Tea B', price: 2200 },
  { id: 101, name: 'Tea A', introduction: 'A fresh tea', price: 1800 },
];

assert.deepEqual(mergePointActivitiesWithSpus(activities, spus, 4), [
  {
    id: 101,
    name: 'Tea A',
    introduction: 'A fresh tea',
    price: 1800,
    pointStock: 4,
    pointTotalStock: 10,
    point: 300,
    pointPrice: 1200,
    activityId: 7,
    activityType: 4,
  },
  {
    id: 102,
    name: 'Tea B',
    price: 2200,
    pointStock: 6,
    pointTotalStock: 12,
    point: 400,
    pointPrice: 1600,
    activityId: 8,
    activityType: 4,
  },
]);

assert.deepEqual(mergePointActivitiesWithSpus(null, spus, 4), []);
assert.deepEqual(mergePointActivitiesWithSpus(activities, null, 4), []);

assert.deepEqual(normalizePointSpu({ name: 'Tea A', introduction: ' Tea A ' }), {
  name: 'Tea A',
});
assert.deepEqual(normalizePointSpu({ name: 'Tea A', introduction: 'A fresh tea' }), {
  name: 'Tea A',
  introduction: 'A fresh tea',
});

assert.deepEqual(
  spus,
  [
    { id: 102, name: 'Tea B', introduction: 'Tea B', price: 2200 },
    { id: 101, name: 'Tea A', introduction: 'A fresh tea', price: 1800 },
  ],
  'merging point data must not mutate the shared SPU response',
);

assert.equal(
  (pointBlockSource.match(/variant="point"/g) || []).length,
  2,
  'both point columns must opt into the dedicated layout variant',
);
assert.equal(
  (pointBlockSource.match(/goods-md-box goods-md-box--point/g) || []).length,
  2,
  'both point columns must expose a root-level marker for parent layout rules',
);
assert.match(
  pointBlockSource,
  /\.goods-md-box:not\(\.goods-md-box--point\)/,
  'parent button positioning must exclude point card roots',
);
const pointTemplate = goodsColumnSource
  .split(`<template v-if="variant === 'point'">`)[1]
  .split('</template>')[0];
const [priceArea, afterButton] = pointTemplate.split('<slot name="cart" />');
assert.match(
  priceArea,
  /class="md-point-action ss-flex ss-col-top">\s*<view class="md-point-meta/,
  'the button must stay on the first line when the cash amount wraps',
);
assert.match(
  goodsColumnSource,
  /\.md-point-score\s*\{[^}]*min-height:\s*50rpx/,
  'the points line must match the text button height',
);
assert.match(priceArea, /{{ data\.point }}[\s\S]*fen2yuan\(data\.pointPrice\)/);
assert.match(
  afterButton,
  /^\s*<\/view>\s*<view[^>]*shouldShowMarketPrice[\s\S]*fen2yuan\(data\.marketPrice\)/,
  'the button must end the points row before the optional original price',
);
assert.match(
  goodsColumnSource,
  /\.md-point-action\s*\{[^}]*flex-wrap:\s*nowrap/,
  'the redemption button must not wrap below the points',
);
assert.match(
  goodsColumnSource,
  /\.md-point-meta\s*\{[^}]*flex-wrap:\s*wrap/,
  'long cash supplements can wrap within the price area',
);
assert.match(
  pointBlockSource,
  /\.goods-md-box,[\s\S]*\.cart-btn\s*\{[\s\S]*height:\s*50rpx[\s\S]*\.goods-md-box:not\(\.goods-md-box--point\)[\s\S]*position:\s*absolute/,
  'point buttons must keep their visual style while only non-point buttons use absolute positioning',
);
assert.doesNotMatch(
  pointBlockSource,
  /paddingRight: data\.space \+ 'rpx', marginBottom: data\.space \+ 'px'/,
  'left point column spacing must not use the non-responsive px unit',
);
assert.doesNotMatch(
  pointBlockSource,
  /paddingLeft: data\.space \+ 'rpx', marginBottom: data\.space \+ 'px'/,
  'right point column spacing must not use the non-responsive px unit',
);
assert.equal(
  (pointBlockSource.match(/marginBottom: data\.space \+ 'rpx'/g) || []).length,
  2,
  'both point columns must use the responsive rpx unit',
);

console.log('point block data checks passed');

const { pointActivityCard } = await import('../sheep/components/s-point-block/point-block.mjs');
const active = { id: 24, spuId: 6238075953, spuName: '盖碗', picUrl: 'cover.jpg', stock: 10, spuStock: 0, point: 18600 };
const card = pointActivityCard(active, 4);
assert.equal(card.id, active.spuId);
assert.equal(card.activityId, active.id);
assert.equal(card.picUrl, active.picUrl);
assert.equal(card.name, active.spuName);
assert.equal(card.point, active.point);
assert.equal(card.stock, 0);
assert.equal(card.pointStock, 10);

const pointListPage = readFileSync(new URL('../pages/activity/point/list.vue', import.meta.url), 'utf8');
const listSetup = pointListPage.split('<script setup>')[1].split('</script>')[0].replace(/^  import .*?;$/gm, '');
const listResponses = [
  { code: 0, data: { list: [], total: 22 } },
  { code: 0, data: { list: [active], total: 22 } },
  { code: 500 },
  { code: 0, data: { list: [], total: 22 } },
];
const pageNumbers = [];
const list = new Function('PointApi', 'ref', 'onReady', 'onReachBottom', listSetup +
  ';return { loadMore, activities, status };')({
  async getPointActivityPage({ pageNo }) {
    pageNumbers.push(pageNo);
    return listResponses.shift();
  },
}, (value) => ({ value }), () => {}, () => {});
await Promise.all([list.loadMore(), list.loadMore()]);
assert.deepEqual(pageNumbers, [1, 2], 'empty filtered page does not hide the next page');
assert.equal(list.activities.value.length, 1);
assert.deepEqual(list.activities.value, [active]);
await list.loadMore();
assert.equal(list.status.value, 'error');
await list.loadMore();
assert.deepEqual(pageNumbers, [1, 2, 3, 3], 'retry must not skip a page');
assert.equal(list.status.value, 'noMore');

const setup = pointBlockSource.split('<script setup>')[1].split('</script>')[0]
  .replace(/^  import .*?;$/gm, '');
const props = { data: { activityIds: [7], layoutType: 'oneColBigImg' }, styles: {} };
const ready = { value: false };
const reads = [];
const pageReads = [];
let failSpus = false;
let refreshBlock;
let cancelPrevious = () => {};
let finishOldRequest;
const block = new Function('defineProps', 'reactive', 'ref', 'computed', 'watch', 'tenantReady',
  'PointApi', 'SpuApi', 'PromotionActivityTypeEnum', 'mergePointActivitiesWithSpus',
  setup + ';return state;')(
  () => props, (value) => value, (value) => ({ value }), (get) => ({ get value() { return get(); } }),
  (inputs, callback) => {
    refreshBlock = () => {
      cancelPrevious();
      return callback(inputs.map((item) => item.value), undefined, (cancel) => { cancelPrevious = cancel; });
    };
  }, ready,
  { async getPointActivityPage({ pageNo, pageSize }) {
    pageReads.push(pageNo);
    const pages = [[], [activities[2]], [activities[0]]];
    return { code: 0, data: { list: pages[pageNo - 1], total: 2 * pageSize + 1 } };
  }, async getPointActivityListByIds(ids) {
    reads.push(ids);
    if (ids === '7') return new Promise((resolve) => { finishOldRequest = resolve; });
    return { code: 0, data: [activities[2]] };
  } },
  { async getSpuListByIds() { return failSpus ? { code: 500 } : { code: 0, data: spus }; } },
  { POINT: { type: 4 } }, mergePointActivitiesWithSpus,
);
await refreshBlock();
assert.deepEqual(reads, []);
ready.value = true;
const pendingBlock = refreshBlock();
props.data.activityIds = [8];
await refreshBlock();
finishOldRequest({ code: 0, data: [activities[0]] });
await pendingBlock;
assert.deepEqual(reads, ['7', '8']);
assert.deepEqual(block.spuList.map((item) => item.activityId), [8]);

props.data.sourceType = 'all';
await refreshBlock();
assert.deepEqual(pageReads, [1, 2, 3]);
assert.deepEqual(block.spuList.map((item) => item.activityId), [8, 7]);
assert.deepEqual(reads, ['7', '8'], 'all mode must ignore saved manual IDs');
props.data.sourceType = 'manual';
props.data.activityIds = [];
await refreshBlock();
assert.deepEqual(block.spuList, []);
assert.deepEqual(pageReads, [1, 2, 3], 'empty manual selection must stay empty');

props.data.activityIds = [8];
failSpus = true;
await refreshBlock();
assert.equal(block.loadFailed, true);
assert.deepEqual(block.spuList, []);
failSpus = false;
await refreshBlock();
assert.equal(block.loadFailed, false);
assert.deepEqual(block.spuList.map((item) => item.activityId), [8]);
