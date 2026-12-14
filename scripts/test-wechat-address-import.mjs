import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ref, reactive, unref } from 'vue';
import { resolveImportedRegion } from '../sheep/helper/regionSelection.mjs';

const tree = [
  {
    id: 440000,
    name: '广东省',
    children: [
      {
        id: 440100,
        name: '广州市',
        children: [{ id: 440106, name: '天河区' }],
      },
    ],
  },
];
const address = {
  userName: '测试',
  telNumber: '13800000000',
  provinceName: '广东省',
  cityName: '广州市',
  countyName: '天河区',
  detailInfo: '测试路A&B#5 100% %2F',
};

function setupPage(page, dependencies, bindings) {
  const file = new URL(`../pages/user/address/${page}.vue`, import.meta.url);
  const script = readFileSync(file, 'utf8')
    .match(/<script setup>([\s\S]*?)<\/script>/)[1]
    .replace(/^\s*import .*?;$/gm, '')
    .replace(/\/\/ #ifdef H5[\s\S]*?\/\/ #endif/g, '');
  return new Function(...Object.keys(dependencies), script + '\nreturn ' + bindings)(
    ...Object.values(dependencies),
  );
}

function setup(fetchAreas = async () => ({ code: 0, data: tree })) {
  let cache = '';
  let route, loadEdit, callbacks, onNavigate, listener, submitted;
  const channel = {
    once(event, fn) {
      listener = { event, fn };
    },
    emit(event, address) {
      assert.equal(event, listener.event);
      return listener.fn(address);
    },
  };
  const notices = [];
  const dependencies = {
    ref,
    reactive,
    unref,
    resolveImportedRegion,
    phone: {},
    AddressApi: {
      createAddress: async (data) => {
        submitted = data;
        return { code: 0 };
      },
    },
    getCurrentInstance: () => ({ proxy: { getOpenerEventChannel: () => channel } }),
    onShow() {},
    onLoad(fn) {
      loadEdit = fn;
    },
    AreaApi: { getAreaTree: fetchAreas },
    uni: {
      getStorageSync: () => cache,
      setStorageSync: (_, data) => {
        cache = data;
      },
      chooseAddress: (options) => {
        callbacks = options;
      },
    },
    sheep: {
      $helper: { toast: (message) => notices.push(message) },
      $router: {
        go(path, params, options) {
          route = { path, params };
          onNavigate = options.success;
        },
        back() {},
      },
    },
  };
  setupPage('list', dependencies, 'importWechatAddress')();
  const edit = setupPage(
    'edit',
    dependencies,
    '({state, openRegionPicker, addressFormRef, onSave})',
  );
  return {
    ...edit,
    callbacks,
    notices,
    loadEdit,
    async save() {
      edit.addressFormRef.value = { validate: async () => true };
      await edit.onSave();
      return submitted;
    },
    async select(result) {
      callbacks.success(result);
      assert.deepEqual(route, { path: '/pages/user/address/edit', params: { from: 'wechat' } });
      await loadEdit(route.params);
      await onNavigate({ eventChannel: channel });
      return edit.state.model;
    },
  };
}

test('首次导入等待地区数据并完整回填含特殊字符的地址', async () => {
  const model = await setup().select(address);
  assert.equal(model.name, '测试');
  assert.equal(model.mobile, '13800000000');
  assert.equal(model.detailAddress, address.detailInfo);
  assert.equal(model.areaName, '广东省 广州市 天河区');
  assert.equal(model.areaId, 440106);
});

test('未匹配区县时保留联系人，等待手动选择地区', async () => {
  const model = await setup().select({ ...address, countyName: '未知区' });
  assert.equal(model.areaId, undefined);
  assert.equal(model.areaName, '');
  assert.equal(model.name, '测试');
});

test('地区请求失败后仍可重新打开选择器', async () => {
  let attempts = 0;
  const app = setup(async () => {
    if (++attempts === 1) throw new Error('offline');
    return { code: 0, data: tree };
  });
  const model = await app.select(address);
  assert.equal(model.detailAddress, address.detailInfo);
  await app.openRegionPicker();
  assert.equal(app.state.showRegion, true);
  assert.equal(app.state.areas[0].id, 440000);
});

test('用户取消时静默返回，接口失败时给出提示', () => {
  const app = setup();
  app.callbacks.fail({ errMsg: 'chooseAddress:fail cancel' });
  assert.equal(app.notices.length, 0);
  app.callbacks.fail({ errMsg: 'chooseAddress:fail auth deny' });
  assert.equal(app.notices.length, 1);
});

test('导入后保存商城地区编号、收货人和完整门牌备注', async () => {
  const app = setup();
  await app.select(address);
  assert.deepEqual(await app.save(), {
    name: address.userName,
    mobile: address.telNumber,
    areaId: 440106,
    areaName: '广东省 广州市 天河区',
    detailAddress: address.detailInfo,
    defaultStatus: false,
  });
});

test('旧版编码和已解码的地址链接均保留原始百分号', async () => {
  const data = JSON.stringify({ address: address.detailInfo });
  for (const value of [data, encodeURIComponent(data)]) {
    const app = setup();
    await app.loadEdit({ data: value });
    assert.equal(app.state.model.detailAddress, address.detailInfo);
  }
});

test('地址列表请求失败后，页面仍能显示导入入口', async () => {
  for (const getAddressList of [
    async () => false,
    async () => {
      throw new Error('offline');
    },
  ]) {
    let refresh;
    const state = setupPage(
      'list',
      {
        reactive,
        getCurrentInstance: () => ({ proxy: {} }),
        onLoad() {},
        onShow(callback) {
          refresh = callback;
        },
        AddressApi: { getAddressList },
      },
      'state',
    );
    await refresh();
    assert.deepEqual(state.list, []);
    assert.equal(state.loading, false);
  }
});


test('取件地址仅回传给打开地址簿的页面，原有收货地址选择保持兼容', () => {
  const addressInfo = { id: 7 };
  for (const type of ['selectByChannel', 'select', undefined]) {
    const calls = [];
    let load;
    const eventChannel = { emit: (...args) => calls.push(['channel', ...args]) };
    const select = setupPage('list', {
      reactive, onLoad(fn) { load = fn; }, onShow() {},
      getCurrentInstance: () => ({ proxy: { getOpenerEventChannel: () => eventChannel } }),
      uni: { $emit: (...args) => calls.push(['global', ...args]) },
      sheep: { $router: { back: () => calls.push(['back']) } },
    }, 'onSelect');
    load({ type });
    select(addressInfo);
    const target = type === 'selectByChannel' ? 'channel' : 'global';
    assert.deepEqual(calls, type ? [[target, 'SELECT_ADDRESS', { addressInfo }], ['back']] : []);
  }
});

test('退货选址时新增收货地址，返回列表刷新后可选中并回传', async () => {
  const saved = [];
  const calls = [];
  let refresh, load;
  const dependencies = {
    ref, reactive, unref, resolveImportedRegion, phone: {},
    getCurrentInstance: () => ({ proxy: { getOpenerEventChannel: () => ({
      emit: (...args) => calls.push(args),
    }) } }),
    onLoad(callback) { load = callback; },
    onShow(callback) { refresh = callback; },
    AddressApi: {
      getAddressList: async () => ({ code: 0, data: saved.slice() }),
      createAddress: async data => {
        saved.push({ ...data, id: 8 });
        return { code: 0, data: 8 };
      },
    },
    sheep: { $router: { back: () => calls.push(['back']) } },
  };
  const list = setupPage('list', dependencies, '({ state, onSelect })');
  load({ type: 'selectByChannel' });
  await refresh();
  assert.equal(list.state.list.length, 0);

  const edit = setupPage('edit', dependencies, '({ state, addressFormRef, onSave })');
  Object.assign(edit.state.model, { name: '退货人', mobile: '13800000000', areaId: 440106, areaName: '广东省 广州市 天河区', detailAddress: '新寄件地址' });
  edit.addressFormRef.value = { validate: async () => true };
  await edit.onSave();
  await refresh();
  assert.equal(list.state.list[0].detailAddress, '新寄件地址');
  list.onSelect(list.state.list[0]);
  assert.deepEqual(calls, [['back'], ['SELECT_ADDRESS', { addressInfo: saved[0] }], ['back']]);
});

test('从地址编辑页返回后继续使用首次打开地址簿的回传通道', () => {
  const calls = [];
  const originalChannel = { emit: (...args) => calls.push(args) };
  let currentChannel = originalChannel;
  let load;
  const list = setupPage('list', {
    reactive, onLoad(callback) { load = callback; }, onShow() {},
    getCurrentInstance: () => ({ proxy: { getOpenerEventChannel: () => currentChannel } }),
    sheep: { $router: { back() {} } },
  }, '({ onSelect })');
  load({ type: 'selectByChannel' });
  // H5 返回列表时路由 meta 会重建，重新读取会拿到没有监听器的新通道。
  currentChannel = { emit() {} };
  list.onSelect({ id: 8 });
  assert.deepEqual(calls, [['SELECT_ADDRESS', { addressInfo: { id: 8 } }]]);
});
