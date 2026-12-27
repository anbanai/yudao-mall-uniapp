import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  addSearchHistory,
  getSearchHistoryCutoff,
  normalizeHotSearchKeywords,
  normalizeSearchHistory,
  updateSearchHistory,
  SEARCH_HISTORY_STORAGE_KEY,
} from '../pages/index/search-history.mjs';

const now = new Date(2026, 4, 31, 12).getTime();
const cutoff = getSearchHistoryCutoff(now);
assert.equal(new Date(cutoff).getDate(), 28);
assert.equal(new Date(cutoff).getMonth(), 1);

assert.deepEqual(
  normalizeSearchHistory(
    [
      { keyword: '过期关键词', searchedAt: cutoff - 1 },
      { keyword: '三个月边界', searchedAt: cutoff },
      { keyword: '新关键词', searchedAt: now - 1 },
      { keyword: '新关键词', searchedAt: now - 2 },
      { keyword: '未来关键词', searchedAt: now + 1 },
      '无时间戳的旧记录',
      { keyword: '   ', searchedAt: now },
    ],
    now,
  ),
  [
    { keyword: '新关键词', searchedAt: now - 1 },
    { keyword: '三个月边界', searchedAt: cutoff },
  ],
);

const history = Array.from({ length: 12 }, (_, index) => ({
  keyword: `关键词${index}`,
  searchedAt: now - index - 1,
}));
const updatedHistory = addSearchHistory(history, ' 关键词5 ', now);
assert.equal(updatedHistory.length, 12);
assert.deepEqual(updatedHistory[0], { keyword: '关键词5', searchedAt: now });
assert.equal(updatedHistory.filter(({ keyword }) => keyword === '关键词5').length, 1);
assert.deepEqual(normalizeHotSearchKeywords('["绿茶", "红茶", "绿茶"]'), ['绿茶', '红茶']);
assert.deepEqual(normalizeHotSearchKeywords('绿茶，红茶, 白茶'), ['绿茶', '红茶', '白茶']);

let storedHistory = [];
const storage = {
  getStorageSync(key) {
    assert.equal(key, SEARCH_HISTORY_STORAGE_KEY);
    return storedHistory;
  },
  setStorageSync(key, value) {
    assert.equal(key, SEARCH_HISTORY_STORAGE_KEY);
    storedHistory = value;
  },
};
assert.deepEqual(updateSearchHistory(storage, ' 首页搜索 ', now), [
  { keyword: '首页搜索', searchedAt: now },
]);
storedHistory.push({ keyword: '已过期', searchedAt: cutoff - 1 });
assert.deepEqual(updateSearchHistory(storage, undefined, now), [
  { keyword: '首页搜索', searchedAt: now },
]);
assert.equal(storedHistory.length, 1);

const searchPage = readFileSync(
  fileURLToPath(new URL('../pages/index/search.vue', import.meta.url)),
  'utf8',
);
const goodsListPage = readFileSync(
  fileURLToPath(new URL('../pages/goods/list.vue', import.meta.url)),
  'utf8',
);
assert.match(searchPage, /v-model="state\.keyword"/);
assert.match(searchPage, /onShow\(loadSearchHistory\)/);
assert.doesNotMatch(searchPage, /updateSearchHistory\(uni, keyword\)/);
assert.match(searchPage, /v-for="item in visibleHistoryList"/);
assert.match(searchPage, /v-if="canExpandHistory"/);
assert.match(searchPage, /热门搜索/);
assert.match(searchPage, /@tap="onSearch\(item\)"/);
assert.match(searchPage, /HOT_SEARCH_CONFIG_KEY/);
assert.match(goodsListPage, /updateSearchHistory\(uni, state\.keyword\)/);

console.log('Search keyword history tests passed.');
