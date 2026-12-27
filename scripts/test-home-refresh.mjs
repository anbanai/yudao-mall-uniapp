import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { setImmediate } from 'node:timers/promises';
import { parse } from 'vue/compiler-sfc';
import { useActivityProducts } from '../sheep/components/s-block-item/block-item.mjs';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
function setup(file, bindings, result = '') {
  const source = read(file);
  const script = file.endsWith('.vue') ? parse(source).descriptor.scriptSetup.content : source;
  const code = script.replace(/ *\/\/ #ifdef (?:H5|APP-PLUS)\b[\s\S]*?\/\/ #endif/g, '')
    .replace(/^\s*import [\s\S]*?;$/gm, '').replace(/^export default .*;$/gm, '').replace(/^export /gm, '');
  return new Function(...Object.keys(bindings), code + '\nreturn {' + result + '};')(...Object.values(bindings));
}

function homeFixture(path = 'pages/index/index') {
  const hooks = {};
  const requests = [];
  let stopped = 0;
  const readTemplate = (id) => new Promise((resolve, reject) => requests.push({
    id, reject, finish: (name) => resolve({ code: 0, data: { home: { name, components: [] }, user: { name } } }),
  }));
  const uni = { hideTabBar() {}, getAccountInfoSync: () => ({}), stopPullDownRefresh() { stopped++; } };
  const store = setup('sheep/store/app.js', {
    reactive, ref, uni, getTenantId: () => 1, console: { warn() {} }, defineStore: (_, options) => ({ ...options.state(), ...options.actions }),
    DiyApi: { getUsedDiyTemplate: () => readTemplate(), getDiyTemplate: readTemplate },
    $router: { error: assert.fail }, $platform: { checkNetwork: async () => true },
    sys: () => ({ setTheme() {} }), user: () => ({}), ConfigApi: { getValueByKey: async () => null },
    baseUrl: '/', cdnUrl: '', ossOrigin: '', filesystem: '', h5Url: '',
  }, 'app, tenantReady, homeRefresh');
  store.app.template.home = { name: '旧缓存', components: [] };
  const common = { uni, homeRefresh: store.homeRefresh };
  setup('App.vue', { ...common, onLaunch() {}, onShow(fn) { hooks.appShow = fn; },
    OrderApi: {}, handleWechatReceiptReturn: async () => {} });
  hooks.appShow({ path });
  const page = setup('pages/index/index.vue', {
    ...common, ref, computed, provide() {}, sheep: { $store: (key) => key === 'app' ? store.app : {} },
    onLoad(fn) { hooks.load = fn; }, onShow(fn) { hooks.show = fn; },
    onPullDownRefresh(fn) { hooks.pull = fn; },
  }, 'homeTemplateReady, productQuoteRefresh, couponRefreshKey');
  hooks.load({});
  store.tenantReady.value = true;
  return { ...hooks, ...page, requests, app: store.app, refresh: store.homeRefresh, stopped: () => stopped };
}

test('冷启动只用初始化请求，站内返回只补报价和领券状态，微信每次唤醒立即刷新', async () => {
  const home = homeFixture();
  assert.equal(home.homeTemplateReady.value, false, '不提前挂载旧装修的活动');
  const launch = home.app.init();
  await home.show();
  await setImmediate();
  assert.equal(home.requests.length, 1);
  home.requests.shift().finish('冷启动');
  await launch;
  assert.equal(home.homeTemplateReady.value, true);
  await home.show();
  assert.equal(home.requests.length, 0);
  assert.equal(home.productQuoteRefresh.value, 1);
  assert.equal(home.couponRefreshKey.value, 1);
  for (const name of ['活动一', '活动二']) {
    home.appShow({});
    const shown = home.show();
    assert.equal(home.requests.length, 1);
    home.requests.shift().finish(name);
    await shown;
    assert.equal(home.app.template.home.name, name);
  }
  assert.equal(home.refresh.version, 3);
  await home.show();
  assert.equal(home.requests.length, 0, '前台标记只能消费一次');
});

test('从微信先进入其他页，首页可见时再请求。旧响应和失败不覆盖新模板', async () => {
  const home = homeFixture('pages/goods/index');
  assert.equal(home.requests.length, 0);
  const first = home.show();
  home.appShow({});
  const second = home.show();
  assert.equal(home.requests.length, 2);
  home.requests[1].finish('新活动');
  await second;
  home.requests[0].finish('过时的活动');
  await first;
  const pull = home.pull();
  assert.equal(home.stopped(), 0);
  home.requests[2].reject(new Error('offline'));
  await pull;
  assert.equal(home.stopped(), 1);
  assert.equal(home.app.template.home.name, '新活动');
  assert.equal(home.refresh.version, 1);
});

test('冷启动的请求未结束就重新打开，最新模板仍能完成初始化', async () => {
  const home = homeFixture();
  const launch = home.app.init();
  await home.show();
  await setImmediate();
  home.appShow({});
  const resumed = home.show();
  home.requests[1].finish('新模板');
  await resumed;
  home.requests[0].finish('旧模板');
  await launch;
  assert.equal(home.app.template.home.name, '新模板');
  assert.equal(home.app.template.user.name, '新模板');
});

test('所有动态装修组件均接收刷新标记', () => {
  const block = read('sheep/components/s-block-item/s-block-item.vue');
  for (const tag of ['goods-card', 'product-list', 'goods-category', 'goods-group', 'member-shop',
    'groupon-block', 'seckill-block', 'point-block', 'richtext-block']) {
    assert.match(block.match(new RegExp('<s-' + tag + '\\s[^>]*>'))?.[0] || '', /:refresh-key="refreshKey"/, tag);
  }
});

for (const type of ['seckill', 'groupon']) {
  test(type + ' 活动 ID 不变仍更新，同一轮只请求一次，过时结果不能回写', async () => {
    const props = reactive({ data: { activityIds: [7], layoutType: 'oneColBigImg' }, styles: {}, refreshKey: 1 });
    const calls = [];
    const readActivities = (ids) => new Promise((resolve) => calls.push({ ids,
      finish: (price) => resolve({ code: 0, data: [{ id: Number(ids), spuId: 9, combinationPrice: price, seckillPrice: price }] }),
    }));
    const batches = [];
    const { state } = setup('sheep/components/s-' + type + '-block/s-' + type + '-block.vue', {
      defineProps: () => props, computed, useActivityProducts,
      CombinationApi: { getCombinationActivityListByIds: readActivities },
      SeckillApi: { getSeckillActivityListByIds: readActivities },
      SpuApi: {
        getSpuDetail: assert.fail,
        async getSpuListByIds(ids) {
          batches.push(ids);
          return { code: 0, data: [{ id: 9, price: 100 }] };
        },
      },
    }, 'state');
    calls[0].finish(80);
    await setImmediate();
    assert.equal(state.spuList[0].price, 80);
    props.refreshKey++;
    await nextTick();
    assert.equal(calls.length, 2);
    assert.equal(state.spuList[0].price, 80, '请求期间保留上次活动');
    props.data = { ...props.data, activityIds: [8] };
    props.refreshKey++;
    await nextTick();
    assert.deepEqual(calls.map((item) => item.ids), ['7', '7', '8']);
    calls[2].finish(60);
    await setImmediate();
    calls[1].finish(70);
    await setImmediate();
    assert.deepEqual(state.spuList.map((card) => [card.activityId, card.price]), [[8, 60]]);
    assert.deepEqual(batches, ['9', '9']);
    props.data.activityIds = [];
    await nextTick();
    assert.deepEqual(state.spuList, []);
  });
}

for (const kind of ['group', 'category']) {
  test(kind + ' 模板和刷新标记同时变化时只刷新一次，保留当前分组和已有列表', async () => {
    const apiName = kind === 'group' ? 'Group' : 'Category';
    const file = 'sheep/components/s-goods-' + kind + '/';
    const helpers = await import('../' + file + 'product-' + kind + '.mjs');
    const data = { [kind + 'Ids']: [1, 2] };
    const props = reactive({ data, refreshKey: 1 });
    const metadata = [];
    const getPage = async () => ({ code: 0, data: { list: [{ id: 42 }] } });
    const api = {
      ['get' + apiName + 'ListByIds']: () => new Promise((resolve) => metadata.push((items = [{ id: 1 }, { id: 2 }]) =>
        resolve({ code: 0, data: items }))),
      getGroupSpuPage: getPage, getSpuPage: getPage,
    };
    const block = setup(file + 's-goods-' + kind + '.vue', {
      ...helpers, computed, ref, watch, defineProps: () => props, useProductQuotes() {},
      onMounted(fn) { fn(); }, onUnmounted() {}, GroupApi: api, CategoryApi: api, SpuApi: api,
    }, 'activeIndex, goodsList, handleTabChange, isLoading');
    metadata[0]();
    await setImmediate();
    block.handleTabChange(kind === 'group' ? 1 : { index: 1 });
    await setImmediate();
    props.data = structuredClone(data);
    props.refreshKey++;
    await nextTick();
    assert.equal(metadata.length, 2);
    assert.equal(block.goodsList.value[0].id, 42);
    metadata[1]();
    await setImmediate();
    assert.equal(block.activeIndex.value, 1);
    props.data = { [kind + 'Ids']: [5] };
    props.refreshKey++;
    await nextTick();
    metadata[2]([]);
    await setImmediate();
    assert.equal(block.isLoading.value, false);
    assert.equal(block.goodsList.value.length, 0);
  });
}

test('首页商品栏静默刷新期间保留商品，失败后保留原列表，成功返回空列表则清空', async () => {
  const { createProductListState, createProductListSource } =
    await import('../sheep/components/s-goods-group/group-source.mjs');
  const props = reactive({ data: { spuIds: [1] }, refreshKey: 1 });
  const reads = [];
  const list = setup('sheep/components/s-product-list/s-product-list.vue', {
    createProductListState, createProductListSource, computed, reactive, watch, defineProps: () => props,
    useProductQuotes() {}, onUnmounted() {}, GroupApi: {},
    SpuApi: { getSpuListByIds: () => new Promise((resolve) => reads.push(resolve)) },
  }, 'state');
  reads[0]({ code: 0, data: [{ id: 1 }] });
  await setImmediate();
  props.refreshKey++;
  await nextTick();
  assert.equal(list.state.loading, false);
  assert.equal(list.state.list.length, 1);
  reads[1]({ code: 500 });
  await setImmediate();
  assert.equal(list.state.error, false);
  assert.equal(list.state.list.length, 1);
  props.refreshKey++;
  await nextTick();
  reads[2]({ code: 0, data: [] });
  await setImmediate();
  assert.equal(list.state.list.length, 0);
});
