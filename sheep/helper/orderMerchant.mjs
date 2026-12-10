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
