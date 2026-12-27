import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compile, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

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

const grid = readFileSync(new URL('../sheep/components/s-redemption-grid/s-redemption-grid.vue', import.meta.url), 'utf8');
for (const entry of [pointBlockSource, grid]) {
  assert.match(entry, /<s-goods-column[^>]*variant="point"/);
  assert.match(entry, /pages\/goods\/point'[^}]*id: item.activityId/);
  assert.match(entry, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
}
const pointTemplate = goodsColumnSource.split(`<template v-if="variant === 'point'">`)[1].split('</template>')[0];
const render = compile(pointTemplate, { isCustomElement: () => true });
async function cardText(data) {
  const html = await renderToString(createSSRApp({
    render, setup: () => ({ data, fen2yuanSimple: (fen) => String(fen / 100) }),
  }));
  assert.match(html, /class="point-coin"/);
  return html.replace(/<[^>]*>|\s/g, '');
}
const price = { point: 1000, pointPrice: 0, price: 9900, marketPrice: 12500 };
assert.equal(await cardText(price), '1000价格¥99积分兑换');
assert.equal(await cardText({ ...price, pointPrice: 510 }), '1000+¥5.1价格¥99积分兑换');
assert.equal(await cardText({ ...price, price: 0 }), '1000价格¥0积分兑换');
assert.equal(await cardText({ ...price, price: undefined }), '1000积分兑换');
assert.match(goodsColumnSource, /\.point-exchange\s*\{[^}]*border: 1rpx solid #333/);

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
const listSpus = [{ id: active.spuId, name: active.spuName, stock: 0, price: 9900, marketPrice: 15500 }];
const listBatches = [];
const listResponses = [
  { code: 0, data: { list: [], total: 22 } },
  { code: 0, data: { list: [active, { ...active, id: 25, price: 590 }, active], total: 22 } },
  { code: 500 },
  { code: 0, data: { list: [{ ...active, id: 26 }], total: 22 } },
  { code: 0, data: { list: [{ ...active, id: 26 }], total: 22 } },
];
const pageNumbers = [];
const list = new Function('PointApi', 'SpuApi', 'PromotionActivityTypeEnum', 'mergePointActivitiesWithSpus', 'ref', 'onReady', 'onReachBottom', listSetup +
  ';return { loadMore, activities, status };')({
  async getPointActivityPage({ pageNo }) {
    pageNumbers.push(pageNo);
    return listResponses.shift();
  },
}, { async getSpuListByIds(ids) {
  listBatches.push(ids);
  if (listBatches.length === 2) return { code: 500 };
  return { code: 0, data: listSpus };
} }, { POINT: { type: 4 } }, mergePointActivitiesWithSpus, (value) => ({ value }), () => {}, () => {});
await Promise.all([list.loadMore(), list.loadMore()]);
assert.deepEqual(pageNumbers, [1, 2], 'empty filtered page does not hide the next page');
assert.deepEqual(listBatches, [String(active.spuId)]);
assert.deepEqual(list.activities.value.map((item) => [item.activityId, item.price, item.pointPrice]), [
  [24, 9900, undefined], [25, 9900, 590],
], 'deduplicate activities, not SPUs, and keep exchange supplements separate from regular prices');
await list.loadMore();
assert.equal(list.status.value, 'error');
await list.loadMore();
assert.equal(list.status.value, 'error');
assert.equal(list.activities.value.length, 2, 'keep existing cards when SPU prices fail');
await list.loadMore();
assert.deepEqual(pageNumbers, [1, 2, 3, 3, 3], 'retry must not skip a page');
assert.deepEqual(list.activities.value.map((item) => item.activityId), [24, 25, 26]);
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
