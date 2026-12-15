import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from '@vue/compiler-sfc';
import { computed, reactive, ref, watch, nextTick, compile, createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createRecovery, getMemberProgress } from '../sheep/helper/member.mjs';

const source = readFileSync(new URL('../pages/user/benefits/index.vue', import.meta.url), 'utf8');
const { descriptor } = parse(source);
const script = descriptor.scriptSetup.content.replace(/^\s*import .*$/gm, '');
const benefit = (code, active = true) => ({ code, name: code, active });
const levels = [
  { level: 3, name: '金卡', consumptionThreshold: 100000, backgroundUrl: '/gold.png', benefits: [benefit('茶礼'), benefit('包邮')] },
  { level: 1, name: '普通会员', consumptionThreshold: 0, benefits: [benefit('积分')] },
  { level: 2, name: '银卡', consumptionThreshold: 50000, benefits: [benefit('折扣')] },
];
const overview = (overrides = {}) => ({
  level: 2, levelName: '银卡', point: 128, levelBackgroundUrl: '/silver.png',
  consumptionThreshold: 50000, levelExpireTime: '2027-12-14',
  benefits: [benefit('当前权益'), benefit('未点亮', false)], levels, ...overrides,
});
function setup(data = overview()) {
  const epoch = ref(1);
  let response = data;
  const user = reactive({ isFormalLogin: true, userInfo: {}, async getInfo() {} });
  let showPage;
  const page = new Function(
    'computed', 'reactive', 'ref', 'watch', 'onShow', 'sheep', 'BenefitApi',
    'sessionEpoch', 'UserApi', 'createRecovery', 'getMemberProgress', 'showAuthModal', 'showKefuModal',
    `${script}\nreturn { state, memberCards, selectedLevelIndex, selectedCard, visibleBenefits, upgradeText, popupBenefit, selectLevel, onLevelChange, memberCardStyle, openBenefitPopup, levelExpireText };`,
  )(
    computed, reactive, ref, watch, (callback) => { showPage = callback; },
    { $store: () => user, $url: { cdn: (path) => 'https://assets.example' + path } },
    { getOverview: async () => ({ code: 0, data: response }) }, () => epoch.value,
    {}, createRecovery, getMemberProgress, () => {}, () => {},
  );
  return { ...page, epoch, user, showPage, setResponse(data) { response = data; } };
}

test('进入页面按等级排序并默认显示当前会员，使用当前权益和卡面', async () => {
  const page = setup();
  await page.showPage();
  assert.deepEqual(page.memberCards.value.map((item) => item.level), [1, 2, 3]);
  assert.equal(page.selectedLevelIndex.value, 1);
  assert.equal(page.selectedCard.value.isCurrent, true);
  assert.equal(page.selectedCard.value.benefitCount, 1);
  assert.equal(page.visibleBenefits.value[0].code, '当前权益');
  assert.deepEqual(page.memberCardStyle(page.selectedCard.value), { backgroundImage: 'url(https://assets.example/silver.png)' });
  assert.match(page.upgradeText.value, /¥1000.*金卡/);
  assert.deepEqual(levels.map((item) => item.level), [3, 1, 2], '排序不能修改接口原数组');
});

test('滑动至更高等级同步权益、卡面和门槛，保持实际等级与积分', async () => {
  const page = setup();
  await page.showPage();
  page.openBenefitPopup({ popupEnabled: true, popupImageUrl: '/popup.png' });
  page.onLevelChange({ detail: { current: 2 } });
  assert.equal(page.selectedCard.value.name, '金卡');
  assert.equal(page.selectedCard.value.isCurrent, false);
  assert.equal(page.selectedCard.value.isUpgrade, true);
  assert.equal(page.selectedCard.value.benefitCount, 2);
  assert.deepEqual(page.visibleBenefits.value.map((item) => item.code), ['茶礼', '包邮']);
  assert.match(page.upgradeText.value, /¥1000.*金卡/);
  assert.match(page.memberCardStyle(page.selectedCard.value).backgroundImage, /gold.png/);
  assert.equal(page.popupBenefit.value, null);
  assert.equal(page.state.overview.level, 2);
  assert.equal(page.state.overview.point, 128);
  page.selectLevel(0);
  assert.equal(page.selectedCard.value.isUpgrade, false);
  assert.equal(page.upgradeText.value, '该等级权益仅供预览');
  page.selectLevel(1);
  assert.equal(page.visibleBenefits.value[0].code, '当前权益');
});

test('空配置、单等级及当前等级未配置时保留会员卡和权益', async () => {
  for (const entries of [[], [levels[2]], [levels[0]]]) {
    const page = setup(overview({ levels: entries }));
    await page.showPage();
    assert.equal(page.selectedCard.value.isCurrent, true);
    assert.equal(page.visibleBenefits.value[0].code, '当前权益');
    assert.equal(page.memberCards.value.length, entries.some((item) => item.level !== 2) ? 2 : 1);
    const html = await renderSwiper(page);
    assert.match(html, /银卡[\s\S]*?当前等级/);
    assert.equal(html.match(/当前等级/g)?.length, 1);
  }
});

test('未定级时只展示后台配置的等级，保留后台配置的普通会员', async () => {
  const page = setup();
  await page.showPage();
  page.setResponse(overview({ level: 0, levelName: '普通会员', benefits: [] }));
  await page.showPage();
  assert.deepEqual(page.memberCards.value.map((card) => card.level), [1, 2, 3]);
  assert.equal(page.selectedLevelIndex.value, 0);
  assert.equal(page.selectedCard.value.name, '普通会员');
  assert.equal(page.selectedCard.value.isCurrent, false);
  assert.equal(page.visibleBenefits.value[0].code, '积分');
  assert.doesNotMatch(await renderSwiper(page), /当前等级|升级预览/);
});

test('未定级时不补普通会员，清空等级配置后隐藏轮播并关闭旧权益弹窗', async () => {
  const unranked = { level: 0, levelName: '普通会员', benefits: [] };
  const page = setup({ ...unranked, levels: [levels[0], levels[2]] });
  await page.showPage();
  assert.deepEqual(page.memberCards.value.map((card) => card.name), ['银卡', '金卡']);
  page.selectLevel(1);
  page.openBenefitPopup({ popupEnabled: true, popupImageUrl: '/popup.png' });
  page.setResponse({ ...unranked, levels: [] });
  await page.showPage();
  assert.deepEqual(page.memberCards.value, []);
  assert.equal(page.selectedLevelIndex.value, 0);
  assert.equal(page.popupBenefit.value, null);
  assert.deepEqual(page.visibleBenefits.value, []);
  assert.equal(page.upgradeText.value, '');
  assert.doesNotMatch(await renderSwiper(page), /<swiper\b|普通会员/);
});

test('最高等级显示配置的保级周期，不展示个人消费金额', async () => {
  const page = setup(overview({ level: 3, levelName: '金卡', consumptionThreshold: 100000 }));
  await page.showPage();
  assert.equal(page.upgradeText.value, '按周期内实付金额评定是否保级');
  page.setResponse(overview({ levels: [{ ...levels[0], consumptionThreshold: null }] }));
  await page.showPage();
  page.selectLevel(1);
  assert.equal(page.upgradeText.value, '升级条件请咨询客服');
});

test('刷新升级后重新定位新等级，换号清空预览与弹窗', async () => {
  const page = setup();
  await page.showPage();
  page.selectLevel(0);
  page.setResponse(overview({ level: 3, levelName: '金卡', benefits: [benefit('新权益')] }));
  await page.showPage();
  assert.equal(page.selectedCard.value.level, 3);
  assert.equal(page.selectedCard.value.isCurrent, true);
  assert.equal(page.visibleBenefits.value[0].code, '新权益');
  page.openBenefitPopup({ popupEnabled: true, popupImageUrl: '/popup.png' });
  page.user.isFormalLogin = false;
  page.epoch.value++;
  await nextTick();
  assert.equal(page.state.overview, null);
  assert.equal(page.selectedLevelIndex.value, 0);
  assert.equal(page.popupBenefit.value, null);
  assert.deepEqual(page.visibleBenefits.value, []);
});

test('无效切换不能越界，会员卡未加载时可安全渲染', () => {
  const page = setup();
  for (const index of [-1, 100, undefined, NaN, 0.5]) page.selectLevel(index);
  assert.equal(page.selectedLevelIndex.value, 0);
  assert.equal(page.upgradeText.value, '');
  assert.deepEqual(page.memberCardStyle(page.selectedCard.value), {});
  assert.deepEqual(page.visibleBenefits.value, []);
});

function renderSwiper(page) {
  const template = descriptor.template.content.match(/<swiper\b[\s\S]*?<\/swiper>/)[0];
  const render = compile(template, { isCustomElement: () => true });
  return renderToString(createSSRApp({ setup: () => ({
    ...page, displayAvatar: '', displayName: '会员', assetUrl: (path) => path,
    cardUpgradeText: () => '',
  }), render }));
}

test('模板使用非循环手动滑动，预览卡不宣称已拥有权益或真实有效期', async () => {
  assert.match(source, /<swiper\b[\s\S]*?:current="selectedLevelIndex"[\s\S]*?:circular="false"[\s\S]*?:autoplay="false"[\s\S]*?@change="onLevelChange"/);
  const page = setup();
  await page.showPage();
  const html = await renderSwiper(page);
  const cards = html.split('<swiper-item').slice(1);
  assert.equal(cards.length, 3);
  assert.match(cards[1], /您已拥有/);
  assert.match(cards[1], /有效期至2027-12-14/);
  assert.match(cards[1], /当前等级/);
  assert.match(cards[2], /升级可享/);
  assert.doesNotMatch(cards[2], /升级预览|level-status/);
  assert.doesNotMatch(cards[2], /您已拥有|有效期至/);
  assert.match(source, /左右滑动，查看各等级权益/);
  assert.match(source, /@tap="selectLevel\(index\)"/);
});
