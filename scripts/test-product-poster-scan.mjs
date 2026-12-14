import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

function loadModule(path, dependencies) {
  const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  return runInNewContext(source.replace(/^import .*;$/gm, '').replace('export default ', 'module.exports = ') + '\nmodule.exports', {
    ...dependencies, module: {},
  });
}

function setup() {
  const storage = new Map();
  const bindings = [];
  const routes = [];
  const app = { platform: { share: { methods: ['forward'] } } };
  const user = { isLogin: true, userInfo: { id: 27 } };
  const share = loadModule('sheep/platform/share.js', {
    $store: (key) => key === 'app' ? app : user,
    $platform: { name: 'WechatMiniProgram' },
    $url: { cdn: (url) => url },
    $router: { go: (page, { id }) => routes.push([page, id]) },
    SharePageEnum: {
      HOME: { value: '1', page: '/pages/index/index' },
      GOODS: { value: '2', page: '/pages/goods/index' },
    },
    uni: {
      setStorageSync: (key, value) => storage.set(key, value),
      getStorageSync: (key) => storage.get(key),
      removeStorageSync: (key) => storage.delete(key),
    },
    BrokerageApi: { bindBrokerageUser: async ({ bindUserId }) => {
      bindings.push(bindUserId);
      return { data: true };
    } },
  });
  return { share, storage, bindings, routes };
}

test('商品海报和好友转发分别标记来源，扫码打开同一商品并保留推广员', async () => {
  const { share, bindings, routes } = setup();
  const info = share.getShareInfo({ params: { page: '2', query: 88 } }, { type: 'goods', price: '99' });
  let scene;
  const goods = loadModule('sheep/components/s-share-modal/canvas-poster/poster/goods.js', {
    formatImageUrlProtocol: (url) => url,
    getWxaQrcode: async (path, query) => {
      assert.equal(path, 'pages/index/index');
      scene = query;
      return 'qr-image';
    },
  });
  await goods({ width: 772, shareInfo: info });
  assert.equal(scene, 'spm=27.2.88.3.2');
  assert.equal(info.forward.path, 'pages/index/index?spm=27.2.88.3.1');
  await share.decryptSpm(scene.slice(4));
  assert.deepEqual(bindings, ['27']);
  assert.deepEqual(routes, [['/pages/goods/index', '88']]);
});

test('已登录用户扫描后台公共码直接进入商品，并保留待绑定的有效推广员', async () => {
  const { share, storage, bindings, routes } = setup();
  storage.set('shareId', '27');
  await share.decryptSpm('0.2.88.3.2');
  assert.deepEqual(bindings, []);
  assert.equal(storage.get('shareId'), '27');
  assert.deepEqual(routes, [['/pages/goods/index', '88']]);
});

test('旧版写入的公共码编号在登录时跳过绑定', async () => {
  const { share, storage, bindings } = setup();
  storage.set('shareId', '0');
  await share.bindBrokerageUser();
  assert.deepEqual(bindings, []);
});
