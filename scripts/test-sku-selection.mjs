import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const goodsSource = await readFile(new URL('../sheep/hooks/useGoods.js', import.meta.url), 'utf8');
const selectorSource = await readFile(
  new URL('../sheep/components/s-select-sku/s-select-sku.vue', import.meta.url),
  'utf8',
);
const grouponSelectorSource = await readFile(
  new URL('../sheep/components/s-select-groupon-sku/s-select-groupon-sku.vue', import.meta.url),
  'utf8',
);
const seckillSelectorSource = await readFile(
  new URL('../pages/goods/components/s-select-seckill-sku.vue', import.meta.url),
  'utf8',
);
const detailSkuSource = await readFile(
  new URL('../pages/goods/components/detail/detail-cell-sku.vue', import.meta.url),
  'utf8',
);
const functionStart = goodsSource.indexOf('export function getDefaultSku');
assert.notEqual(functionStart, -1, 'the default SKU helper should exist');
const functionEnd = goodsSource.indexOf('\n}', functionStart) + 2;
const getDefaultSku = new Function(
  `${goodsSource
    .slice(functionStart, functionEnd)
    .replace('export function getDefaultSku', 'function getDefaultSku')}
return getDefaultSku;`,
)();

const singleSku = {
  id: 1001,
  stock: 3,
  properties: [],
};
assert.equal(getDefaultSku([singleSku]), singleSku);
assert.equal(
  getDefaultSku([{ id: 1000, stock: 0, properties: [] }, singleSku]),
  singleSku,
  'the default SKU should prefer an in-stock SKU',
);
assert.equal(getDefaultSku([]), undefined);
assert.equal(getDefaultSku(null), undefined);

assert.doesNotMatch(
  selectorSource,
  /initDefaultSelect\s*\(/,
  'the detail SKU picker must wait for the user before selecting a property value',
);
assert.doesNotMatch(
  grouponSelectorSource,
  /initDefaultSelect\s*\(/,
  'the groupon detail SKU picker must wait for the user before selecting a property value',
);
for (const [name, source] of [
  ['standard', selectorSource],
  ['groupon', grouponSelectorSource],
  ['seckill', seckillSelectorSource],
]) {
  assert.doesNotMatch(
    source,
    /currentPropertyArray\.splice\s*\(/,
    `${name} SKU picker must not call array methods on the property map`,
  );
  assert.match(
    source,
    /state\.currentPropertyArray\[propertyId\]\s*=\s*'';/,
    `${name} SKU picker should clear a deselected property in the property map`,
  );
}
assert.match(
  detailSkuSource,
  /<detail-cell :label="label" :value="value" \/>/,
  'the detail SKU row should use its configured 规格 label',
);
// Exercise the normal buy button with the same default property the product API returns.
const page = await readFile(new URL('../pages/goods/components/product-detail.vue', import.meta.url), 'utf8');
assert.match(page, /@tap="onBuyTap"[^>]*>\s*立即购买\s*<\/button>\s*<button[^>]*v-if="pointMode"[^>]*@tap="onExchangeTap"[^>]*>\s*积分兑换/);
assert.match(selectorSource, /@tap="onBuy"[^>]*>\s*立即购买\s*<\/button>\s*<button[^>]*v-if="pointMode"[^>]*:disabled="exchangeSoldOut"[^>]*>\s*积分兑换/);
assert.match(page, /:cash-price-text="priceRangeText"/);
assert.match(selectorSource, /pointMode \? cashPriceText : fen2yuan\(displayPrice.price\)/);
assert.match(selectorSource, /v-if="!pointMode && displayPrice.originalPrice"/);
const tapHandler = page.match(/  function onBuyTap\(\) \{[\s\S]*?\n  \}/)?.[0];
assert.ok(tapHandler);
const invokeBuyTap = new Function('state', 'onBuy', 'sheep', tapHandler + '\nreturn onBuyTap();');
const backendSku = { id: 2001, stock: 3, properties: [{ propertyId: 0, valueId: 0 }] };
const detailState = { goodsInfo: { skus: [backendSku], specType: false }, selectedSku: {}, showSelectSku: false };
const purchases = [];
const warnings = [];
const tap = () => invokeBuyTap(detailState, (sku) => purchases.push(sku), { $helper: { toast: (text) => warnings.push(text) } });
tap();
assert.deepEqual(purchases.map(({ id, goods_num }) => [id, goods_num]), [[2001, 1]]);
assert.equal(detailState.showSelectSku, false);
backendSku.stock = 0;
tap();
assert.equal(purchases.length, 1);
assert.equal(warnings.length, 1);
detailState.goodsInfo.specType = true;
tap();
assert.equal(detailState.showSelectSku, true);
assert.equal(purchases.length, 1);

const { computed, reactive, watch, nextTick } = await import('vue');
const { parse } = await import('vue/compiler-sfc');
const detailSetup = parse(detailSkuSource).descriptor.scriptSetup.content.replace(
  /^\s*import[^;]+;/gm, '',
);
const detailHint = new Function('defineProps', 'computed', detailSetup + '\nreturn value.value;');
function readDetailHint(sku, placeholder) {
  return detailHint(
    (props) => ({ sku, placeholder: placeholder ?? props.placeholder.default }),
    computed,
  );
}
assert.equal(readDetailHint(undefined), '选择');
assert.equal(readDetailHint({ id: 1, properties: [] }), '选择');
assert.equal(readDetailHint(undefined, '产品规格'), '产品规格');
assert.equal(readDetailHint({ id: 1, properties: [] }, '产品规格'), '产品规格');
assert.equal(readDetailHint({ id: 1, properties: [{ propertyName: '重量', valueName: '50g' }] }).trim(), '重量:50g');
const convertStart = goodsSource.indexOf('export function convertProductPropertyList');
const convertEnd = goodsSource.indexOf('\n}', convertStart) + 2;
const convertProductPropertyList = new Function(
  goodsSource.slice(convertStart, convertEnd).replace('export function', 'function') +
    '\nreturn convertProductPropertyList;',
)();
const setup = parse(selectorSource).descriptor.scriptSetup.content.replace(
  /^\s*import\s+[\s\S]*?\s+from\s+'[^']+';/gm,
  '',
);
const makeSku = (id, stock, values) => ({
  id,
  stock,
  properties: values.map((valueId, i) => ({ propertyId: i + 1, valueId })),
});
const skus = [
  makeSku(1, 9, [11, 21, 31]),
  makeSku(2, 2, [11, 21, 32]),
  makeSku(3, 4, [12, 22, 33]),
  makeSku(4, 3, [12, 21, 33]),
  { ...makeSku(5, 1, [11, 21, 34]), inStock: false },
];
const context = {
  computed, reactive, watch, convertProductPropertyList, getDefaultSku,
  ...await import('../sheep/helper/productDetail.mjs'),
  defineEmits: () => () => {},
  defineProps: () => reactive({ member: true, goodsInfo: { skus, specType: true } }),
};
const picker = new Function(
  ...Object.keys(context),
  setup + '\nreturn { state, propertyList, onSelectSku, displayPrice };',
)(...Object.values(context));
skus.forEach((sku) => Object.assign(sku, { price: 10000, memberPrice: 8000 }));
skus[1].activityPrice = 7000;
skus[4].memberPrice = 200;
assert.equal(picker.propertyList.value[2].values.find(({ id }) => id === 34).disabled, true);
assert.equal(picker.displayPrice.value.price, 7000);
assert.equal(picker.displayPrice.value.maxPrice, 8000);
picker.onSelectSku(1, 11);
picker.onSelectSku(2, 21);
assert.equal(
  picker.propertyList.value[2].values.find(({ id }) => id === 33).disabled,
  true,
  'each option must match every selected property',
);
picker.onSelectSku(3, 31);
assert.equal(picker.displayPrice.value.price, 8000);
assert.equal(picker.displayPrice.value.label, '会员价');
picker.state.selectedSku.goods_num = 8;
picker.onSelectSku(3, 32);
assert.equal(picker.state.selectedSku.id, 2);
assert.equal(picker.displayPrice.value.price, 7000);
assert.equal(picker.displayPrice.value.label, '活动价');
assert.equal(picker.state.selectedSku.goods_num, 2, 'quantity fits the newly selected stock');
picker.state.selectedSku.inStock = false;
await nextTick();
assert.equal(picker.state.selectedSku.id, undefined, 'a sold-out selection must not stay active');
assert.deepEqual(picker.state.currentPropertyArray, {});
assert.equal(picker.displayPrice.value.price, 8000);

console.log('single and multiple SKU selection checks passed');
