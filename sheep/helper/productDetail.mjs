const toCount = (value) => {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, Math.trunc(count)) : 0;
};

export function getRemainingStock(selectedSku, product) {
  return toCount(selectedSku?.id ? selectedSku.stock : product?.stock);
}

// 报价单位为分。没有优惠时字段为空，0 也可能是有效的活动价。
function getSkuQuote(sku, loggedIn) {
  const price = Number(sku.price);
  const member = loggedIn
    ? sku.memberPrice ?? (sku.promotionType === 6 ? sku.promotionPrice : null)
    : null;
  const isActivity = sku.promotionType === 4 || (sku.promotionType == null && sku.promotionPrice > 0);
  const activity = sku.activityPrice ?? (isActivity ? sku.promotionPrice : null);
  const hasMember = Number.isFinite(member) && member >= 0 && member < price;
  const hasActivity = Number.isFinite(activity) && activity >= 0 && activity < price;
  if (hasMember && (!hasActivity || member <= activity)) {
    return { label: '会员价', price: member, originalPrice: price };
  }
  if (hasActivity) return { label: '活动价', price: activity, originalPrice: price };
  return { label: '正常价格', price };
}

export function getSkuMemberPrice(sku) {
  const price = sku?.memberPrice ?? (sku?.promotionType === 6 ? sku.promotionPrice : null);
  return price > 0 && price < Number(sku?.price) ? price : 0;
}

// 批量报价只提供 inStock，商品详情还会提供库存数量。
function canQuote(sku) {
  return sku.inStock !== false && (sku.stock == null || sku.stock > 0) && Number.isFinite(sku.price);
}

export function getGoodsDisplayPrice(selectedSku, settlementSku, product, loggedIn = true) {
  if (selectedSku?.id) {
    const sku = settlementSku?.id === selectedSku.id
      ? { ...selectedSku, ...settlementSku }
      : selectedSku;
    if (canQuote(sku)) return getSkuQuote(sku, loggedIn);
  }
  const skus = (product?.skus || []).filter((sku) => sku.stock > 0 && canQuote(sku));
  if (!skus.length) return { label: '正常价格', price: product?.price ?? 0 };
  const quotes = skus.map((sku) => getSkuQuote(sku, loggedIn));
  const label = quotes.every((item) => item.label === quotes[0].label) ? quotes[0].label : '优惠价';
  const prices = quotes.map((item) => item.price);
  const result = { label, price: Math.min(...prices) };
  const maxPrice = Math.max(...prices);
  if (maxPrice > result.price) result.maxPrice = maxPrice;
  if (label !== '正常价格') {
    const originals = skus.map((sku) => sku.price);
    result.originalPrice = Math.min(...originals);
    const max = Math.max(...originals);
    if (max > result.originalPrice) result.originalMaxPrice = max;
  }
  return result;
}

// 卡片只展示最低报价，比较价必须来自同一规格。
export function getCardDisplayPrice(skus, loggedIn = true) {
  let best;
  for (const sku of skus) {
    if (!canQuote(sku)) continue;
    const quote = getSkuQuote(sku, loggedIn);
    if (best && quote.price > best.price) continue;
    if (best && quote.price === best.price && quote.label !== '会员价') continue;
    if (quote.label === '活动价' || (sku.activityPrice != null && sku.activityPrice < sku.price)) {
      quote.hasActivity = true;
    }
    if (loggedIn && quote.label === '活动价') {
      const memberPrice = getSkuMemberPrice(sku);
      if (memberPrice) quote.memberPrice = memberPrice;
    }
    best = quote;
  }
  return best;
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
