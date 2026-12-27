import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'vue/compiler-sfc';
import * as renderHelpers from '../sheep/components/s-goods-column/goods-list-render.mjs';
import { isHomeProductSearch } from '../sheep/helper/productSearch.mjs';

const source = readFileSync(new URL('../pages/goods/list.vue', import.meta.url), 'utf8');
const setup = parse(source).descriptor.scriptSetup.content.replace(/^\s*import[\s\S]*?;/gm, '');

async function openList(routes, options = { keyword: '桂花' }, platform = 'mp-weixin') {
  const requests = [];
  const savedKeywords = [];
  const context = {
    reactive: (value) => value,
    defineEmits: () => {},
    sheep: { $platform: {} },
    process: { env: { UNI_PLATFORM: platform } },
    uni: {},
    saveSearchHistory: (_storage, keyword) => savedKeywords.push(keyword),
    getCurrentPages: () => [...routes, 'pages/goods/list'].map((route) => ({ route })),
    onLoad: (load) => load(options),
    onShow: () => {},
    onReachBottom: () => {},
    watch: () => {},
    sessionEpoch: () => 0,
    resetPagination: (page) => Object.assign(page, { pageNo: 1, list: [] }),
    SpuApi: {
      async getSpuPage(params) {
        requests.push(params);
        return { code: 0, data: { list: [], total: 0 } };
      },
    },
    ...renderHelpers,
    isHomeProductSearch,
  };
  const page = new Function(
    ...Object.keys(context),
    setup + '\nreturn { getList, onSearch, onTabsChange }',
  )(...Object.values(context));
  await Promise.resolve();
  return { page, requests, savedKeywords };
}

const home = 'pages/index/index';
const search = 'pages/index/search';

test('首页直搜和搜索页提交在翻页、排序和修改关键词时保留扩展匹配', async () => {
  for (const routes of [[home], [home, search]]) {
    const { page, requests, savedKeywords } = await openList(routes);
    await page.getList(2);
    page.onTabsChange({ index: 1, sort: 'salesCount', order: false });
    page.onSearch('红茶');
    assert.deepEqual(
      requests.map((q) => [q.keyword, q.homeSearch, q.pageNo, q.sortField]),
      [
        ['桂花', true, 1, undefined],
        ['桂花', true, 2, undefined],
        ['桂花', true, 1, 'salesCount'],
        ['红茶', true, 1, 'salesCount'],
      ],
    );
    assert.deepEqual(savedKeywords, ['桂花', '红茶']);
  }
});

test('其他入口、无搜索词的首页跳转和非小程序平台沿用原查询', async () => {
  for (const args of [
    [[]],
    [['pages/index/category']],
    [[home, 'pages/goods/index', search]],
    [[home, 'pages/index/user', search], { keyword: '桂花' }],
    [[home], { categoryId: '1' }],
    [[home, search], { keyword: '桂花' }, 'h5'],
  ]) {
    const { requests } = await openList(...args);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].homeSearch, undefined);
  }
});
