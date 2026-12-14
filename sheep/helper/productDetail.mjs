const toCount = (value) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
};

export function getRemainingStock(selectedSku, product) {
  return toCount(selectedSku?.id ? selectedSku.stock : product?.stock);
}

export function getSkuMemberPrice(sku) {
  const price = Number(sku?.memberPrice) ||
    (sku?.promotionType === 6 ? Number(sku.promotionPrice) : 0);
  return price > 0 && price < Number(sku?.price) ? price : 0;
}

export function getGoodsDisplayPrice(selectedSku, settlementSku, product, member = true) {
  const promotionPrice = Number(settlementSku?.promotionPrice);
  if (settlementSku?.id && promotionPrice > 0 && (member || settlementSku.promotionType !== 6)) {
    const originalPrice = selectedSku?.price ?? product?.price;
    return settlementSku.promotionType === 6
      ? { label: '会员价', price: promotionPrice, originalPrice }
      : { label: '活动价', price: promotionPrice };
  }
  const price = selectedSku?.price ?? product?.price;
  const memberPrice = member ? getSkuMemberPrice(selectedSku?.id ? selectedSku : settlementSku) : 0;
  if (memberPrice > 0 && memberPrice < Number(price)) {
    return { label: '会员价', price: memberPrice, originalPrice: price };
  }
  return { label: '正常价格', price };
}

function getSkuActivityPrice(sku) {
  return Number(sku.activityPrice ?? (sku.promotionType === 4 ? sku.promotionPrice : 0)) || 0;
}

// 商品卡片展示可买规格的最低活动价和最低会员价。
export function getCardPrices(skus) {
  let regularPrice;
  let activityPrice = 0;
  let memberPrice = 0;
  for (const sku of skus) {
    if (sku.inStock === false) continue;
    if (Number.isFinite(sku.price) && sku.price >= 0) {
      regularPrice = Math.min(regularPrice ?? sku.price, sku.price);
    }
    const activity = getSkuActivityPrice(sku);
    const member = Number(sku.memberPrice ?? (sku.promotionType === 6 ? sku.promotionPrice : 0));
    if (activity > 0 && (!activityPrice || activity < activityPrice)) activityPrice = activity;
    if (member > 0 && (!memberPrice || member < memberPrice)) memberPrice = member;
  }
  return { regularPrice, activityPrice, memberPrice };
}

export function getActivityPriceRange(product, selectedSku) {
  const candidates = selectedSku?.id ? [selectedSku] : (product?.skus || []).filter((sku) => sku.stock > 0);
  const prices = candidates.map(getSkuActivityPrice).filter((price) => price > 0);
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;
}

export function getGoodsPriceRange(product, member = false) {
  const skus = (product?.skus || []).filter((sku) => Number(sku.stock) > 0);
  const prices = skus
    .map((sku) => member ? getSkuMemberPrice(sku) : Number(sku.price))
    .filter((price) => Number.isFinite(price) && price > 0);
  if (!prices.length) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function getPointSkuQuantityLimit(sku) {
  return Math.min(toCount(sku?.stock), toCount(sku?.limitCount ?? 1));
}

export function getRedeemedCount(activity) {
  return Math.max(toCount(activity?.totalStock) - toCount(activity?.stock), 0);
}

export function getProductHeading(name = '') {
  const match = name.trim().match(/^(\d+周年庆)\s*【([^】]+)】\s*(\S+)\s+(.+)$/);
  if (!match) return { title: name };
  const [, badge, product, variety, features] = match;
  return { badge, title: product + ' · ' + variety, subtitle: features.replace(/\s+/g, ' · ') };
}

export function getPreSaleLabel(product) {
  if (product?.isPreSale !== true) return '';
  const deliveryDays = toCount(product.deliveryDays);
  return deliveryDays > 0 ? `预售 · 付款后${deliveryDays}天内发货` : '预售商品';
}

export function getPointExchangeStatus(balance, pointPerUnit, quantity = 1) {
  const available = toCount(balance);
  const unitPoints = toCount(pointPerUnit);
  const count = Math.max(1, toCount(quantity));
  const required = unitPoints * count;
  return {
    available,
    required,
    shortfall: Math.max(required - available, 0),
    canExchange: available >= required,
  };
}
