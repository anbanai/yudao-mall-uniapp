import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { compile, createSSRApp } from 'vue';
import { parse } from 'vue/compiler-sfc';
import { renderToString } from 'vue/server-renderer';
import * as prices from '../sheep/helper/productDetail.mjs';

const sku = { id: 1, stock: 2, price: 10000, memberPrice: 8000, activityPrice: 9000 };
const display = (item, loggedIn = true) => prices.getGoodsDisplayPrice(item, item, {}, loggedIn);

test('按当前用户报价择优，同价标会员价，游客忽略会员价', () => {
  for (const [item, loggedIn, label, price] of [
    [sku, true, '会员价', 8000],
    [{ ...sku, memberPrice: 7500 }, true, '会员价', 7500],
    [{ ...sku, activityPrice: 8000 }, true, '会员价', 8000],
    [{ ...sku, activityPrice: 7000 }, true, '活动价', 7000],
    [{ ...sku, activityPrice: 0 }, true, '活动价', 0],
    [sku, false, '活动价', 9000],
    [{ ...sku, memberPrice: null }, true, '活动价', 9000],
  ]) {
    assert.deepEqual(display(item, loggedIn), { label, price, originalPrice: 10000 });
  }
  for (const memberPrice of [null, undefined, 10000]) {
    assert.deepEqual(display({ id: 1, price: 10000, memberPrice }), { label: '正常价格', price: 10000 });
  }
  assert.deepEqual(display({ id: 1, price: 10000, promotionPrice: 0 }), {
    label: '正常价格', price: 10000,
  });
});

test('未选规格汇总有货规格的实际价格区间，混合优惠不误标为单一活动', () => {
  const second = { id: 2, stock: 1, price: 20000, memberPrice: 16000 };
  const product = { price: 500, skus: [sku, second, { id: 3, stock: 0, price: 500 }] };
  product.skus.push({ id: 4, stock: 1, inStock: false, price: 100 }, { id: 5, stock: 1 });
  assert.deepEqual(prices.getGoodsDisplayPrice({}, {}, product), {
    label: '会员价', price: 8000, maxPrice: 16000, originalPrice: 10000, originalMaxPrice: 20000,
  });
  second.activityPrice = 12000;
  assert.deepEqual(prices.getGoodsDisplayPrice({}, {}, product), {
    label: '优惠价', price: 8000, maxPrice: 12000, originalPrice: 10000, originalMaxPrice: 20000,
  });
  assert.deepEqual(display(second), { label: '活动价', price: 12000, originalPrice: 20000 });
  const sold = product.skus[3];
  assert.deepEqual(
    prices.getGoodsDisplayPrice(sold, sold, product),
    prices.getGoodsDisplayPrice({}, {}, product),
  );
  assert.deepEqual(prices.getGoodsDisplayPrice({}, {}, product, false), {
    label: '活动价', price: 9000, maxPrice: 12000, originalPrice: 10000, originalMaxPrice: 20000,
  });
});

test('商品卡价格、划线价和参考会员价取同一有货规格', () => {
  const list = [
    { ...sku, inStock: false, activityPrice: 100 },
    { id: 2, price: 6500, inStock: true },
    { id: 3, price: 12000, memberPrice: 9600, activityPrice: 6000, inStock: true },
  ];
  assert.deepEqual(prices.getCardDisplayPrice(list), {
    label: '活动价', price: 6000, originalPrice: 12000, memberPrice: 9600, activityPrice: 6000,
  });
  list[2].activityPrice = 7000;
  assert.deepEqual(prices.getCardDisplayPrice(list), { label: '正常价格', price: 6500 });
  assert.deepEqual(prices.getCardDisplayPrice([{ ...sku, inStock: false, memberPrice: null }]), {
    label: '活动价', price: 9000, originalPrice: 10000, activityPrice: 9000,
  });
});

test('普通商品卡片固定展示活动价、正常价和会员价，价格高低不改变位置', async () => {
  const path = new URL('../sheep/components/s-goods-column/goods-price.vue', import.meta.url);
  const { descriptor } = parse(readFileSync(path, 'utf8'));
  const render = compile(descriptor.template.content, { isCustomElement: () => true });
  const renderQuote = async (quote) => renderToString(createSSRApp({
    render,
    setup: () => ({
      quote, sheep: { $url: { static: (url) => url } },
      fen2yuanSimple: (price) => String(price / 100),
      priceUnit: '¥', fen2yuan: (price) => (price / 100).toFixed(2),
    }),
  }));
  const text = (html) => html.replace(/<[^>]*>|\s/g, '');
  for (const activityPrice of [7000, 8000, 9000, 0]) {
    const quote = prices.getCardDisplayPrice([{ ...sku, activityPrice }]);
    assert.equal(quote.price, Math.min(activityPrice, 8000));
    const html = await renderQuote(quote);
    assert.equal(text(html), '活动价¥' + (activityPrice / 100).toFixed(2) + '¥100.00会员价¥80');
    assert.match(html, /class="offer"[^>]*>.*<text class="regular"/s);
  }
  const sale = await renderQuote(prices.getCardDisplayPrice([sku], false));
  assert.equal(text(sale), '活动价¥90.00¥100.00');
  assert.match(sale, /<\/view>\s*<view class="regular"/);
  const member = await renderQuote(prices.getCardDisplayPrice([{ ...sku, activityPrice: null, memberPrice: 7995 }]));
  assert.equal(text(member), '¥100.00会员价¥79.95');
  assert.doesNotMatch(member, /class="regular"/);
  assert.equal(text(await renderQuote({ price: 10000 })), '¥100.00');
  assert.match(await renderQuote({ point: 120, pointPrice: 300 }), /120\+¥3\.00/);
  assert.match(await renderQuote({ legacy: true, price: 6000 }), /60\.00/);
});

test('报价按商品批量请求，切换账号后旧响应不能覆盖新等级价格', async () => {
  const { reactive, ref, watch, effectScope, nextTick } = await import('vue');
  const { invalidateSession, sessionEpoch, isCurrentSession } = await import('../sheep/helper/sessionEpoch.mjs');
  const read = (name) => readFileSync(new URL('../sheep/hooks/' + name, import.meta.url), 'utf8');
  const append = read('useGoods.js').match(/export function appendSettlementProduct[\s\S]*?\n}/)[0];
  const appendSettlementProduct = new Function(...Object.keys(prices),
    append.replace('export ', '') + '\nreturn appendSettlementProduct;')(...Object.values(prices));
  const user = reactive({ isLogin: true });
  const calls = [];
  const refreshKey = ref(0);
  const context = {
    watch, ref, inject: () => refreshKey, sessionEpoch, isCurrentSession, appendSettlementProduct,
    sheep: { $store: () => user },
    OrderApi: { getSettlementProduct: (ids) => new Promise((resolve) => calls.push({ ids, resolve })) },
  };
  const hook = read('useProductQuotes.js').replace(/^import .*;$/gm, '').replace('export ', '');
  const useProductQuotes = new Function(...Object.keys(context), hook + '\nreturn useProductQuotes;')(
    ...Object.values(context),
  );
  const items = ref([{ id: 1 }, { id: 2 }]);
  const scope = effectScope();
  scope.run(() => useProductQuotes(() => items.value, () => {
    items.value = [{ id: 1 }, { id: 2 }];
  }));
  const reply = (i, memberPrice) => calls[i].resolve({ code: 0, data: [
    { spuId: 1, skus: [{ ...sku, inStock: true, memberPrice }] },
  ] });
  assert.deepEqual(calls.map(({ ids }) => ids), ['1,2']);
  invalidateSession();
  await nextTick();
  reply(1, 7500);
  await nextTick();
  assert.equal(items.value[0].cardPrice.price, 7500);
  reply(0, 7000);
  await nextTick();
  assert.equal(items.value[0].cardPrice.price, 7500);
  refreshKey.value++;
  await nextTick();
  reply(2, 6000);
  await nextTick();
  assert.equal(items.value[0].cardPrice.price, 6000);
  user.isLogin = false;
  await nextTick();
  assert.equal(items.value[0].cardPrice, undefined);
  reply(3, 6000);
  await nextTick();
  assert.deepEqual(items.value[0].cardPrice, {
    label: '活动价', price: 9000, originalPrice: 10000, activityPrice: 9000,
  });
  scope.stop();
});

for (const memberShop of [false, true]) {
  test(`${memberShop ? '会员商城' : '普通列表'}返回后分批更新，首次加载的延迟报价不能覆盖刷新结果`, async () => {
    const { reactive, watch, effectScope, nextTick } = await import('vue');
    const helpers = await import('../sheep/components/s-goods-column/goods-list-render.mjs');
    const page = readFileSync(new URL('../pages/goods/list.vue', import.meta.url), 'utf8');
    const script = parse(page).descriptor.scriptSetup.content.replace(/^  import [\s\S]*?;/gm, '');
    let show;
    const calls = [];
    const context = {
      ...helpers, reactive, watch, sessionEpoch: () => 0, defineEmits: () => {},
      onLoad: () => {}, onReachBottom: () => {}, onShow: (fn) => { show = fn; },
      sheep: { $platform: {}, $store: () => ({ isLogin: true }) },
      SpuApi: { getSpuPage: async () => ({ code: 0, data: { total: 1, list: [{ id: 1 }] } }) },
      ActivityApi: { getProductOffers: async () => ({ code: 0, data: [] }) },
      OrderApi: { getSettlementProduct: (ids) => new Promise((resolve) => calls.push({ ids, resolve })) },
      appendSettlementProduct: (items, data) => { items[0].memberPrice = data; },
    };
    const scope = effectScope();
    const { state, getList } = scope.run(() =>
      new Function(...Object.keys(context), script + '\nreturn { state, getList };')(...Object.values(context)),
    );
    state.memberShop = memberShop;
    show();
    await getList();
    const list = state.pagination.list;
    for (let id = 2; id <= 51; id++) list.push({ id });
    show();
    assert.equal(calls[0].ids, '1');
    assert.deepEqual(calls.slice(1).flatMap(({ ids }) => ids.split(',')), list.map((p) => String(p.id)));
    assert.equal(calls.length, 3);
    calls[1].resolve({ code: 0, data: 7500 });
    await nextTick();
    calls[0].resolve({ code: 0, data: 8000 });
    await nextTick();
    assert.equal(list[0].memberPrice, 7500);
    scope.stop();
  });
}

test('普通商品购买按钮共用黑框透明底，积分兑换使用深色填充和白字', () => {
  const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const home = read('sheep/components/s-goods-card/s-goods-card.vue');
  const buttons = read('sheep/scss/style/_purchase-buttons.scss');
  assert.match(home, /btnBuy\.type === 'text'\) \{[^}]+background: 'transparent'[^}]+border: '1px solid #222'[^}]+color: '#222'[^}]+fontWeight: 700/);
  assert.match(buttons, /\.add-btn,\s*\.buy-btn\s*\{[^}]+background: transparent;[^}]+color: #222;[^}]+border: 1px solid #222;/);
  assert.match(buttons, /\.buy-btn\s*\{\s*font-weight: 700/);
  assert.match(buttons, /\.point-actions[^{]*\{[\s\S]*?\.buy-btn\s*\{[^}]*background: #333;[^}]*color: #fff;/);
  for (const path of ['pages/goods/components/product-detail.vue', 'sheep/components/s-select-sku/s-select-sku.vue']) {
    const source = read(path);
    assert.match(source, /purchase-actions[^"\n]*"[^>]*'point-actions': pointMode/);
    assert.ok(source.includes("@import '@/sheep/scss/style/_purchase-buttons.scss'"));
    assert.doesNotMatch(source, /ui-Shadow-Main/);
    assert.match(source, /pointMode \? 'add-btn' : 'buy-btn'/);
  }
});
