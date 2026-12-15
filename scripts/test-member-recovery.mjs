import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { renderToString } from 'vue/server-renderer';
import { compile, createSSRApp, computed, nextTick, reactive, ref, watch } from 'vue';
import { createRecovery, discountText, getMemberProgress, getRecoveryMessage } from '../sheep/helper/member.mjs';

const source = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const levels = [1, 2, 3, 4, 5].map((level) => ({ level, consumptionThreshold: level * 10000, discountPercent: 100 - level }));
for (const tier of levels) {
  test(`第 ${tier.level} 档按消费门槛展示，只应用当前折扣`, () => {
    const reversed = levels.toReversed();
    const progress = getMemberProgress({ point: 9999, experience: 99999, level: { level: tier.level } }, reversed);
    assert.deepEqual(progress.levels, levels);
    assert.equal(reversed[0].level, 5);
    assert.equal(progress.next?.level, tier.level < 5 ? tier.level + 1 : undefined);
    assert.equal(progress.next?.consumptionThreshold, tier.level < 5 ? (tier.level + 1) * 10000 : undefined);
    assert.equal(progress.isHighest, tier.level === 5);
    assert.equal(discountText(progress.discount), `会员折扣 ${tier.discountPercent / 10} 折`);
  });
}
test('未定级、空配置和下一档消费门槛', () => {
  const progress = getMemberProgress({ experience: 30000, point: 4000 }, levels);
  assert.equal(progress.next.consumptionThreshold, 10000);
  assert.equal(getMemberProgress({ level: levels[0] }, []).isHighest, false);
  assert.equal(getMemberProgress({ experience: 99999, level: levels[1] }, levels).next.level, 3);
  assert.match(discountText(null), /暂不可用/);
  assert.match(discountText(100), /暂无会员折扣/);
});

const authorized = (code) => ({ detail: { errMsg: 'getPhoneNumber:ok', code } });
function harness(overrides = {}) {
  const state = { busy: false, needsRefresh: false, message: '' };
  const calls = { login: 0, codes: [], refresh: 0 };
  const handlers = createRecovery(state, {
    formal: () => true, login: () => ++calls.login, epoch: () => 1,
    submit: async (code) => { calls.codes.push(code); return { code: 0, data: { status: 'RESTORED', addedPoint: 100 } }; },
    refresh: async () => { calls.refresh++; }, ...overrides,
  });
  return { ...handlers, state, calls };
}
test('技术会话不是正式登录；拒绝和缺少授权码不提交', async () => {
  const guest = harness({ formal: () => false });
  await guest.recover(authorized('one'));
  assert.deepEqual(guest.calls, { login: 1, codes: [], refresh: 0 });
  const member = harness();
  for (const event of [undefined, { detail: { code: 'unused', errMsg: 'getPhoneNumber:fail user deny' } }, authorized(' ')]) await member.recover(event);
  assert.deepEqual(member.calls.codes, []);
  assert.match(member.state.message, /未授权/);
});
test('并发点击和重复回调不重发；成功立即刷新', async () => {
  const member = harness();
  const run = member.recover(authorized('one'));
  assert.equal(member.state.busy, true);
  await member.recover(authorized('two'));
  await run;
  await member.recover(authorized('one'));
  assert.deepEqual(member.calls.codes, ['one']);
  assert.equal(member.calls.refresh, 1);
  assert.match(member.state.message, /新增 100 积分/);
});
test('中断后使用新的微信 code，重复领取只刷新不本地加分', async () => {
  const codes = [];
  const member = harness({ submit: async (code) => {
    codes.push(code);
    if (code === 'first') throw Error('offline');
    return { code: 0, data: { status: 'ALREADY_RESTORED' } };
  } });
  await member.recover(authorized('first'));
  assert.match(member.state.message, /重新授权/);
  await member.recover(authorized('first'));
  await member.recover(authorized('fresh'));
  assert.deepEqual(codes, ['first', 'fresh']);
  assert.equal(member.calls.refresh, 1);
  assert.match(member.state.message, /无需重复/);
});
test('刷新失败保留已确认结果，只重试读取', async () => {
  let reads = 0;
  const member = harness({ refresh: async () => { if (++reads === 1) throw Error('offline'); } });
  await member.recover(authorized('once'));
  assert.equal(member.state.needsRefresh, true);
  assert.match(member.state.message, /恢复成功/);
  await member.recover(authorized('never-submit'));
  await member.refreshOnly();
  assert.deepEqual(member.calls.codes, ['once']);
  assert.equal(reads, 2);
  assert.equal(member.state.needsRefresh, false);
});
test('切换账号不回写旧请求', async () => {
  let epoch = 1;
  const member = harness({ epoch: () => epoch });
  const pending = member.recover(authorized('old'));
  epoch++;
  await pending;
  assert.equal(member.calls.refresh, 0);
  assert.equal(member.state.message, '');
});
test('业务失败、未匹配和未知返回不显示到账', async () => {
  for (const [result, pattern] of [[{ code: 12 }, /未确认/], [{ code: 403 }, /用微信手机号重新登录/], [{ code: 0, data: { status: 'NOT_FOUND' } }, /暂未匹配/], [{ code: 0 }, /暂不可用/]]) {
    const member = harness({ submit: async () => result });
    await member.recover(authorized('one'));
    assert.match(member.state.message, pattern);
    assert.equal(member.calls.refresh, 0);
  }
  assert.match(getRecoveryMessage(), /暂不可用/);
});
test('恢复 API 只提交 code；禁止 401 自动重放', async () => {
  const api = Function('request', source('sheep/api/member/user.js').replace(/^import .*?;\n/, '').replace('export default UserApi;', 'return UserApi;'))((config) => config);
  const config = await api.recoverYouzanAssets('synthetic');
  assert.deepEqual(config.data, { code: 'synthetic' });
  assert.equal(config.url, '/member/user/recover-youzan-assets');
  assert.equal(config.method, 'POST');
  for (const flag of ['auth', 'formalAuth', 'noRefresh']) assert.equal(config.custom[flag], true);
});
test('完整会员卡和恢复入口一同迁入会员权益中心', () => {
  const userPage = source('pages/index/user.vue');
  assert.doesNotMatch(userPage, /<s-member-center\b/);
  assert.match(userPage, /<s-block\b/);
  const benefitsPage = source('pages/user/benefits/index.vue');
  assert.match(benefitsPage, /<view class="member-card"/);
  const phoneButton = /open-type="getPhoneNumber"[^>]+@getphonenumber="recover"/;
  assert.match(benefitsPage, phoneButton);
  assert.match(benefitsPage, /积分(?:累加|按增量累加)，等级取高/);
  assert.match(benefitsPage, /recoveryState\.message/);
  assert.match(benefitsPage, /会员积分/);
  assert.match(benefitsPage, /upgradeText/);
  assert.match(benefitsPage, /showAuthModal\('wechatLogin'\)/);
  assert.doesNotMatch(benefitsPage, /smsLogin|<input/);
});

test('权益概览加载失败时仍可使用恢复入口', () => {
  const template = source('pages/user/benefits/index.vue').split('</template>\n\n<script setup>')[0];
  const recoveryIndex = template.indexOf('<view class="asset-recovery">');
  const overviewIndex = template.indexOf('<view v-if="state.loading"');
  assert.ok(recoveryIndex > template.indexOf('<view class="member-shell"'));
  assert.ok(overviewIndex > recoveryIndex, '恢复入口应独立于概览的加载和错误分支');
});

function setupBenefits(user, getOverview, epoch = ref(1), recoverYouzanAssets = () => {}) {
  const setup = source('pages/user/benefits/index.vue')
    .split('<script setup>')[1].split('</script>')[0].replace(/^\s*import .*$/gm, '');
  let showPage;
  const page = runInNewContext(setup + '\n;({ state, recoveryState, recover, upgradeText, levelExpireText })', {
    computed, reactive, ref, watch, createRecovery, getMemberProgress,
    sheep: { $store: () => user },
    UserApi: { recoverYouzanAssets },
    BenefitApi: { getOverview },
    onShow(callback) { showPage = callback; },
    sessionEpoch: () => epoch.value,
    showAuthModal() {},
  });
  return { ...page, showPage };
}

test('已恢复时隐藏按钮，未领取或概览失败保留授权入口', async () => {
  const page = source('pages/user/benefits/index.vue');
  const controls = page.match(/<button v-if="!user.isFormalLogin[\s\S]*?(?=<button v-if="user.isFormalLogin)/)[0];
  const render = compile(controls, { isCustomElement: () => true });
  for (const [overview, loading, showPhone, action = ''] of [
    [{ youzanAssetsRecovered: true }, false, false],
    [{ youzanAssetsRecovered: false }, false, true],
    [{ youzanAssetsRecovered: false }, false, false, 'done'],
    [null, false, true],
    [null, true, false],
  ]) {
    const html = await renderToString(createSSRApp({
      setup: () => ({
        user: { isFormalLogin: true }, recoveryState: { action }, state: { overview, loading },
        loginForRecovery() {}, refreshOnly() {}, recover() {}, recoveryButtonText: '恢复',
      }),
      render,
    }));
    assert.equal(html.includes('getPhoneNumber'), showPhone);
    assert.equal(html.includes('<button'), showPhone);
  }
});

test('恢复后的即时刷新读到旧概览时仍保留成功回执', async () => {
  for (const status of ['RESTORED', 'ALREADY_RESTORED']) {
    const page = setupBenefits(
      { isFormalLogin: true, async getInfo() {} },
      async () => ({ code: 0, data: { youzanAssetsRecovered: false } }),
      ref(1),
      async () => ({ code: 0, data: { status } }),
    );
    await page.recover(authorized('once'));
    assert.equal(page.recoveryState.action, 'done');
    assert.equal(page.recoveryState.resultOpen, true);
  }
});

test('恢复中切回页面时，并发概览刷新保留成功回执', async () => {
  const requests = [];
  const page = setupBenefits(
    { isFormalLogin: true, async getInfo() {} },
    () => new Promise((resolve) => requests.push(resolve)),
    ref(1),
    async () => ({ code: 0, data: { status: 'RESTORED' } }),
  );
  const recovery = page.recover(authorized('once'));
  await Promise.resolve();
  const reload = page.showPage();
  assert.equal(requests.length, 2);
  const stale = { code: 0, data: { youzanAssetsRecovered: false } };
  requests[0](stale);
  await recovery;
  requests[1](stale);
  await reload;
  assert.equal(page.recoveryState.action, 'done');
  assert.equal(page.recoveryState.resultOpen, true);
});

test('概览重新确认需要核对时可再次授权', async () => {
  const page = setupBenefits({ isFormalLogin: true, async getInfo() {} }, async () => ({
    code: 0,
    data: { youzanAssetsRecovered: false },
  }));
  Object.assign(page.recoveryState, { action: 'done', message: '此前已到账', resultOpen: true });
  await page.showPage();
  assert.equal(page.recoveryState.action, '');
  assert.equal(page.recoveryState.message, '');
  assert.equal(page.recoveryState.resultOpen, false);
});

test('会员卡显示当前等级有效期和下一级消费门槛', () => {
  const page = setupBenefits({}, async () => ({}));
  page.state.overview = {
    level: 1,
    levelExpireTime: '2027-12-31T23:59:59',
    levels: [
      { level: 1, name: '普通会员', consumptionThreshold: 0 },
      { level: 2, name: '悦选会员', consumptionThreshold: 300000 },
    ],
  };
  assert.equal(page.levelExpireText.value, '有效期至2027-12-31');
  page.state.overview.levelExpireTime = 1830268799;
  assert.equal(page.levelExpireText.value, '有效期至2027-12-31');
  page.state.overview.levelExpireTime = 1830268799000;
  assert.equal(page.levelExpireText.value, '有效期至2027-12-31');
  page.state.overview.levelExpireTime = 1827305615;
  assert.equal(page.levelExpireText.value, '有效期至2027-11-27');
  assert.equal(page.upgradeText.value, '累计实付满 ¥3000，即可升级为悦选会员');
});

test('权益页跳过未设门槛的等级，金额相同时显示可达到的最高等级', () => {
  const page = setupBenefits({}, async () => ({}));
  page.state.overview = { level: 1, levels: [{ level: 2, name: '银卡', consumptionThreshold: null }] };
  assert.equal(page.upgradeText.value, '');
  page.state.overview.levels.push({ level: 3, name: '金卡', consumptionThreshold: 0 },
    { level: 4, name: '白金卡', consumptionThreshold: 0 });
  assert.equal(page.upgradeText.value, '累计实付满 ¥0，即可升级为白金卡');
});

test('最高等级会员卡使用当前等级的保级消费门槛', () => {
  const page = setupBenefits({}, async () => ({}));
  assert.equal(page.upgradeText.value, '');
  page.state.overview = { level: 5, levelName: '尊选会员', consumptionThreshold: 5000000, levels: [] };
  assert.equal(page.upgradeText.value, '');
  page.state.overview.levels.push({ level: 5, name: '尊选会员' });
  assert.equal(page.upgradeText.value, '按周期内实付金额评定是否保级');
  page.state.overview.consumptionThreshold = 0;
  assert.equal(page.upgradeText.value, '您已达到最高等级');
});

test('等级名称位于右下方，整卡底图不再叠加独立徽章', () => {
  const benefitsPage = source('pages/user/benefits/index.vue');
  assert.match(benefitsPage, /\.member-rank\s*\{[^}]*bottom:\s*28rpx;[^}]*align-items:\s*center/s);
  assert.doesNotMatch(benefitsPage, /\.member-level\s*\{[^}]*position:\s*absolute/s);
  assert.match(benefitsPage, /v-if="!card\.backgroundUrl && card\.icon"/);
  assert.match(benefitsPage, /\.member-level\s*\{[^}]*white-space:\s*nowrap/s);
});

test('通用会员卡按累计实付门槛升级并展示配置周期，不显示个人消费金额', () => {
  const memberCard = source('sheep/components/s-member-center/s-member-center.vue');
  assert.match(memberCard, /累计实付满/);
  assert.match(memberCard, /等级消费门槛/);
  assert.doesNotMatch(memberCard, /progress\.experience|tier\.experience|成长值/);
});

test('重新显示权益页时刷新会员卡的积分、等级和成长值', async () => {
  let profile = { point: 100, level: { level: 1 }, experience: 10 };
  const user = reactive({
    isFormalLogin: true,
    userInfo: profile,
    async getInfo() { this.userInfo = profile; },
  });
  const page = setupBenefits(user, async () => ({ code: 0, data: { levels: [], benefits: [] } }));
  await page.showPage();
  profile = { point: 0, level: { level: 2 }, experience: 200 };
  await page.showPage();
  assert.deepEqual(user.userInfo, profile);
});

test('原地换号立即清空旧概览，并忽略旧账号未完成的请求', async () => {
  const epoch = ref(1);
  const user = reactive({ isFormalLogin: true, userInfo: { id: 1 }, async getInfo() {} });
  const pending = [];
  const { state, showPage } = setupBenefits(user, () => new Promise((resolve) => pending.push(resolve)), epoch);
  const overview = (point) => ({ code: 0, data: { point, levels: [], benefits: [] } });
  const firstLoad = showPage();
  pending.shift()(overview(100));
  await firstLoad;
  assert.equal(state.overview.point, 100);

  const oldLoad = showPage();
  const respondToOldLoad = pending.shift();
  epoch.value++;
  user.isFormalLogin = false;
  await nextTick();
  assert.equal(state.overview, null);

  user.userInfo.id = 2;
  user.isFormalLogin = true;
  await nextTick();
  assert.equal(pending.length, 1, '新账号应自动读取积分和等级');
  pending.shift()(overview(50));
  await nextTick();
  respondToOldLoad({ code: 500 });
  await oldLoad;
  assert.equal(state.overview.point, 50);
  assert.equal(state.error, false);
});

test('商品详情带店铺图标显示商家，兼容旧名称，无名称时隐藏整行', async () => {
  const page = source('pages/goods/components/product-detail.vue');
  const line = page.match(/<view v-if="supplierName"[\s\S]*?<\/view>/)[0];
  const render = compile(line, { isCustomElement: () => true });
  const expression = page.match(/const supplierName = (computed\([\s\S]*?\));/)[1];
  for (const [goodsInfo, name] of [
    [{ merchantName: '寻茗客', supplierName: '旧店名' }, '寻茗客'],
    [{ supplierName: '旧店名' }, '旧店名'],
    [{}, ''],
  ]) {
    const supplierName = runInNewContext(expression, { state: { goodsInfo }, computed });
    const html = await renderToString(createSSRApp({ setup: () => ({ supplierName }), render }));
    assert.equal(html.includes('type="shop"'), Boolean(name));
    assert.equal(html.replace(/<[^>]*>|\s/g, ''), name ? '商家' + name : '');
  }
});

test('只恢复等级时显示等级名，收到回执后不能再提交', async () => {
  let submissions = 0;
  const member = harness({ submit: async () => {
    submissions++;
    return { code: 0, data: { status: 'RESTORED', addedPoint: 0, recoveredPoint: 0, upgradedLevelName: '金卡' } };
  } });
  await member.recover(authorized('first'));
  assert.match(member.state.message, /金卡/);
  await member.recover(authorized('second'));
  assert.equal(submissions, 1);
});

test('重复领取显示历史到账数额，失败按原因提供下一步', async () => {
  const receipt = getRecoveryMessage({ status: 'ALREADY_RESTORED', addedPoint: 0, recoveredPoint: 35, upgradedLevelName: '金卡' });
  assert.match(receipt, /35/);
  assert.match(receipt, /金卡/);
  for (const [result, action] of [[{ code: 401 }, 'login'], [{ code: 403 }, 'login'],
    [{ code: 1004013000 }, 'login'], [{ code: 1004013001 }, 'review'], [{ code: 1004011000 }, 'review'], [{ code: 1004013002 }, 'retry'],
    [{ code: 0, data: { status: 'NOT_FOUND' } }, 'noMatch'], [false, 'retry']]) {
    const member = harness({ submit: async () => result });
    await member.recover(authorized('fresh'));
    assert.equal(member.state.action, action);
    assert.equal(member.calls.refresh, 0);
  }
});

test('成功、未匹配和服务器故障都立即弹出结果；按回执列出积分和等级', async () => {
  for (const [response, title, rows] of [
    [{ code: 0, data: { status: 'RESTORED', addedPoint: 23, recoveredPoint: 23, upgradedLevelName: '金卡' } }, '旧资产恢复成功', ['+23 积分', '已升至金卡']],
    [{ code: 0, data: { status: 'ALREADY_RESTORED', addedPoint: 0, recoveredPoint: 23, upgradedLevelName: '金卡' } }, '旧资产已领取', ['23 积分', '0 积分', '领取时升至金卡']],
    [{ code: 0, data: { status: 'NOT_FOUND' } }, '未找到旧会员资产', []],
    [{ code: 500 }, '恢复服务暂时不可用', []],
  ]) {
    const member = harness({ submit: async () => response });
    await member.recover(authorized('phone-code'));
    assert.equal(member.state.resultOpen, true);
    assert.equal(member.state.resultTitle, title);
    assert.deepEqual(member.state.rows.map(row => row.value), rows);
  }
});
