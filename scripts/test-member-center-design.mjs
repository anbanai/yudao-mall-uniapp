import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parse } from '@vue/compiler-sfc';

const source = await readFile(new URL('../pages/index/user.vue', import.meta.url), 'utf8');
const { descriptor } = parse(source);
const script = descriptor.scriptSetup.content.replace(
  /^\s*import\s+[\s\S]*?\s+from\s+'[^']+';\s*$/gm,
  '',
);
const routes = [];
const userStore = {
  isFormalLogin: false,
  userInfo: {},
  numData: { orderCount: {} },
  updateUserData: async () => {},
};
const sheep = {
  $store: (name) => name === 'app'
    ? { template: { user: { page: { memberCenter: { shortcuts: [
      { key: 'coupon', title: '茶券', section: 'member', path: '/pages/coupon/list', visible: true },
      { key: 'hidden', title: '隐藏', section: 'app', path: '/hidden', visible: false },
      { key: 'waiting-shipment', title: '待发货', section: 'app', orderType: 2, visible: true },
      { key: 'profile', title: '资料', section: 'app', path: '/pages/user/info', visible: true },
    ] } }, components: [] } } }
    : userStore,
  $url: { static: (path) => path },
  $router: { go: (...args) => routes.push(args) },
};
const computed = (getter) => ({ get value() { return getter(); } });
const ref = (value) => ({ value });
const page = new Function(
  'computed', 'ref', 'uni', 'sheep', 'showAuthModal', 'useUserAvatar',
  'onShow', 'onPullDownRefresh', 'onPageScroll',
  `${script}\nreturn { defaultShortcuts, shortcutSections, openConfiguredShortcut };`,
)(computed, ref, { hideTabBar() {} }, sheep, () => {}, () => ({ avatarUrl: '', onAvatarError() {}, retryAvatar() {} }), () => {}, () => {}, () => {});

assert.deepEqual(page.shortcutSections.value.member.map(({ key }) => key), ['coupon']);
assert.deepEqual(page.shortcutSections.value.app.map(({ key }) => key), ['waiting-shipment', 'profile']);
assert.deepEqual(page.shortcutSections.value.order, []);
assert.deepEqual(
  page.defaultShortcuts.filter(({ section }) => section === 'member').map(({ key }) => key),
  ['member-shop', 'points', 'benefits', 'coupon', 'checkin'],
);
assert.match(source, /title="个人中心"/);
assert.match(source, /text: '个人中心'/);
assert.doesNotMatch(source, /title="会员中心"/);
page.openConfiguredShortcut(page.shortcutSections.value.member[0]);
assert.deepEqual(routes[0], ['/pages/coupon/list']);
page.openConfiguredShortcut(page.shortcutSections.value.app[0]);
assert.deepEqual(routes[1], ['/pages/order/list', { type: 2 }]);
assert.match(source, /class="orders-panel"[\s\S]*我的订单/);
assert.match(source, /class="shortcut-panel app-shortcuts"[\s\S]*我的应用/);

console.log('member center design checks passed');
