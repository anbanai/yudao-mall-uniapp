import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const section = readFileSync(new URL('../pages/index/components/category-section.vue', import.meta.url), 'utf8');
const categoryPage = readFileSync(new URL('../pages/index/category.vue', import.meta.url), 'utf8');

test('找茶分类区不重复展示横幅标题和分类标题', () => {
  assert.doesNotMatch(section, /class="category-banner-title"/);
  assert.doesNotMatch(section, /class="category-title"/);
});

test('找茶商品图片正方形裁切展示', () => {
  assert.match(section, /class="product-image"[\s\S]*?mode="aspectFill"/);
  assert.match(section, /\.product-image-box\s*\{[^}]*padding-top:\s*100%/);
});

test('找茶分类横幅与商品列表保持清晰间距', () => {
  assert.match(section, /\.category-banner\s*\{[^}]*margin-bottom:\s*16rpx;/);
});

test('找茶页左侧菜单与右侧分类内容从同一顶部基准开始', () => {
  assert.match(categoryPage, /\.category-body\s*\{\s*position:\s*relative;/);
  assert.match(categoryPage, /\.side-menu-wrap\s*\{[^}]*position:\s*absolute;[^}]*top:\s*0;/);
  assert.doesNotMatch(categoryPage, /sideMenuTop/);
});

test('找茶页搜索框显示并绑定搜索提交事件', () => {
  assert.match(categoryPage, /<uni-search-bar[\s\S]*?placeholder="搜索商品"[\s\S]*?@confirm="onSearch"/);
  assert.match(categoryPage, /function onSearch\(event\)[\s\S]*?sheep\.\$router\.go\('\/pages\/goods\/list', \{ keyword: keyword\.trim\(\) \}\)/);
});

test('返回找茶页时保留当前分类和滚动位置', () => {
  assert.match(categoryPage, /let hasLoaded = false;/);
  assert.match(categoryPage, /onShow\(\(\) => \{\s*if \(hasLoaded\) return;\s*hasLoaded = true;\s*void getList\(\);\s*\}\)/);
  assert.equal((categoryPage.match(/hasLoaded = false;/g) || []).length, 3);
});
