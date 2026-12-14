import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compile, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [goodsPage, tabbar, goodsPoster, detailCellSku] = await Promise.all([
  read('pages/goods/components/product-detail.vue'),
  read('pages/goods/components/detail/detail-tabbar.vue'),
  read('sheep/components/s-share-modal/canvas-poster/poster/goods.js'),
  read('pages/goods/components/detail/detail-cell-sku.vue'),
]);
const orderConfirm = await read('pages/order/confirm.vue');

for (const page of ['index', 'point']) {
  const entry = await read(`pages/goods/${page}.vue`);
  assert.match(entry, /onShareAppMessage\(\(\) =>/);
  assert.match(entry, /onShareTimeline\(\(\) =>/);
}
const shareButton = await read('pages/goods/components/detail/detail-share-button.vue');
assert.match(goodsPage, /<detail-share-button/);
assert.match(goodsPage, /:onShareAppMessage="shareInfo"/);
assert.match(shareButton, /@tap="showShareModal"/);
assert.match(await read('sheep/components/s-share-modal/s-share-modal.vue'), /open-type="share"/);
assert.match(shareButton, /type="upload"/);
assert.match(shareButton, />分享</);
assert.match(tabbar, /cicon-home-o[\s\S]*首页/);
assert.match(tabbar, /cicon-cart-o[\s\S]*购物车/);
assert.match(goodsPage, /<text class="detail-info-label">配送<\/text>/);
assert.match(goodsPage, /getPreSaleLabel\(state\.goodsInfo\)/);
assert.match(goodsPage, /aria-label="添加\/编辑地址"\s+@tap="onEditDeliveryAddress"[\s\S]*?type="compose"/);
const addressAction = goodsPage.match(/<view\s+class="delivery-address-action"[\s\S]*?<\/view>/)[0];
for (const [deliveryAddress, label] of [[null, '添加地址'], [{ id: 21 }, '编辑地址']]) {
  const html = await renderToString(createSSRApp({
    setup: () => ({ state: { deliveryAddress }, onEditDeliveryAddress() {} }),
    render: compile(addressAction, { isCustomElement: () => true }),
  }));
  assert.match(html.replace(/<[^>]*>/g, ''), new RegExp(label), '地址操作必须有可见文字');
}
assert.doesNotMatch(goodsPage, /快递包邮/);
assert.match(goodsPage, /createDeliveryAddressLoader/);
assert.match(goodsPage, /detailAddress/);
assert.match(goodsPage, /onChooseDeliveryAddress/);
assert.match(goodsPage, /addressInfo:\s*state\.deliveryAddress/);
assert.match(goodsPage, /async function checkout\(e, promotion = \{\}\)[\s\S]*?await loadDeliveryAddress\(\);/);
assert.match(
  goodsPage,
  /class="detail-info-content delivery-content"[\s\S]*delivery-address[\s\S]*delivery-address-action/,
);
assert.match(goodsPage, /\.delivery-content\s*\{[^}]*align-items:\s*center/);
assert.match(goodsPage, /state\.deliveryAddress\.areaName[\s\S]*?state\.deliveryAddress\.detailAddress/);
assert.match(goodsPage, /<text class="detail-info-label">配送<\/text>/);
assert.match(goodsPage, /<text class="detail-info-label">服务<\/text>/);
assert.match(goodsPage, /退货包运费/);
assert.match(
  goodsPage,
  /<detail-cell-sku[\s\S]*label="规格"[\s\S]*placeholder="请选择产品规格"[\s\S]*@tap="state\.showSelectSku = true"[\s\S]*?配送/,
);
assert.match(
  orderConfirm,
  /addressState\.value\.addressInfo = state\.orderPayload\.addressInfo \|\| \{\}/,
);
assert.match(orderConfirm, /addressId:\s*addressState\.value\.addressInfo\.id/);
assert.match(detailCellSku, /if \(!props\.sku\?\.id\) \{\s*return props\.placeholder;/);
assert.match(detailCellSku, /placeholder:[\s\S]*?default: '选择'/);
assert.doesNotMatch(goodsPage, /已兑换|已售数量|销量/);
assert.match(goodsPage, /v-if="pointMode" class="exchange-stock">剩余库存/);
assert.match(goodsPoster, /point == null/);
assert.match(tabbar, /v-if="collectIcon"[\s\S]*?@tap="onFavorite"/);
assert.match(tabbar, /v-if="shareIcon && !commerceNav"/);

const coloricon = await read('sheep/scss/icon/_coloricon.scss');
assert.match(coloricon, /\.cicon-cart:before\s*\{\s*content: '\\e70b';/);
assert.match(coloricon, /\.cicon-home:before\s*\{\s*content: '\\e70d';/);
assert.match(coloricon, /\.cicon-cart-o:before\s*\{\s*content: '\\e708';/);
assert.match(coloricon, /\.cicon-home-o:before\s*\{\s*content: '\\e70a';/);
assert.match(coloricon, /\.cicon-share-line-o:before\s*\{\s*content: '\\e74d';/);
assert.match(coloricon, /\.cicon-place-o:before\s*\{\s*content: '\\e650';/);

console.log('product detail sharing checks passed');
