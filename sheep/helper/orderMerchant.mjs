export function orderMerchantName(name) {
  const label = name?.trim();
  if (!label || label === '平台自营' || label === '平台自营商家') return '商家待核实';
  return label;
}
