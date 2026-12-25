export function orderMerchantName(name) {
  const label = name?.trim();
  if (!label || label === '平台自营' || label === '平台自营商家') return '商家待核实';
  return label;
}

export function groupOrderItems(items = []) {
  const groups = new Map();
  for (const item of items) {
    const name = orderMerchantName(item.merchantName || item.spu?.merchantName);
    const id = item.merchantId ?? item.spu?.merchantId;
    const key = id ?? name;
    if (!groups.has(key)) groups.set(key, { id, key, name, items: [] });
    groups.get(key).items.push(item);
  }
  return [...groups.values()];
}

export function buildMerchantRemarks(groups = [], remarks = {}) {
  const result = {};
  for (const group of groups) {
    const value = remarks[group.id]?.trim();
    if (group.id != null && value) result[group.id] = value;
  }
  return result;
}

// One buyer note per merchant, even when different shipping origins split the order.
export function orderBuyerRemarks(order) {
  const remarks = new Map();
  for (const sub of order.subOrders || []) {
    const key = sub.merchantId == null ? 'sub-' + sub.id : String(sub.merchantId);
    const text = sub.buyerRemark?.trim() || '';
    const editable = sub.merchantId != null && sub.buyerRemarkEditable === true;
    if (remarks.has(key) || (!text && !editable)) continue;
    remarks.set(key, {
      subOrderId: sub.id,
      merchantId: sub.merchantId,
      name: orderMerchantName(sub.merchantName),
      text,
      editable,
    });
  }
  return [...remarks.values()];
}

// Keep fulfillment numbers, remarks and tracking attached to their own items.
// Older orders can have items without a fulfillment record.
export function orderFulfillmentGroups(order) {
  const groups = (order.subOrders || []).map((subOrder) => ({
    key: 'sub-' + subOrder.id,
    name: orderMerchantName(subOrder.merchantName),
    subOrder,
    items: [],
  }));
  const byId = new Map(groups.map((group) => [String(group.subOrder.id), group]));
  for (const remark of orderBuyerRemarks(order)) {
    byId.get(String(remark.subOrderId)).remark = remark;
  }
  const unassigned = [];
  for (const item of order.items || []) {
    const group = byId.get(String(item.subOrderId));
    if (group) group.items.push(item);
    else unassigned.push(item);
  }
  return groups.concat(
    groupOrderItems(unassigned).map((group) => ({
      ...group,
      key: 'merchant-' + group.key,
    })),
  );
}

export function groupShippingOrigins(items) {
  const parcels = new Map();
  for (const item of items) {
    const key = item.shippingOriginId ?? 'legacy';
    if (!parcels.has(key)) {
      parcels.set(key, { key, senderCity: item.senderCity, deliveryPrice: 0, items: [] });
    }
    const parcel = parcels.get(key);
    parcel.items.push(item);
    parcel.deliveryPrice += item.deliveryPrice ?? 0;
  }
  return [...parcels.values()];
}
