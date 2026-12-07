const RECEIPT_COMPONENT_APP_ID = 'wx1183b055aeec94d1';
let pendingReceipt;

export function startWechatReceipt(order, wxApi, onVerified, onLaunchError) {
  const receipt = order.wechatReceipt;
  if (!receipt?.required || typeof wxApi?.openBusinessView !== 'function') {
    return false;
  }
  let extraData;
  if (receipt.transactionId) {
    extraData = { transaction_id: receipt.transactionId };
  } else if (receipt.merchantId && receipt.merchantTradeNo) {
    extraData = {
      merchant_id: receipt.merchantId,
      merchant_trade_no: receipt.merchantTradeNo,
    };
  } else {
    return false;
  }
  const pending = { orderId: order.id, extraData, onVerified };
  pendingReceipt = pending;
  wxApi.openBusinessView({
    businessType: 'weappOrderConfirm',
    extraData,
    fail() {
      if (pendingReceipt === pending) {
        pendingReceipt = undefined;
        onLaunchError();
      }
    },
  });
  return true;
}

export async function handleWechatReceiptReturn(options, verifyReceipt) {
  const referrer = options?.referrerInfo;
  if (!pendingReceipt || referrer?.appId !== RECEIPT_COMPONENT_APP_ID) {
    return;
  }
  const pending = pendingReceipt;
  pendingReceipt = undefined;
  const returned = referrer.extraData;
  const request = returned?.req_extradata;
  if (
    returned?.status !== 'success' ||
    !request ||
    !Object.entries(pending.extraData).every(([key, value]) => request[key] === value)
  ) {
    return;
  }
  const result = await verifyReceipt(pending.orderId);
  if (result?.code === 0 && result.data === true) {
    await pending.onVerified();
  }
}
