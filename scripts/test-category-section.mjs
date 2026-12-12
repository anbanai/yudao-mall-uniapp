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

test('找茶商品按三列依次排列，末行不足三件时保持列间距', () => {
  const grid = section.match(/\.product-grid\s*\{([^}]+)\}/)?.[1] || '';
  assert.match(grid, /display:\s*grid;/);
  assert.match(grid, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(grid, /column-gap:\s*16rpx;/);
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

test('从商品返回时重复恢复离开前的滚动位置和当前分类', () => {
  const hooks = {};
  let categoryRequests = 0;
  const setup = categoryPage.split('<script setup>')[1].split('</script>')[0]
    .replace(/^  import [\s\S]*?;$/gm, '');
  const mount = new Function(
    'reactive', 'computed', 'getCurrentInstance', 'sheep', 'createScrollIntentTracker',
    'CategoryApi', 'onShow', 'onHide', 'onUnload', 'setTimeout', 'clearTimeout', 'nextTick',
    setup + '\nreturn { state, onRightScroll };',
  );
  const { state, onRightScroll } = mount(
    (value) => value, () => ({}), () => ({}), { $platform: { device: {} } },
    () => ({ invalidate() {}, capture: () => 0, isCurrent: () => true }),
    { getCategoryList() {
      categoryRequests += 1;
      return new Promise(() => {});
    } },
    (fn) => hooks.show = fn, (fn) => hooks.hide = fn, () => {}, () => 1, () => {}, (fn) => fn(),
  );
  hooks.show();
  state.categoryList = [{ id: 1 }, { id: 2 }];
  state.activeMenu = 1;
  const binding = categoryPage.match(/class="goods-list-scroll"[^>]*:scroll-top="state\.(\w+)"/)?.[1];
  assert.ok(binding, '右侧滚动区应接收返回时恢复的位置');
  for (const top of [735, 735, 960]) {
    onRightScroll({ detail: { scrollTop: top } });
    hooks.hide();
    assert.equal(state[binding], undefined);
    onRightScroll({ detail: { scrollTop: 0 } });
    hooks.show();
    assert.equal(state[binding], top);
    assert.equal(state.activeMenu, 1);
    assert.equal(categoryRequests, 1);
  }
});
