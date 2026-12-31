import { preJson } from '@dcloudio/uni-cli-shared';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { computed, reactive, ref } from 'vue';

import * as orderLogistics from '../sheep/helper/orderLogistics.mjs';

import { groupOrderItems, groupShippingOrigins } from '../sheep/helper/orderMerchant.mjs';

const requireUni = createRequire(import.meta.resolve('@dcloudio/uni-cli-shared'));
const { NodeTypes, parse } = requireUni('@vue/compiler-dom');
const { parse: parseSfc } = requireUni('@vue/compiler-sfc');

const quoteItems = [
  { skuId: 1, merchantId: 3, shippingOriginId: 10, senderCity: '广州', deliveryPrice: 300 },
  { skuId: 2, merchantId: 3, shippingOriginId: 20, senderCity: '广州', deliveryPrice: 400 },
  { skuId: 3, merchantId: 3, shippingOriginId: 10, senderCity: '广州', deliveryPrice: 100 },
  { skuId: 4, merchantId: 4, deliveryPrice: 0 },
];
const checkoutParcels = groupOrderItems(quoteItems).map(({ items }) =>
  groupShippingOrigins(items).map(({ items, deliveryPrice }) => ({
    skuIds: items.map((item) => item.skuId),
    deliveryPrice,
  })),
);
assert.deepEqual(checkoutParcels, [
  [{ skuIds: [1, 3], deliveryPrice: 400 }, { skuIds: [2], deliveryPrice: 400 }],
  [{ skuIds: [4], deliveryPrice: 0 }],
]);

const {
  createExpressTrackLoader,
  loadOrderInfo,
} = orderLogistics;

const pagesConfig = JSON.parse(preJson(await readFile(new URL('../pages.json', import.meta.url), 'utf8')));
const manifest = JSON.parse(await readFile(new URL('../manifest.json', import.meta.url), 'utf8'));
assert.equal(
  (pagesConfig.subPackages ?? []).some(({ plugins }) => plugins?.logisticsPlugin),
  false,
);
assert.equal(manifest['mp-weixin']?.plugins?.logisticsPlugin, undefined);
assert.equal(
  Object.values(pagesConfig.subPackages).some(({ plugins }) => plugins?.logisticsPlugin),
  false,
);
const logisticsHookSource = await readFile(
  new URL('../pages/order/hooks/useOrderLogistics.js', import.meta.url),
  'utf8',
);
assert.match(
  logisticsHookSource,
  /sheep\.\$router\.go\('\/pages\/order\/express\/log',\s*\{\s*id:\s*orderId,/,
  'order logistics should open the in-app tracking page',
);
assert.doesNotMatch(logisticsHookSource, /requirePlugin|ensureWechatWaybillToken/);

assert.equal(
  typeof createExpressTrackLoader,
  'function',
  'the fallback page needs a stateful express-track loader',
);

const track = {
  content: '快件已到达上海转运中心',
  time: '2026-09-14T14:22:00+08:00',
};

{
  const states = [];
  const load = createExpressTrackLoader({
    getOrderExpressTrackList: async () => ({ code: 0, msg: '', data: [track] }),
    onStateChange: (state) => states.push(state),
  });
  const result = await load(2001);
  assert.deepEqual(states, [
    { status: 'loading', tracks: [], message: '' },
    { status: 'success', tracks: [track], message: '' },
  ]);
  assert.deepEqual(result, states.at(-1));
}

{
  const states = [];
  const load = createExpressTrackLoader({
    getOrderExpressTrackList: async () => ({ code: 0, msg: '', data: [] }),
    onStateChange: (state) => states.push(state),
  });
  assert.deepEqual(await load(2002), { status: 'empty', tracks: [], message: '' });
  assert.deepEqual(states.at(0), { status: 'loading', tracks: [], message: '' });
}

for (const response of [
  { code: 500, msg: 'SQLException: redis.internal:6379', data: null },
  { code: 0, msg: '', data: null },
]) {
  const load = createExpressTrackLoader({
    getOrderExpressTrackList: async () => response,
    onStateChange: () => {},
  });
  assert.deepEqual(await load(2003), {
    status: 'error',
    tracks: [],
    message: '物流信息加载失败，请稍后重试',
  });
}

{
  const load = createExpressTrackLoader({
    getOrderExpressTrackList: async () => {
      throw new Error('request timeout');
    },
    onStateChange: () => {},
  });
  assert.deepEqual(await load(2004), {
    status: 'error',
    tracks: [],
    message: '物流信息加载失败，请稍后重试',
  });
}

assert.equal(typeof loadOrderInfo, 'function', 'order details need defensive normalization');
const orderInfo = { id: 2005, items: [{ picUrl: 'https://example.com/goods.png' }] };
assert.deepEqual(
  await loadOrderInfo(async () => ({ code: 0, msg: '', data: orderInfo }), 2005),
  orderInfo,
);
for (const response of [false, null, { code: 500, data: null }, { code: 0, data: null }]) {
  assert.deepEqual(await loadOrderInfo(async () => response, 2005), {});
}
assert.deepEqual(
  await loadOrderInfo(async () => {
    throw new Error('request timeout');
  }, 2005),
  {},
);

const fallbackPageSource = await readFile(
  new URL('../pages/order/express/log.vue', import.meta.url),
  'utf8',
);
const { descriptor } = parseSfc(fallbackPageSource);
const fallbackPageTemplate = parse(descriptor.template.content);

function collectElements(node, elements = []) {
  if (node.type === NodeTypes.ELEMENT) {
    elements.push(node);
  }
  for (const child of node.children || []) {
    collectElements(child, elements);
  }
  return elements;
}

function getTextContent(node) {
  if (node.type === NodeTypes.TEXT || node.type === NodeTypes.INTERPOLATION) {
    return node.type === NodeTypes.TEXT ? node.content.trim() : `{{ ${node.content.content} }}`;
  }
  return (node.children || []).map(getTextContent).join('');
}

function hasConditional(element, condition) {
  return element.props.some(
    (prop) =>
      prop.type === NodeTypes.DIRECTIVE &&
      ['if', 'else-if'].includes(prop.name) &&
      prop.exp?.content === condition,
  );
}

const fallbackElements = collectElements(fallbackPageTemplate);
const loadingState = fallbackElements.find((element) =>
  hasConditional(element, "state.trackStatus === 'loading'"),
);
assert.match(getTextContent(loadingState || {}), /物流信息加载中/);

const emptyState = fallbackElements.find((element) =>
  hasConditional(element, "state.trackStatus === 'empty'"),
);
assert.match(getTextContent(emptyState || {}), /暂无物流轨迹/);

const errorState = fallbackElements.find((element) =>
  hasConditional(element, "state.trackStatus === 'error'"),
);
assert.match(getTextContent(errorState || {}), /state\.trackError/);
const retryAction = collectElements(errorState || {}).find(
  (element) =>
    element.tag === 'button' &&
    element.props.some(
      (prop) =>
        prop.type === NodeTypes.DIRECTIVE &&
        prop.name === 'on' &&
        prop.arg?.content === 'tap' &&
        prop.exp?.content === 'retryExpressDetail',
    ),
);
assert.ok(retryAction, 'a failed fallback query must offer a retry action');

const timelineMarker = fallbackElements.find(
  (element) =>
    element.tag === 'text' &&
    element.props.some(
      (prop) =>
        prop.type === NodeTypes.ATTRIBUTE &&
        prop.name === 'class' &&
        prop.value?.content.split(/\s+/).includes('cicon-title'),
    ) &&
    element.props.some(
      (prop) =>
        prop.type === NodeTypes.DIRECTIVE &&
        prop.name === 'bind' &&
        prop.arg?.content === 'class' &&
        prop.exp?.content.includes('activity-color'),
    ),
);
assert.ok(timelineMarker, 'the latest timeline marker must retain its glyph while highlighted');

const orderApiSource = await readFile(
  new URL('../sheep/api/trade/order.js', import.meta.url),
  'utf8',
);
const orderDetailApiStart = orderApiSource.indexOf(
  'getOrderDetail: (id, sync, { showError = true } = {}) => {',
);
const orderDetailApiEnd = orderApiSource.indexOf(
  '\n  },\n  // 订单列表',
  orderDetailApiStart,
);
assert.ok(
  orderDetailApiStart >= 0 && orderDetailApiEnd > orderDetailApiStart,
  'order detail API source not found',
);
const orderDetailApiFactory = new Function(
  'request',
  `return (${orderApiSource.slice(
    orderDetailApiStart + 'getOrderDetail: '.length,
    orderDetailApiEnd + 4,
  )});`,
)((config) => config);
assert.equal(orderDetailApiFactory(2006).custom.showError, true);
assert.equal(
  orderDetailApiFactory(2006, undefined, { showError: false }).custom.showError,
  false,
  'the optional order detail request must support suppressing raw backend error toasts',
);
assert.match(
  fallbackPageSource,
  /OrderApi\.getOrderDetail\(orderId, undefined, \{ showError: false \}\)/,
  'the fallback page must suppress raw backend errors from its optional order detail request',
);

const expressApiStart = orderApiSource.indexOf('getOrderExpressTrackList: ');
const expressApiEnd = orderApiSource.indexOf(
  '\n  },\n  // 生成微信物流查询组件运单令牌',
  expressApiStart,
);
assert.ok(
  expressApiStart >= 0 && expressApiEnd > expressApiStart,
  'express track API source not found',
);
const expressApiFactory = new Function(
  'request',
  `return (${orderApiSource.slice(
    expressApiStart + 'getOrderExpressTrackList: '.length,
    expressApiEnd + 4,
  )});`,
)((config) => config);
assert.deepEqual(expressApiFactory(2006), {
  url: '/trade/order/get-express-track-list',
  method: 'GET',
  params: { id: 2006 },
  custom: { showError: false },
});

assert.deepEqual(expressApiFactory(2006, 35).params, { id: 2006, subOrderId: 35 });
assert.deepEqual(expressApiFactory(2006, 35, 82).params, {
  id: 2006, subOrderId: 35, reshipmentId: 82,
});
assert.deepEqual(expressApiFactory(2006, null, 83).params, { id: 2006, reshipmentId: 83 });
const split = {
  subOrders: [{ id: 35 }, { id: 36 }],
  reshipments: [
    { id: 80, subOrderId: 36 }, { id: 81, subOrderId: 35 }, { id: 82, subOrderId: 35 },
  ],
};
assert.deepEqual(orderLogistics.parcelReshipments(split, '35').map((row) => row.id), [81, 82]);
assert.deepEqual(orderLogistics.parcelReshipments(split, null), []);
assert.deepEqual(orderLogistics.parcelReshipments({ reshipments: [{ id: 83 }] }, null), [{ id: 83 }]);
assert.deepEqual(orderLogistics.parcelReshipments({}, undefined), []);

const states = [];
let finishFirst;
const load = createExpressTrackLoader({
  getOrderExpressTrackList: (_, parcelId) => parcelId === 1
    ? new Promise((resolve) => { finishFirst = resolve; })
    : Promise.resolve({ code: 0, data: [track] }),
  onStateChange: (state) => states.push(state),
});
const first = load(2006, 1);
await load(2006, 2);
finishFirst({ code: 0, data: [] });
await first;
assert.deepEqual(states.at(-1).tracks, [track]);
const switchLoad = createExpressTrackLoader({
  getOrderExpressTrackList: async (id, parcelId, reshipmentId) => {
    if (reshipmentId === 81) return new Promise((resolve) => { finishFirst = resolve; });
    return { code: 0, data: [{ content: [id, parcelId, reshipmentId].join('/') }] };
  },
  onStateChange: (state) => states.push(state),
});
const pending = switchLoad(2006, 35, 81);
await switchLoad(2006, 35, 82);
assert.equal(states.at(-1).tracks[0].content, '2006/35/82');
finishFirst({ code: 0, data: [track] });
await pending;
assert.equal(states.at(-1).tracks[0].content, '2006/35/82');
await switchLoad(2006, 35);
assert.equal(states.at(-1).tracks[0].content, '2006/35/');
// Run the page setup with actual Vue state and a local order response.
const calls = [];
let openPage;
const page = new Function(
  'onLoad', 'computed', 'reactive', 'ref', 'OrderApi', 'createExpressTrackLoader', 'loadOrderInfo', 'parcelReshipments',
  descriptor.scriptSetup.content.replace(/^\s*import .*;$/gm, '') +
    '\nreturn { shipment, parcelItems, selectParcel, selectShipment, retryExpressDetail };',
)(
  (callback) => { openPage = callback; }, computed, reactive, ref,
  {
    getOrderDetail: async () => ({
      code: 0, data: {
        id: 2006, subOrders: [{ id: 35, logisticsNo: 'ORIGINAL' }, { id: 36, logisticsNo: 'SECOND' }],
        items: [{ subOrderId: 35, spuName: '茶叶' }],
        reshipments: [{ id: 82, subOrderId: 35, logisticsNo: 'EXTRA' }],
      },
    }),
    getOrderExpressTrackList: async (...args) => { calls.push(args); return { code: 0, data: [] }; },
  },
  createExpressTrackLoader, loadOrderInfo, orderLogistics.parcelReshipments,
);
openPage({ id: '2006', subOrderId: '35', reshipmentId: '82' });
await new Promise((resolve) => setImmediate(resolve));
assert.equal(page.shipment.value.logisticsNo, 'EXTRA');
assert.equal(page.parcelItems.value.length, 0);
page.retryExpressDetail();
assert.deepEqual(calls.at(-1), ['2006', '35', '82']);
page.selectShipment();
assert.equal(page.shipment.value.logisticsNo, 'ORIGINAL');
assert.equal(page.parcelItems.value[0].spuName, '茶叶');
page.selectShipment(82);
page.selectParcel({ id: 36 });
assert.equal(page.shipment.value.logisticsNo, 'SECOND');
assert.deepEqual(calls.at(-1), ['2006', 36, undefined]);
console.log('in-app logistics checks passed');
