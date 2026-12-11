import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const goods = await read('pages/goods/components/product-detail.vue');
const confirm = await read('pages/order/confirm.vue');
const checkout = await import('../sheep/helper/orderMerchant.mjs');

test('collection remains available on the normal commerce navigation', async () => {
  const tabbar = await read('pages/goods/components/detail/detail-tabbar.vue');
  assert.ok(tabbar.includes('v-if="collectIcon"'));
  assert.ok(tabbar.includes('requireFormalAuth'));
});

test('order grouping keeps distinct merchant ids with the same display name', () => {
  assert.equal(typeof checkout.groupOrderItems, 'function');
  const cart = [{ merchantId: 11, merchantName: '茶商', skuId: 2 },
    { merchantId: 22, merchantName: '茶商', skuId: 3 }, { merchantId: 11, merchantName: '茶商', skuId: 4 }];
  const groups = checkout.groupOrderItems(cart);
  assert.deepEqual(groups.map((group) => group.items.map((item) => item.skuId)), [[2, 4], [3]]);
  assert.ok(confirm.includes(':key="merchant.key"'));
});

test('both checkout requests include only the active delivery mode fields', () => {
  const addressState = { value: { addressInfo: { id: 6 }, pickUpInfo: { id: 8 },
    receiverName: '测试', receiverMobile: '13800000000', deliveryType: 1 } };
  const start = confirm.indexOf('function buildDeliveryPayload(');
  assert.notEqual(start, -1, 'delivery fields should be shared by settlement and creation');
  const fn = new Function('addressState', confirm.slice(start, confirm.indexOf('\n  }', start) + 4) + '\n return buildDeliveryPayload;')(addressState);
  assert.deepEqual(fn(), { deliveryType: 1, addressId: 6 });
  addressState.value.deliveryType = 2;
  assert.deepEqual(fn(), { deliveryType: 2, pickUpStoreId: 8, receiverName: '测试', receiverMobile: '13800000000' });
  assert.equal(confirm.split('...buildDeliveryPayload()').length - 1, 2);
});

test('checkout sends one order remark and user orders display it once', async () => {
  const list = await read('pages/order/list.vue');
  const detail = await read('pages/order/detail.vue');
  assert.ok(confirm.includes('订单留言'));
  assert.ok(confirm.includes("remark: state.orderPayload.remark?.trim() || undefined"));
  assert.ok(!confirm.includes('merchantRemarks:'));
  assert.ok(list.includes('order.userRemark'));
  assert.ok(detail.includes('state.orderInfo.userRemark'));
});

test('an ordinary product exposes its activity directly below the main price', async () => {
  const pos = goods.indexOf('<detail-activity-tip');
  assert.ok(pos > goods.indexOf('class="price-range"') && pos < goods.indexOf('class="title-row"'));
  const tip = await read('pages/goods/components/detail/detail-activity-tip.vue');
  assert.ok(tip.includes('拼团价') && tip.includes('秒杀价'));
});

test('posting reviews stops on failure and returning to a product refreshes its preview', async () => {
  const posting = await read('pages/goods/comment/add.vue');
  const card = await read('pages/goods/components/detail/detail-comment-card.vue');
  assert.ok(posting.includes('if (result?.code !== 0) return'));
  assert.ok(card.includes('props.refreshKey'));
  assert.ok(goods.includes(':refresh-key="refreshKey"'));
});

test('portrait product labels fit the gallery and failed images offer a retry', async () => {
  assert.ok(goods.includes('imageMode="aspectFit"'));
  const gallery = await read('sheep/ui/su-swiper/su-swiper.vue');
  assert.ok(gallery.includes('重新加载') && gallery.includes('@error='));
});

test('orders show the result of the owning group and ordinary orders omit it', async () => {
  const { combinationStatusLabel } = await import('../sheep/helper/orderStatus.mjs');
  assert.deepEqual([0, 1, 2, undefined].map((status) => combinationStatusLabel({ type: 3, combinationStatus: status })),
    ['拼团中', '拼团成功', '拼团失败', '']);
  assert.equal(combinationStatusLabel({ type: 0, combinationStatus: 0 }), '');
});

test('tapping either the newcomer poster or its button triggers the same action once', async () => {
  const block = await read('sheep/components/s-coupon-block/s-coupon-block.vue');
  const card = block.slice(block.indexOf('v-for="item in newcomerCoupons"'), block.indexOf('</s-block>'));
  assert.ok(card.includes('class="newcomer-coupon" @tap="onNewcomerAction(item)"'));
  assert.ok(card.includes('@tap.stop="onNewcomerAction(item)"'));
});

test('seckill and group checkout verify current activity time, and starting a group clears its previous leader', async () => {
  for (const page of ['groupon', 'seckill']) {
    const activity = await read('pages/goods/' + page + '.vue');
    assert.ok(activity.includes('if (!canPurchaseNow()) return'));
  }
  const group = await read('pages/goods/groupon.vue');
  const create = group.slice(group.indexOf('function onCreateGroupon'), group.indexOf('function onJoinGroupon'));
  assert.ok(create.includes('state.combinationHeadId = null'));
});
