import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  handleWechatReceiptReturn,
  startWechatReceipt,
} from '../sheep/helper/wechatOrderReceipt.mjs';

const componentAppId = 'wx1183b055aeec94d1';
const order = { id: 42, wechatReceipt: { required: true, transactionId: 'wx-trade-7' } };

test('等待微信组件回传匹配订单，再由服务端验证一次收货', async () => {
  let options;
  const verified = [];
  const refreshed = [];
  assert.equal(
    startWechatReceipt(order, {
      openBusinessView(value) {
        options = value;
      },
    }, () => refreshed.push(order.id), assert.fail),
    true,
  );
  assert.equal(options.businessType, 'weappOrderConfirm');
  assert.deepEqual(options.extraData, { transaction_id: 'wx-trade-7' });
  const verify = async (id) => {
    verified.push(id);
    return { code: 0, data: true };
  };
  const extraData = { status: 'success', req_extradata: options.extraData };
  await handleWechatReceiptReturn({ referrerInfo: { appId: 'wrong-app', extraData } }, verify);
  assert.deepEqual(verified, []);
  const returned = { referrerInfo: { appId: componentAppId, extraData } };
  await handleWechatReceiptReturn(returned, verify);
  await handleWechatReceiptReturn(returned, verify);
  assert.deepEqual(verified, [order.id]);
  assert.deepEqual(refreshed, [order.id]);
});

test('仅接受相同订单键，服务端未验证时保持原订单状态', async () => {
  let options;
  const openBusinessView = (value) => { options = value; };
  const merchantOrder = {
    id: 55,
    wechatReceipt: { required: true, merchantId: '123', merchantTradeNo: 'order-55' },
  };
  const start = () =>
    startWechatReceipt(merchantOrder, { openBusinessView }, assert.fail, assert.fail);
  assert.equal(start(), true);
  assert.deepEqual(options.extraData, { merchant_id: '123', merchant_trade_no: 'order-55' });
  const returned = (status, extraData) => ({
    referrerInfo: { appId: componentAppId, extraData: { status, req_extradata: extraData } },
  });
  await handleWechatReceiptReturn(returned('success', { merchant_id: '123' }), assert.fail);
  assert.equal(start(), true);
  await handleWechatReceiptReturn(returned('cancel', options.extraData), assert.fail);
  assert.equal(start(), true);
  await handleWechatReceiptReturn(returned('success', options.extraData), async (id) => {
    assert.equal(id, 55);
    return { code: 0, data: false };
  });
});

test('缺少可用交易键或客户端不支持时不会调用微信组件', () => {
  const openBusinessView = assert.fail;
  assert.equal(
    startWechatReceipt({ id: 32, wechatReceipt: { required: true } },
      { openBusinessView }, assert.fail, assert.fail),
    false,
  );
  assert.equal(startWechatReceipt(order, {}, assert.fail, assert.fail), false);
});
