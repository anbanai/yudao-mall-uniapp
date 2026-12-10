function nonNegativeInteger(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(Math.trunc(number), 0) : 0;
}

export function getRedeemedCount(totalStock, remainingStock) {
  return Math.max(nonNegativeInteger(totalStock) - nonNegativeInteger(remainingStock), 0);
}

export function getPointExchangeStatus(pointPerItem, availablePoint, count = 1) {
  const requiredPoint = nonNegativeInteger(pointPerItem) * Math.max(nonNegativeInteger(count), 1);
  const normalizedAvailablePoint = nonNegativeInteger(availablePoint);
  const shortfall = Math.max(requiredPoint - normalizedAvailablePoint, 0);

  return {
    requiredPoint,
    availablePoint: normalizedAvailablePoint,
    shortfall,
    canExchange: shortfall === 0,
  };
}

export function getPointOffers(activity, goods) {
  if (!activity || !goods?.skus) return [];
  const skus = new Map(goods.skus.map((sku) => [String(sku.id), sku]));
  return activity.products.flatMap((product) => {
    if (nonNegativeInteger(product.point) < 1) return [];
    const sku = skus.get(String(product.skuId));
    if (!sku) return [];
    const limitCount = nonNegativeInteger(product.count ?? 1);
    const stock = limitCount > 0
      ? Math.min(...[goods.stock, sku.stock, activity.stock, product.stock].map(nonNegativeInteger))
      : 0;
    return [{ ...product, stock, limitCount }];
  });
}
