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
  if (items.every((item) => item.afterSaleStatus === 30)) return '已换货';
  if (items.every((item) => [10, 20, 30].includes(item.afterSaleStatus ?? 0))
    && items.some((item) => [10, 20].includes(item.afterSaleStatus))) return '售后中';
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

export function paymentCountdownText(seconds, compact = false) {
  if (seconds == null) return '';
  if (seconds === 0) return '支付已超时';
  const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  if (compact) return `剩余付款时间${seconds < 3600 ? time.slice(3) : time}`;
  return `剩余支付时间 ${time}`;
}

export function canApplyAfterSale(order, item, now = Date.now()) {
  return [10, 20, 30].includes(order.status) && item.afterSaleStatus === 0
    && item.canApplyAfterSale !== false
    && (order.afterSaleExpireTime == null || now < order.afterSaleExpireTime)
    && !(order.type === 3 && order.combinationStatus === 0);
}

export function afterSaleCandidates(order, now = Date.now()) {
  return (order.items || []).filter((item) => canApplyAfterSale(order, item, now));
}

export function isItemInAfterSale(item) {
  return item.afterSaleStatus === 10 || item.afterSaleStatus === 20;
}

export function canCommentOnOrderItem(order, item) {
  return order.status === 30 && !order.commentStatus && !item.commentStatus
    && (item.afterSaleStatus ?? 0) === 0;
}

export function commentableOrderItems(order) {
  return (order.items || []).filter((item) => canCommentOnOrderItem(order, item));
}

export function orderAfterSaleTracking(order) {
  if (order.deliveryType !== 1) return null;
  const items = (order.items || []).filter(isItemInAfterSale);
  const parcel = order.subOrders?.find((parcel) => parcel.logisticsNo
    && items.some((item) => item.subOrderId === parcel.id));
  if (parcel) return { subOrderId: parcel.id };
  if (order.logisticsNo && items.some((item) => item.subOrderId == null)) {
    return { subOrderId: null };
  }
  return null;
}

export function reorderItems(order) {
  // 活动订单不能当作普通订单按原规格直接重下。
  if (order.type !== 0 || !order.items?.length) return [];
  if (order.items.some((item) => !item.skuId || !(item.count > 0))) return [];
  return order.items.map(({ skuId, count }) => ({ skuId, count }));
}

export async function loadReorderItems(order, getDetail) {
  const items = reorderItems(order);
  if (!items.length) return [];
  const count = items.reduce((sum, item) => sum + item.count, 0);
  if (count === order.productCount) return items;

  // 待发货分页只返回未发货的明细，整单复购前必须补齐其他包裹。
  const response = await getDetail(order.id);
  if (response?.code !== 0 || response.data?.id !== order.id) return [];
  const all = reorderItems(response.data);
  return all.reduce((sum, item) => sum + item.count, 0) === order.productCount ? all : [];
}
