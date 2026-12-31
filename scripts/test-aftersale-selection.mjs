import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createAfterSaleSelectionState,
  setAfterSaleConfig,
  toggleAfterSaleWay,
  selectAfterSaleReason,
} from '../sheep/helper/afterSaleSelection.mjs';

const applySource = fs.readFileSync(
  new URL('../pages/order/aftersale/apply.vue', import.meta.url),
  'utf8',
);
assert.match(applySource, /:data-way="item\.value"[\s\S]*@tap="onRefundTypeTap"/);
assert.match(applySource, /:data-reason="item"[\s\S]*@tap="onReasonSelect"/);
assert.doesNotMatch(applySource, /@tap="onRefundTypeTap\(item\.value\)"/);
assert.doesNotMatch(applySource, /@tap="onReasonSelect\(item\)"/);
assert.doesNotMatch(
  applySource,
  /<uni-forms[^>]*v-model="formData"/,
  'uni-forms must not generate an assignment to const formData',
);
assert.match(applySource, /<uni-forms[^>]*:modelValue="formData"/);
assert.match(applySource, /if \(!formData\.applyReason\)/);
assert.match(applySource, /formData\.way === '30' \? '换货原因'/);
assert.match(applySource, /refundPrice: formData\.way === '30' \? 0/);

const rejectedDetail = fs.readFileSync(new URL('../pages/order/aftersale/detail.vue', import.meta.url), 'utf8');
const listSource = fs.readFileSync(new URL('../pages/order/aftersale/list.vue', import.meta.url), 'utf8');
assert.match(listSource, /order\.way === 30 \? '换货'/);
assert.match(listSource, /name: '处理中',\s+value: \[20, 30, 40, 41, 42\]/);
assert.match(rejectedDetail, /state\.info\.way === 30 \? '预约上门取件'/);
assert.match(rejectedDetail, /v-if="state.info.status === 62 && state.info.orderId"\s+class="[^"]+"\s+@tap="sheep\.\$router\.go\('\/pages\/order\/detail', \{ id: state.info.orderId \}\)"/);

const state = createAfterSaleSelectionState();

toggleAfterSaleWay(state, '10');
assert.equal(state.way, '10');

toggleAfterSaleWay(state, '10');
assert.equal(state.way, '');
assert.deepEqual(state.reasonList, []);

setAfterSaleConfig(state, {
  afterSaleRefundReasons: ['退款原因 A'],
  afterSaleReturnReasons: ['退货原因 B'],
});
toggleAfterSaleWay(state, '20');
assert.deepEqual(state.reasonList, ['退货原因 B']);

selectAfterSaleReason(state, '退货原因 B');
assert.equal(state.currentValue, '退货原因 B');

setAfterSaleConfig(state, {
  afterSaleRefundReasons: JSON.stringify(['退款原因 C']),
  afterSaleReturnReasons: [{ title: '退货原因 D' }],
});
toggleAfterSaleWay(state, '10');
assert.deepEqual(state.reasonList, ['退款原因 C']);
toggleAfterSaleWay(state, '20');
assert.deepEqual(state.reasonList, ['退货原因 D']);
toggleAfterSaleWay(state, '30');
assert.deepEqual(state.reasonList, ['退货原因 D']);

console.log('aftersale selection tests passed');
