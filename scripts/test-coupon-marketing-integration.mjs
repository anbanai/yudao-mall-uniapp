import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
assert.match(homeCoupons, /reasonCode === 'LOGIN_REQUIRED'/);
assert.match(homeCoupons, /getVisibleNewcomerCoupons/);
assert.match(homeCoupons, /requireFormalAuth\(async \(\) =>/);
assert.match(homeCoupons, /reasonCode === 'CLAIMED'/);
assert.match(homeCoupons, /'去使用'/);
assert.match(homeCoupons, /\/pages\/goods\/list/);
assert.match(homeCoupons, /claimedCoupons/);
assert.match(detail, /options\.promotionCode/);
assert.match(detail, /state\.promotion\.miniProgramPath/);
assert.match(detail, /takeCouponPromotion\(state\.promotionCode\)/);
assert.ok(detail.indexOf("reasonCode === 'CLAIMED'") < detail.indexOf('!result.data?.canTake'));
assert.match(detail, /reasonCode === 'CLAIMED'[\s\S]*?title: '领取成功'/);
assert.match(detail, /exchangeSkuId/);
assert.match(detail, /couponIds: \[Number\(state\.couponId\)\]/);
assert.match(orderApi, /couponIds\.map\(\(id\) => `couponIds=/);
assert.match(selector, /state\.couponIds\.length >= 10/);
assert.match(confirm, /effectiveCouponIds/);
assert.match(confirm, /couponExclusionReasons/);
assert.match(router, /pendingFormalAuthContinuation/);

// Both ordinary and newcomer claims must invalidate sibling cards and image links on the homepage.
const homePage = await read('pages/index/index.vue');
assert.match(homePage, /@eligibility-change="couponRefreshKey\+\+"/);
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
assert.equal((newcomerClaim.match(/await refreshAfterClaim\(\)/g) || []).length, 2);

// A cached CouponCard must wait for tenant resolution before requesting templates.
const tenantReady = { value: false };
const couponList = { value: [] };
const ordinaryCoupon = { id: 5, newcomerOnly: false };
let templateReads = 0;
const loadCouponTemplates = new Function(
  'tenantReady', 'couponList', 'CouponApi', 'getVisibleNewcomerCoupons',
  'claimedCoupons', 'claimedSessionEpoch',
  `let latestRequest = 0;
  const newcomerCoupons = { value: [] };
  const templateIds = { value: [5] };
  const props = { newcomerOnly: false };
  const sessionEpoch = () => 1;
  const isCurrentSession = () => true;
  const uni = { getStorageSync: () => '' };
  const sheep = { $platform: { name: 'H5' } };
  ${homeCoupons.slice(
    homeCoupons.indexOf('async function getCouponTemplateList()'),
    homeCoupons.indexOf('watch([tenantReady'),
  )}
  return getCouponTemplateList;`,
)(tenantReady, couponList, {
  async getCouponTemplateListByIds() {
    templateReads++;
    return { code: 0, data: [ordinaryCoupon] };
  },
}, async () => [], new Map(), 1);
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
console.log('coupon marketing integration checks passed');

const { getHomeImageTarget, canShowHomeImage, visibleStoreGroups } = await import('../sheep/helper/homeEntry.mjs');
const imageTarget = (url) => getHomeImageTarget({ id: 'ImageBar', property: { url } });
const couponTarget = imageTarget('/pages/coupon/detail?id=43');
const groupTarget = imageTarget('/pages/goods/group-list?groupIds=447593842');
assert.equal(imageTarget('/pages/index/page?id=48'), undefined);
let claimed = false;
const couponLookup = { coupons: async (ids) => {
  assert.equal(ids, '43');
  return { code: 0, data: [{ id: 43, canTake: !claimed }] };
} };
assert.equal(await canShowHomeImage(couponTarget, couponLookup), true);
claimed = true;
assert.equal(await canShowHomeImage(couponTarget, couponLookup), false);
const originalGroup = { id: 447593842, name: '新人专区' };
for (const neverOrdered of [true, false]) {
  const groupLookup = { groups: async (ids) => {
    assert.equal(ids, '447593842');
    return { code: 0, data: await visibleStoreGroups([originalGroup], async () => neverOrdered) };
  } };
  assert.equal(await canShowHomeImage(groupTarget, groupLookup), neverOrdered);
}
const normalGroup = { id: 447593840, name: '品牌自营' };
assert.deepEqual(await visibleStoreGroups([originalGroup, normalGroup], async () => false), [normalGroup]);
assert.deepEqual(await visibleStoreGroups([normalGroup], () => assert.fail()), [normalGroup]);
context.api.getNewcomerCoupon = async () => ({ code: 0, data: { showEntry: true, reasonCode: 'ALREADY_TAKEN' } });
assert.deepEqual(await getVisibleNewcomerCoupons([5], context), []);

assert.equal(await canShowHomeImage(couponTarget, { coupons: async () => ({ code: 0, data: [] }) }), false);
assert.equal(await canShowHomeImage(couponTarget, {
  coupons: async () => ({ code: 0, data: [{ id: 43, newcomerOnly: true, canTake: true }] }),
  newcomer: async () => false,
}), false);
assert.deepEqual(await visibleStoreGroups([normalGroup, originalGroup], async () => {
  throw new Error('网络中断');
}), [normalGroup]);
