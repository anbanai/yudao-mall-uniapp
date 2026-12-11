export const ORDER_COUNT_KEYS = [
  'allCount',
  'unpaidCount',
  'undeliveredCount',
  'deliveredCount',
  'uncommentedCount',
  'afterSaleCount',
];

export function createDefaultOrderCount() {
  return ORDER_COUNT_KEYS.reduce((count, key) => {
    count[key] = 0;
    return count;
  }, {});
}

export function normalizeOrderCount(data = {}) {
  return ORDER_COUNT_KEYS.reduce((count, key) => {
    const value = Number(data?.[key]);
    count[key] = Number.isFinite(value) && value >= 0 ? value : 0;
    return count;
  }, {});
}

export function createOrderCountRefresher({ fetchOrderCount, applyOrderCount }) {
  let latestRequest = 0;

  return async function refreshOrderCount() {
    const requestId = ++latestRequest;
    const response = await fetchOrderCount();
    if (requestId !== latestRequest) {
      return { stale: true };
    }
    if (response?.code !== 0) {
      return { ok: false };
    }
    applyOrderCount(normalizeOrderCount(response.data));
    return { ok: true };
  };
}

export function orderAfterSaleLabel(status, items) {
  if (!items?.length) return '';
  if (items.every((item) => item.afterSaleStatus === 20)) return '已退款';
  if (items.every((item) => [10, 20].includes(item.afterSaleStatus ?? 0))) return '售后中';
  if (status === 10) {
    const pending = items.filter((item) => item.subOrderId == null || item.subOrderStatus === 10);
    if (pending.some((item) => !item.afterSaleStatus)) return '';
    if (pending.some((item) => item.afterSaleStatus === 10)) return '售后中';
    return '部分已发货';
  }
  return '';
}

export function combinationStatusLabel(order) {
  if (order.type !== 3) return '';
  return ['拼团中', '拼团成功', '拼团失败'][order.combinationStatus] || '';
}

export function remainingPaymentSeconds(order, now) {
  if (order.status !== 0 || !Number.isFinite(order.payExpireTime) || order.payExpireTime <= 0) {
    return null;
  }
  return Math.max(0, Math.ceil((order.payExpireTime - now) / 1000));
}

export function paymentCountdownText(seconds) {
  if (seconds == null) return '';
  if (seconds === 0) return '支付已超时';
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  return `剩余支付时间 ${time}`;
}
