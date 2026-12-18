import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../sheep/platform/share.js', import.meta.url), 'utf8');
const app = {
  info: { name: '好茶引力' },
  platform: { share: { methods: ['forward'], cover: {}, forwardInfo: {}, linkAddress: '' } },
};
const context = vm.createContext({
  $store: (name) => (name === 'app' ? app : { isLogin: false }),
  $platform: { name: 'WechatMiniProgram' },
  $url: { cdn: (value) => value },
  SharePageEnum: { HOME: { value: '1' }, USER: { value: '7' }, CUSTOM: { value: '8' } },
});
vm.runInContext(
  source.replace(/^import .*;\n/gm, '').replace('export default {', 'globalThis.share = {'),
  context,
);
const getShareInfo = context.share.getShareInfo;

assert.equal(
  getShareInfo({ sharePage: 'home' }).title,
  '好茶引力',
  'legacy cover-only configuration uses the shop name',
);
app.platform.share.cover = {
  default: 'default.jpg',
  home: 'home.jpg',
  pages: { 'page:123': 'page.jpg' },
  defaultTitle: '发现一杯好茶',
  homeTitle: '白茶溯源专场',
  userTitle: '邀你一起品茶',
  pageTitles: { 'page:123': '茶山直播' },
};
assert.equal(getShareInfo({ sharePage: 'home' }).title, '白茶溯源专场');
assert.equal(getShareInfo({ sharePage: 'user' }).title, '邀你一起品茶');
assert.equal(getShareInfo({ sharePage: 'page:123' }).title, '茶山直播');
assert.equal(getShareInfo({ sharePage: 'page:456' }).title, '发现一杯好茶');
assert.equal(getShareInfo().title, '发现一杯好茶');
assert.equal(
  getShareInfo({ title: ' 商品名称 ', image: 'goods.jpg', sharePage: 'home' }).title,
  '商品名称',
);
assert.equal(getShareInfo({ title: ' \n ', sharePage: 'home' }).title, '白茶溯源专场');
assert.equal(getShareInfo({ sharePage: 'home' }).image, 'home.jpg');
assert.equal(getShareInfo({ sharePage: 'page:123' }).image, 'page.jpg');
assert.equal(getShareInfo({ title: '商品名称', image: 'goods.jpg' }).image, 'goods.jpg');
assert.match(getShareInfo({ sharePage: 'page:123' }).forward.path, /spm=0\.8\.123\.3\.1/);
app.platform.share.cover.homeTitle = ' ';
assert.equal(getShareInfo({ sharePage: 'home' }).title, '发现一杯好茶');
app.platform.share.cover.defaultTitle = '';
assert.equal(getShareInfo({ sharePage: 'home' }).title, '好茶引力');
app.platform.share.cover = { defaultTitle: '', homeTitle: '' };
assert.equal(getShareInfo({ sharePage: 'home' }).title, '好茶引力');
console.log('share title configuration behavior checks passed');
