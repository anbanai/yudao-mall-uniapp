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
