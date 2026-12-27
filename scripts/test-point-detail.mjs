import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { renderToString } from 'vue/server-renderer';
import { compile, createSSRApp, computed, effectScope, nextTick, reactive, ref, watch } from 'vue';
import * as helpers from '../sheep/helper/productDetail.mjs';
import { getPointOffers } from '../sheep/helper/pointExchange.mjs';
import { invalidateSession, isCurrentSession, sessionEpoch } from '../sheep/helper/sessionEpoch.mjs';
import { createDeliveryAddressLoader } from '../sheep/helper/deliveryAddress.mjs';

const read = (file) => readFileSync(new URL('../pages/goods/' + file, import.meta.url), 'utf8');
assert.match(read('point.vue'), /<product-detail\b[^>]* point-mode/);
assert.doesNotMatch(read('index.vue'), /point-mode/);
assert.match(read('index.vue'), /<product-detail\b/);
const source = read('components/product-detail.vue');
assert.doesNotMatch(source, /已兑换|销量|salesCount/);
assert.match(source, /:sku="pointMode && state.goodsInfo.specType === false \? null : state.selectedSku"/);
const setup = source.split('<script setup>')[1].split('</script>')[0]
  .replace(/^  import [\s\S]*? from '[^']+';/gm, '');
const activity = { id: 12, spuId: 34, stock: 3, point: 10, products: [
  { skuId: '1', point: 10, stock: 0 },
  { skuId: '2', point: 200, price: 500, stock: 3, count: 2 },
] };
const product = { id: 34, stock: 10, name: '茶', price: 1200, picUrl: 'tea.jpg',
  sliderPicUrls: 'legacy', skus: [1, 2, 3].map((id) => ({ id, stock: id === 2 ? 2 : 4, price: 1200 })) };
const props = reactive({ detailId: 12, refreshKey: 1, pointMode: true });
const user = reactive({ isLogin: false });
let getUserInfo = async () => ({ code: 0, data: { point: 150 } });
let addressId = 1;
let addresses;
let checkArea;
let authOpened = false;
const orders = [];
const messages = [];
const addressRoutes = [];
const tick = () => new Promise((resolve) => setImmediate(resolve));
async function mount({ campaign = activity, spu = product, getSpuDetail, getSettlementProduct } = {}) {
  const scope = effectScope();
  const instance = scope.run(() => runInNewContext(setup +
    '\n;({ state, shareInfo, goodsSwiper, pointQuote, pointPriceText, priceRangeText, remainingStock, loadDetail, onExchangeTap, onExchange, onSkuChange, onBuy, onBuyTap, onAddCart, onChooseDeliveryAddress, onEditDeliveryAddress })', {
    computed, reactive, ref, watch, defineProps: () => props, ...helpers, getPointOffers,
    isCurrentSession, sessionEpoch, createDeliveryAddressLoader,
    isEmpty: (value) => !value || !Object.keys(value).length,
    fen2yuanSimple: (price) => String(price / 100), fen2yuan: (price) => (price / 100).toFixed(2),
    formatGoodsSwiper: (urls) => urls,
    SharePageEnum: { POINT: { value: 'point' }, GOODS: { value: 'goods' } },
    PointApi: { getPointActivity: async () => ({ code: 0, data: campaign }) },
    SpuApi: { getSpuDetail: getSpuDetail ?? (async (id) => { assert.equal(id, 34); return { code: 0, data: structuredClone(spu) }; }) },
    OrderApi: { getDeliveryAvailability: (...args) => checkArea(...args), getSettlementProduct: getSettlementProduct ?? (async () => ({ data: [], code: 0 })) },
    ActivityApi: { getActivityListBySpuId: async () => ({ data: [], code: 0 }) },
    CouponApi: { getCouponTemplateList: async () => ({ data: [], code: 0 }) },
    UserApi: { getUserInfo: () => getUserInfo() },
    AddressApi: { getAddressList: async () => ({ code: 0, data: addresses ?? [{ id: addressId, defaultStatus: true }] }) },
    showAuthModal() { authOpened = true; },
    sheep: { $store: () => user, $url: { cdn: (url) => url },
      $platform: { share: { getShareInfo: (info, poster) => ({ ...info, query: 'spm=test', forward: { path: 'pages/index/index?spm=test' }, poster }) } },
      $router: { requireFormalAuth: (fn) => fn(), go: (path, params, options) => {
        if (path.startsWith('/pages/user/address/')) {
          addressRoutes.push({ path, params, options });
        } else {
          assert.equal(path, '/pages/order/confirm');
          orders.push(JSON.parse(params.data));
        }
      } },
      $helper: { toast: (message) => messages.push(message) } },
  }));
  await tick();
  return { ...instance, unmount: () => scope.stop() };
}
for (const fixture of [{ campaign: null }, { campaign: { ...activity, products: null } }, { spu: null }]) {
  const page = await mount(fixture);
  assert.equal(page.state.goodsInfo, null);
  assert.equal(page.state.skeletonLoading, false);
  assert.equal(Object.keys(page.shareInfo.value).length, 0);
  page.unmount();
}
props.pointMode = false;
for (const [error, expectedMessage, retryable] of [
  [new Error('request:fail timeout'), '商品详情加载失败，请重试', true],
  [{ response: { code: 500 } }, '商品详情加载失败，请重试', true],
  [{ response: { code: 1008005000 } }, '商品不存在或已下架', false],
  [{ response: { code: 1008005003 } }, '商品不存在或已下架', false],
]) {
  let attempts = 0;
  const failed = await mount({ getSpuDetail: async () => {
    if (++attempts === 1) throw error;
    return { code: 0, data: structuredClone(product) };
  } });
  assert.equal(failed.state.loadError, expectedMessage);
  assert.equal(failed.state.canRetry, retryable);
  assert.equal(failed.state.goodsInfo, null);
  if (retryable) {
    await failed.loadDetail();
    await tick();
    assert.equal(failed.state.goodsInfo.id, product.id);
    assert.equal(failed.state.skeletonLoading, false);
  }
  failed.unmount();
}
// 普通详情与积分详情共用组件。用户切换时不得复用上个账号的报价。
user.isLogin = true;
const quotes = [];
const normal = await mount({
  getSpuDetail: async () => ({ code: 0, data: {
    id: 12, price: 10000, skus: [
      { id: 1, price: 10000, stock: 1, memberPrice: 8000 },
      { id: 2, price: 20000, stock: 1, memberPrice: 16000 },
    ],
  } }),
  getSettlementProduct: () => new Promise((resolve) => quotes.push(resolve)),
});
assert.equal(normal.priceRangeText.value, '80-160');
normal.onSkuChange(normal.state.goodsInfo.skus[0]);
assert.equal(normal.priceRangeText.value, '80');
const respond = (index, memberPrice, price = 10000) => quotes[index]({ code: 0, data: [
  { spuId: 12, skus: [{ id: 1, price, memberPrice, inStock: true }] },
] });
invalidateSession();
await tick();
assert.equal(normal.priceRangeText.value, '100');
respond(1, 7500);
await tick();
assert.equal(normal.priceRangeText.value, '75');
respond(0, 8000);
await tick();
assert.equal(normal.priceRangeText.value, '75');
props.refreshKey++;
await tick();
respond(2, 7000, 9000);
await tick();
assert.equal(normal.priceRangeText.value, '70');
user.isLogin = false;
await tick();
assert.equal(normal.priceRangeText.value, '90');
normal.unmount();

props.pointMode = true;
const pointSummary = source.split('<view v-if="pointMode" class="point-summary">')[1]?.split('<view v-else class="price-line">')[0];
assert.ok(pointSummary, 'point detail has its own price hierarchy');
const renderSummary = compile('<view>' + pointSummary, { isCustomElement: () => true });
async function summary(detail) {
  const html = await renderToString(createSSRApp({
    render: renderSummary,
    setup: () => ({ ...detail, fen2yuanSimple: (fen) => String(fen / 100) }),
  }));
  return html.replace(/<[^>]*>|\s/g, '');
}
const pure = await mount({
  campaign: { ...activity, products: [{ skuId: 2, point: 12000, price: 0, stock: 2 }] },
  spu: { ...product, skus: [{ id: 2, price: 55800, stock: 2, marketPrice: 88800, activityPrice: 40000 }] },
});
assert.equal(await summary(pure), '12000价格¥558');
pure.unmount();
const ranged = await mount({
  campaign: { ...activity, products: [
    { skuId: 1, point: 2000, price: 0, stock: 2 },
    { skuId: 2, point: 1200, price: 900, stock: 2 },
  ] },
  spu: { ...product, skus: [
    { id: 1, price: 9900, stock: 2 }, { id: 2, price: 12900, stock: 2 }, { id: 3, price: 100, stock: 0 },
  ] },
});
assert.equal(await summary(ranged), '1200+¥9价格¥99-129');
ranged.onSkuChange(ranged.state.goodsInfo.skus[0]);
assert.equal(await summary(ranged), '2000价格¥99');
ranged.onSkuChange(ranged.state.goodsInfo.skus[1]);
assert.equal(await summary(ranged), '1200+¥9价格¥129');
ranged.unmount();
const page = await mount();
assert.equal(page.goodsSwiper.value[0], 'tea.jpg');
assert.equal(page.shareInfo.value.params.page, 'point');
assert.equal(page.shareInfo.value.params.query, activity.id);
assert.equal(page.shareInfo.value.poster.point, 200);
assert.equal(page.shareInfo.value.poster.price, '5');
assert.equal(page.shareInfo.value.forward.query, 'id=12&spm=test');
assert.equal(page.shareInfo.value.forward.path, 'pages/index/index?spm=test');
assert.equal(page.priceRangeText.value, '12');
assert.equal(page.pointPriceText.value, '200 积分 + ¥5');
assert.equal(await summary(page), '200+¥5价格¥12');
assert.equal(page.remainingStock.value, 2);
page.onExchangeTap();
assert.equal(authOpened, true);
user.isLogin = true;
await tick();
page.onExchangeTap();
assert.equal(messages.at(-1), '还差 50 积分');
assert.equal(page.state.showSelectSku, false);
const sku = { ...page.state.goodsInfo.skus[1], goods_num: 1 };
page.onSkuChange(sku);
const cashOrder = page.onBuy(sku);
sku.goods_num = 2;
await cashOrder;
sku.goods_num = 1;
assert.deepEqual(orders.pop(), { items: [{ skuId: 2, count: 1 }], addressInfo: { id: 1, defaultStatus: true } });

let resolveOldBalance;
getUserInfo = () => new Promise((resolve) => { resolveOldBalance = resolve; });
props.refreshKey++;
await nextTick();
page.onExchangeTap();
assert.equal(page.state.showSelectSku, false);
addressId = 2;
getUserInfo = async () => ({ code: 0, data: { point: 400 } });
invalidateSession();
await tick();
resolveOldBalance({ code: 0, data: { point: 0 } });
await tick();
page.onExchangeTap();
assert.equal(page.state.showSelectSku, true);
await page.onExchange({ ...sku, goods_num: 3 });
assert.equal(messages.at(-1), '超过可兑换数量');
await Promise.all([page.onExchange({ ...sku, goods_num: 2 }), page.onExchange(sku)]);
assert.deepEqual(orders.splice(0), [{ order_type: 'goods', buy_type: 'point', pointActivityId: 12,
  items: [{ skuId: 2, count: 2 }], addressInfo: { id: 2, defaultStatus: true } }]);
for (const id of [1, 3]) {
  const cashSku = { ...page.state.goodsInfo.skus.find((row) => row.id === id), goods_num: 2 };
  page.onSkuChange(cashSku);
  assert.equal(page.remainingStock.value, 0);
  if (id === 3) {
    assert.equal(page.pointPriceText.value, '该规格不可兑换');
    assert.equal(await summary(page), '该规格不可兑换价格¥12');
  }
  page.state.showSelectSku = true;
  await page.onExchange(cashSku);
  assert.equal(orders.length, 0);
  await page.onBuy(cashSku);
  assert.deepEqual(orders.pop().items, [{ skuId: id, count: 2 }]);
}
page.unmount();
const single = await mount({ campaign: { ...activity, stock: 0 },
  spu: { ...product, skus: [product.skus[0]], specType: false } });
assert.equal(single.remainingStock.value, 0);
await single.onBuyTap();
assert.equal(orders.pop().items[0].skuId, 1);
single.state.showSelectSku = true;
let calls = 0;
user.add = async (selection) => {
  calls++;
  assert.equal(selection.id, 1);
  assert.equal(selection.goods_num, 2);
  return false;
};
const selected = { id: 1, goods_num: 2 };
await Promise.all([single.onAddCart(selected), single.onAddCart(selected)]);
assert.equal(calls, 1);
assert.equal(single.state.showSelectSku, true);
user.add = async () => true;
await single.onAddCart(selected);
assert.equal(single.state.showSelectSku, false);
single.unmount();

addresses = [];
const deliveryPage = await mount();
const openAddressRoute = () => {
  const { path, params, options } = addressRoutes.pop();
  let event, notify;
  options.success({ eventChannel: { once: (name, callback) => { event = name; notify = callback; } } });
  return { path, params, event, notify };
};
await deliveryPage.onEditDeliveryAddress();
let route = openAddressRoute();
assert.equal(route.path, '/pages/user/address/edit');
assert.equal(route.params.id, undefined, 'without an address, open the create form');
assert.equal(route.event, 'addressChanged');
const newAddress = { id: 21, detailAddress: '新地址' };
const defaultAddress = { id: 22, defaultStatus: true };
addresses = [defaultAddress, newAddress];
await route.notify(newAddress.id);
assert.equal(deliveryPage.state.deliveryAddress.id, 21, 'select the newly created address');

await deliveryPage.onEditDeliveryAddress();
route = openAddressRoute();
assert.equal(route.params.id, 21, 'edit the address the product page currently displays');
addresses = [defaultAddress, { ...newAddress, detailAddress: '编辑后的地址' }];
await route.notify(newAddress.id);
assert.equal(deliveryPage.state.deliveryAddress.detailAddress, '编辑后的地址');

await deliveryPage.onEditDeliveryAddress();
route = openAddressRoute();
addresses = [defaultAddress];
await route.notify();
assert.equal(deliveryPage.state.deliveryAddress.id, 22, 'fall back to the default after deletion');

deliveryPage.onChooseDeliveryAddress();
route = openAddressRoute();
assert.equal(route.path, '/pages/user/address/list');
assert.equal(route.params.type, 'selectByChannel');
assert.equal(route.event, 'SELECT_ADDRESS');
route.notify({ addressInfo: newAddress });
assert.equal(deliveryPage.state.deliveryAddress.id, 21);
let finishOldCheck;
checkArea = (id, areaId) => {
  assert.equal(id, 34);
  if (areaId === 820000) return new Promise((done) => { finishOldCheck = done; });
  if (areaId === 650000) return Promise.reject(new Error('offline'));
  return Promise.resolve({ code: 0, data: areaId !== 810000 });
};
const selectArea = (areaId) => route.notify({ addressInfo: { id: 21, areaId } });
selectArea(810000);
const priorOrders = orders.length;
await deliveryPage.onBuy(selected);
assert.equal(deliveryPage.state.deliveryUnsupported, true);
assert.equal(orders.length, priorOrders, 'unsupported address must not start checkout');
await deliveryPage.onEditDeliveryAddress();
assert.equal(openAddressRoute().params.id, 21, 'an unsupported address is still editable');
selectArea(820000);
selectArea(110105);
await tick();
finishOldCheck({ code: 0, data: false });
await tick();
assert.equal(deliveryPage.state.deliveryUnsupported, false, 'ignore stale address checks');
await deliveryPage.onBuy(selected);
assert.equal(orders.at(-1).addressInfo.areaId, 110105);
selectArea(650000);
await tick();
assert.equal(deliveryPage.state.deliveryUnsupported, false, 'network errors are not refusal');
deliveryPage.unmount();
console.log('point detail checks passed');
