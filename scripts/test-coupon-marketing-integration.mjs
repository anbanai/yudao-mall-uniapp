import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { couponProductRange } from '../pages/coupon/products.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');

const [couponApi, homeCoupons, detail, orderApi, confirm, selector, router] = await Promise.all([
  read('sheep/api/promotion/coupon.js'),
  read('sheep/components/s-coupon-block/s-coupon-block.vue'),
  read('pages/coupon/detail.vue'),
  read('sheep/api/trade/order.js'),
  read('pages/order/confirm.vue'),
  read('pages/order/components/s-coupon-select.vue'),
  read('sheep/router/index.js'),
]);

assert.match(couponApi, /\/promotion\/coupon-template\/newcomer/);
assert.match(couponApi, /\/promotion\/coupon\/take-newcomer/);
assert.match(couponApi, /\/promotion\/coupon-promotion\/resolve/);
assert.match(couponApi, /\/promotion\/coupon-promotion\/take/);
assert.match(homeCoupons, /reasonCode !== 'LOGIN_REQUIRED'/);
assert.match(homeCoupons, /getVisibleNewcomerCoupons/);
assert.match(homeCoupons, /requireFormalAuth\(async \(\) =>/);
assert.match(homeCoupons, /reasonCode === 'CLAIMED'/);
assert.match(homeCoupons, /'去使用'/);
assert.match(homeCoupons, /item\.useUrl[\s\S]*?\/pages\/coupon\/list[\s\S]*?templateId: item\.templateId \|\| item\.id/);
assert.match(homeCoupons, /isClaimedCoupon/);
assert.match(homeCoupons, /item\.claimed === true/);
assert.match(homeCoupons, /applyOrdinaryCouponClaimResult\(item, canTakeAgain === true\)/);
const ordinaryCouponAction = homeCoupons.slice(
  homeCoupons.indexOf('function onCouponAction('),
  homeCoupons.indexOf('function onNewcomerAction('),
);
assert.match(ordinaryCouponAction, /isClaimedCoupon\(item\)/);
assert.match(ordinaryCouponAction, /onGetCoupon\(item\.id, item\)/);
const newcomerCard = homeCoupons.slice(homeCoupons.indexOf('v-for="item in newcomerCoupons"'), homeCoupons.indexOf('</s-block>'));
assert.match(newcomerCard, /mode="widthFix"/);
assert.deepEqual([...newcomerCard.matchAll(/{{(.*?)}}/g)].map((match) => match[1].trim()), [
  "item.claimed ? '去使用' : '立即领取'",
]);
const { couponArtwork } = await import('../sheep/components/s-coupon-block/artwork.mjs');
assert.equal(couponArtwork(5, { bgImg: 'legacy.jpg' }, {}, false), '');
const perCoupon = { bgImg: 'legacy.jpg', couponImages: { 5: 'five.jpg', 6: ' ' } };
assert.equal(couponArtwork(5, perCoupon, {}, false), 'five.jpg');
assert.equal(couponArtwork(6, perCoupon, {}, false), '');
assert.equal(couponArtwork(7, perCoupon, {}, false), '');
assert.equal(couponArtwork(5, perCoupon, { bgType: 'img', bgImg: 'new.jpg' }, true), 'new.jpg');
assert.equal(couponArtwork(5, perCoupon, { bgType: 'color', bgImg: 'old.jpg' }, true), '');
const ordinaryCouponCards = homeCoupons.slice(
  homeCoupons.indexOf('v-for="(item, index) in couponList"'),
  homeCoupons.indexOf('</scroll-view>'),
);
assert.match(ordinaryCouponCards, /mode="widthFix"/);
assert.match(ordinaryCouponCards, /@tap="goCouponDetail\(item\)"/);
assert.deepEqual([...ordinaryCouponCards.matchAll(/{{(.*?)}}/g)].map((match) => match[1].trim()), [
  "isClaimedCoupon(item) ? '去使用' : '立即领取'",
]);
assert.match(homeCoupons, /function goToCouponUse\(item\)[\s\S]*?item\.useUrl/);
assert.match(detail, /state\.coupon\.status === 1 \? '去使用'/);
assert.match(detail, /state\.coupon\.useUrl[\s\S]*?\/pages\/coupon\/list[\s\S]*?couponId: state\.couponId/);
const links = [];
const goToCouponUse = new Function('sheep', homeCoupons.slice(
  homeCoupons.indexOf('function goToCouponUse('),
  homeCoupons.indexOf('function artwork('),
) + 'return goToCouponUse;')({ $router: { go: (...args) => links.push(args) } });
goToCouponUse({ id: 12 });
goToCouponUse({ templateId: 32 });
goToCouponUse({ templateId: 32, useUrl: '/pages/goods/list' });
assert.deepEqual(links, [
  ['/pages/coupon/list', { templateId: 12, type: 'unused' }],
  ['/pages/coupon/list', { templateId: 32, type: 'unused' }],
  ['/pages/goods/list'],
]);
const { parseCouponDetailEntry } = await import('../sheep/helper/couponDetail.mjs');
const code = '0123456789abcdef'.repeat(2);
assert.deepEqual(parseCouponDetailEntry({ scene: code }), { id: 0, couponId: 0, promotionCode: code });
assert.equal(parseCouponDetailEntry({ scene: encodeURIComponent(code) }).promotionCode, code);
assert.deepEqual(parseCouponDetailEntry({ id: '12', couponId: '8.5', promotionCode: 'broken' }), {
  id: 12, couponId: 0, promotionCode: '',
});
assert.equal(parseCouponDetailEntry({ id: '1e100' }).id, 0);

const loadCouponDetailSource = detail.slice(
  detail.indexOf('  async function loadCouponDetail(options = {}) {'),
  detail.indexOf('  function retryLoad()'),
);
const makeDetailState = () => ({
  status: 'ready', error: '', coupon: { id: 99 }, promotion: { templateId: 88 }, newcomer: { canTake: true },
  pagination: { list: [1], total: 10, pageNo: 4 }, tabMaps: [1], id: 99, couponId: 77, promotionCode: 'old-code',
  exchangeProduct: { id: 3 }, categoryId: 5, currentTab: 2, loadStatus: 'more',
});
const createLoadCouponDetail = (state, couponApi, getCouponContent, ensureTenantReady = async () => true) => new Function(
  'state', 'parseCouponDetailEntry', 'ensureTenantReady', 'CouponApi', 'getCouponContent',
  `${loadCouponDetailSource}; return loadCouponDetail;`,
)(state, parseCouponDetailEntry, ensureTenantReady, couponApi, getCouponContent);
let resolveReads = 0;
let couponTemplateDetailReads = 0;
const unknownState = makeDetailState();
const loadUnknownPromotion = createLoadCouponDetail(unknownState, {
  resolveCouponPromotion: async () => { resolveReads++; return { code: 0, data: null }; },
}, async () => { couponTemplateDetailReads++; return true; });
assert.equal(await loadUnknownPromotion({ scene: code }), false);
assert.equal(unknownState.status, 'error');
assert.equal(unknownState.error, '暂时无法加载该推广链接');
assert.equal(resolveReads, 1);
assert.equal(couponTemplateDetailReads, 0, '未知推广码不能继续请求优惠券模板');
assert.deepEqual(unknownState.pagination.list, []);
assert.equal(unknownState.pagination.total, 0);
assert.equal(unknownState.pagination.pageNo, 1);
assert.equal(unknownState.exchangeProduct, null);
assert.equal(unknownState.categoryId, 0);
assert.equal(unknownState.currentTab, 0);
assert.equal(unknownState.loadStatus, '');

let finishTenantGate;
const tenantGate = new Promise((resolve) => { finishTenantGate = resolve; });
let validPromotionReads = 0;
let validTemplateReads = 0;
const validPromotionState = makeDetailState();
const loadValidPromotion = createLoadCouponDetail(validPromotionState, {
  resolveCouponPromotion: async () => {
    validPromotionReads++;
    return { code: 0, data: { templateId: 7 } };
  },
}, async () => {
  validTemplateReads++;
  validPromotionState.coupon = { id: 7 };
  return true;
}, () => tenantGate);
const pendingPromotionLoad = loadValidPromotion({ scene: code });
await Promise.resolve();
assert.equal(validPromotionReads, 0, '租户解析完成前不能查询推广码');
finishTenantGate(true);
assert.equal(await pendingPromotionLoad, true);
assert.equal(validPromotionReads, 1);
assert.equal(validTemplateReads, 1);
assert.equal(validPromotionState.id, 7);
assert.equal(validPromotionState.status, 'ready');

const emptyState = makeDetailState();
const loadEmptyEntry = createLoadCouponDetail(emptyState, {
  resolveCouponPromotion: async () => assert.fail('空参数不能请求推广码解析'),
}, async () => { couponTemplateDetailReads++; return true; });
assert.equal(await loadEmptyEntry({ id: 'invalid', couponId: '0' }), false);
assert.equal(emptyState.status, 'error');
assert.match(emptyState.error, /缺少有效参数/);
assert.equal(couponTemplateDetailReads, 0, '空参数不能请求 couponId=0 或优惠券模板');
assert.match(detail, /v-if="state\.status === 'ready'"/);
assert.match(detail, /state\.status === 'loading'[\s\S]*?优惠券暂时无法加载/);

const getCouponContentSource = detail.slice(
  detail.indexOf('  async function getCouponContent() {'),
  detail.indexOf('  async function loadCouponDetail(options = {}) {'),
);
const createGetCouponContent = (state, couponApi) => new Function(
  'state', 'CouponApi', 'SpuApi', 'getGoodsListById', 'getCategoryList', 'productRange',
  `${getCouponContentSource}; return getCouponContent;`,
)(state, couponApi, {}, async () => {}, async () => {}, { get value() { return couponProductRange(state.coupon); } });
const invalidCouponState = { id: 7, couponId: 0, coupon: {}, newcomer: null, error: '' };
const loadInvalidCoupon = createGetCouponContent(invalidCouponState, {
  getCouponTemplate: async () => ({ code: 0, data: null }),
});
assert.equal(await loadInvalidCoupon(), false);
assert.equal(invalidCouponState.error, '优惠券信息不存在或已失效');
assert.match(detail, /!data[\s\S]*?优惠券信息不存在或已失效/);

const loginCouponState = { id: 7, couponId: 0, coupon: {}, newcomer: null, error: '' };
const loadLoginCoupon = createGetCouponContent(loginCouponState, {
  getCouponTemplate: async () => ({ code: 0, data: { id: 7, canTake: false, reasonCode: 'LOGIN_REQUIRED' } }),
  getNewcomerCoupon: async () => ({ code: 0, data: null }),
});
assert.equal(await loadLoginCoupon(), true);
const eligibilitySource = detail.slice(
  detail.indexOf('  const requiresLogin = computed('),
  detail.indexOf('\n\n  function onTabsChange'),
);
const eligibility = new Function('computed', 'state',
  `${eligibilitySource}; return { requiresLogin, canClaimTemplate };`,
)((getter) => ({ get value() { return getter(); } }), loginCouponState);
assert.equal(eligibility.requiresLogin.value, true);
assert.equal(eligibility.canClaimTemplate.value, true);
const markClaimedSource = detail.slice(
  detail.indexOf('  function markCouponClaimed() {'),
  detail.indexOf('  async function getCoupon() {'),
);
const markCouponClaimed = new Function('state', `${markClaimedSource}; return markCouponClaimed;`)(loginCouponState);
loginCouponState.newcomer = { canTake: true, reasonCode: 'LOGIN_REQUIRED' };
markCouponClaimed();
assert.equal(loginCouponState.coupon.canTake, false);
assert.equal(loginCouponState.coupon.reasonCode, 'CLAIMED');
assert.equal(loginCouponState.newcomer.canTake, false);
assert.equal(loginCouponState.newcomer.reasonCode, 'CLAIMED');
assert.equal(eligibility.requiresLogin.value, false, '成功领取后不能沿用领取前的登录资格状态');
assert.equal(eligibility.canClaimTemplate.value, false, '成功领取后按钮必须禁用');
const getCouponSource = detail.slice(
  detail.indexOf('  function markCouponClaimed() {'),
  detail.indexOf('  function handleCouponAction() {'),
);
const createGetCoupon = (state, couponApi) => new Function(
  'state', 'sheep', 'CouponApi', 'uni',
  `${getCouponSource}; return getCoupon;`,
)(state, { $router: { requireFormalAuth: (run) => run() } }, couponApi, { showToast() {} });
const promotionClaimState = {
  promotionCode: code, coupon: { canTake: true }, newcomer: { canTake: true }, id: 7,
};
await createGetCoupon(promotionClaimState, {
  takeCouponPromotion: async () => ({ code: 0, data: [123] }),
})();
assert.equal(promotionClaimState.coupon.canTake, false);
assert.equal(promotionClaimState.newcomer.canTake, false);
const unavailableState = {
  promotionCode: '', coupon: { newcomerOnly: true, canTake: true }, newcomer: { canTake: true }, id: 7,
};
await createGetCoupon(unavailableState, {
  takeNewcomerCoupon: async () => ({
    code: 0, data: { canTake: false, reasonCode: 'TEMPLATE_EXHAUSTED', reason: '已领完' },
  }),
})();
assert.equal(unavailableState.coupon.canTake, false);
assert.equal(unavailableState.newcomer.reasonCode, 'TEMPLATE_EXHAUSTED');
assert.equal(unavailableState.newcomer.claimed, undefined, '不可领取结果不能被标记为领取成功');
assert.match(detail, /requiresLogin \? '登录领取'/);
assert.ok(detail.includes(':disabled="state.id > 0 ? !canClaimTemplate : state.coupon.status !== 1"'));
assert.ok(detail.includes("state.status !== 'ready' || state.coupon.productScope !== 3"));
const loadMoreSource = detail.slice(
  detail.indexOf('  function loadMore() {'),
  detail.indexOf('  onLoad('),
);
let categoryPageReads = 0;
const loadMore = new Function('state', 'getGoodsListByCategory',
  `${loadMoreSource}; return loadMore;`)({ status: 'error', coupon: { productScope: 3 }, loadStatus: 'more' }, () => categoryPageReads++);
loadMore();
assert.equal(categoryPageReads, 0, '错误态不能加载适用商品分页');
assert.match(detail, /state\.promotion\.miniProgramPath/);
assert.match(detail, /takeCouponPromotion\(state\.promotionCode\)/);
assert.ok(detail.indexOf("reasonCode === 'CLAIMED'") < detail.indexOf('!result.data?.canTake'));
assert.match(detail, /reasonCode === 'CLAIMED'[\s\S]*?title: '领取成功'/);
assert.match(detail, /exchangeSkuId/);
assert.match(detail, /couponIds: \[Number\(state\.couponId\)\]/);
assert.match(orderApi, /couponIds\.map\(\(id\) => `couponIds=/);
assert.match(selector, /state\.couponIds\.length >= 3/);
assert.match(confirm, /effectiveCouponIds/);
assert.match(confirm, /couponExclusionReasons/);
assert.match(router, /pendingFormalAuthContinuation/);

// Both ordinary and newcomer claims must refresh coupon cards on the homepage.
const homePage = await read('pages/index/index.vue');
assert.match(homePage, /@eligibility-change="couponRefreshKey\+\+"/);
assert.match(homePage, /v-for="\(item, index\) in homeComponents"/);
assert.doesNotMatch(homePage, /visibleComponents/);
const afterClaim = new Function('props', 'emit', 'getCouponTemplateList',
  homeCoupons.slice(homeCoupons.indexOf('function refreshAfterClaim()'),
    homeCoupons.indexOf('async function claimNewcomer(')) + 'return refreshAfterClaim();');
const events = [];
afterClaim({ refreshKey: 0 }, (event) => events.push(event), assert.fail);
assert.deepEqual(events, ['eligibility-change']);
let standaloneReloads = 0;
afterClaim({}, assert.fail, () => standaloneReloads++);
assert.equal(standaloneReloads, 1);
const newcomerClaim = homeCoupons.slice(
  homeCoupons.indexOf('async function claimNewcomer('),
  homeCoupons.indexOf('// 立即领取优惠券'),
);
const claim = new Function('sheep', 'CouponApi', 'uni', 'claimingId', 'refreshAfterClaim',
  newcomerClaim + 'return claimNewcomer;');
for (const reasonCode of ['CLAIMED', 'ALREADY_TAKEN', 'TEMPLATE_EXHAUSTED']) {
  const item = { templateId: 5, canTake: true };
  const claimingId = { value: null };
  let refreshes = 0;
  await claim({ $router: { requireFormalAuth: (run) => run() } }, {
    takeNewcomerCoupon: async () => ({ code: 0, data: { reasonCode } }),
  }, { showToast() {} }, claimingId, () => refreshes++)(item);
  assert.equal(Boolean(item.claimed), reasonCode !== 'TEMPLATE_EXHAUSTED');
  assert.equal(claimingId.value, null);
  assert.equal(refreshes, 1);
}

// A cached CouponCard must wait for tenant resolution before requesting templates.
const tenantReady = { value: false };
const couponList = { value: [] };
const ordinaryCoupon = { id: 5, newcomerOnly: false };
let templateReads = 0;
let epoch = 1;
let listedTemplates = [ordinaryCoupon];
let qualifiedCoupons = [];
const renderedNewcomers = { value: [] };
const loadCouponTemplates = new Function(
  'tenantReady', 'ordinaryTemplates', 'CouponApi', 'getVisibleNewcomerCoupons', 'newcomerTemplates', 'sessionEpoch',
  `let latestRequest = 0;
  let displayedEpoch;
  const templateIds = { value: [5] };
  const props = { newcomerOnly: false };

  const isCurrentSession = () => true;
  const uni = { getStorageSync: () => 'member-token' };
  const sheep = { $platform: { name: 'H5' } };
  ${homeCoupons.slice(
    homeCoupons.indexOf('async function getCouponTemplateList()'),
    homeCoupons.indexOf('watch([tenantReady'),
  )}
  return getCouponTemplateList;`,
)(tenantReady, couponList, {
  async getCouponTemplateListByIds() {
    templateReads++;
    return { code: 0, data: listedTemplates };
  },
}, async (ids) => qualifiedCoupons.filter((item) => ids.includes(item.templateId)), renderedNewcomers, () => epoch);
await loadCouponTemplates();
assert.equal(templateReads, 0, '缓存的普通券模板应等待租户解析完成');
assert.deepEqual(couponList.value, []);
tenantReady.value = true;
await loadCouponTemplates();
assert.equal(templateReads, 1);
assert.deepEqual(couponList.value, [ordinaryCoupon]);
const pendingTemplates = loadCouponTemplates();
tenantReady.value = false;
await pendingTemplates;
assert.deepEqual(couponList.value, [], '重新解析租户时应丢弃尚未返回的模板');

// A claimed newcomer coupon can disappear from the claimable list when stock runs out.
tenantReady.value = true;
listedTemplates = [];
qualifiedCoupons = [{ templateId: 5, claimed: true }];
await loadCouponTemplates();
assert.deepEqual(renderedNewcomers.value, qualifiedCoupons);
const refreshing = loadCouponTemplates();
assert.deepEqual(renderedNewcomers.value, qualifiedCoupons);
await refreshing;
epoch++;
qualifiedCoupons = [];
const switchingAccounts = loadCouponTemplates();
assert.deepEqual(renderedNewcomers.value, []);
await switchingAccounts;
assert.deepEqual(renderedNewcomers.value, []);

const { getVisibleNewcomerCoupons } = await import('../sheep/helper/newcomerCoupons.mjs');
const anonymous = { reasonCode: 'LOGIN_REQUIRED', showEntry: false };
const visible = { templateId: 5, showEntry: true };
let hasOrders = false;
let weixinReads = 0;
const context = {
  api: {
    getNewcomerCoupon: async () => ({ code: 0, data: anonymous }),
    getWeixinVisitorEntry: async (code) => {
      assert.equal(code, 'wx-code');
      weixinReads++;
      return { code: 0, data: !hasOrders };
    },
  },
  weixin: true, hasToken: false, current: () => true, getCode: async () => 'wx-code',
};
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), [anonymous]);
hasOrders = true;
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), []);
assert.deepEqual(await getVisibleNewcomerCoupons([5], { ...context, weixin: false }), []);
assert.equal(weixinReads, 2);
context.hasToken = true;
context.api.getNewcomerCoupon = async (_, options) => options.isToken
  ? { code: 401 } : { code: 0, data: anonymous };
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), []);
assert.equal(weixinReads, 3);
context.api.getNewcomerCoupon = async () => ({ code: 0, data: visible });
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), [visible]);
assert.deepEqual(await getVisibleNewcomerCoupons([5], { ...context, current: () => false }), []);
assert.equal(weixinReads, 3);
// An earlier account's in-flight WeChat response cannot make the card reappear.
let releaseLookup;
let lookupStarted;
const started = new Promise((resolve) => { lookupStarted = resolve; });
let active = true;
const pending = getVisibleNewcomerCoupons([5], {
  ...context, hasToken: false, current: () => active, epoch: 2,
  api: {
    getNewcomerCoupon: async () => ({ code: 0, data: anonymous }),
    getWeixinVisitorEntry: () => new Promise((resolve) => {
      releaseLookup = resolve;
      lookupStarted();
    }),
  },
});
await started;
active = false;
releaseLookup({ code: 0, data: true });
assert.deepEqual(await pending, []);

const { visibleStoreGroups } = await import('../sheep/helper/homeEntry.mjs');
const originalGroup = { id: 447593842, name: '新人专区' };
const normalGroup = { id: 447593840, name: '品牌自营' };
assert.deepEqual(await visibleStoreGroups([originalGroup, normalGroup], async () => false), [normalGroup]);
assert.deepEqual(await visibleStoreGroups([normalGroup], () => assert.fail()), [normalGroup]);
const claimed = { templateId: 5, showEntry: true, canTake: false, reasonCode: 'ALREADY_TAKEN' };
context.api.getNewcomerCoupon = async () => ({ code: 0, data: claimed });
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), [{ ...claimed, claimed: true }]);
context.api.getNewcomerCoupon = async () => ({ code: 0, data: { ...claimed, showEntry: false } });
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), []);
assert.deepEqual(await visibleStoreGroups([normalGroup, originalGroup], async () => {
  throw new Error('网络中断');
}), [normalGroup]);

console.log('coupon marketing integration checks passed');
