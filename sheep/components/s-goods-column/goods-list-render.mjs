/**
 * Append a page without replacing the arrays that already back rendered cards.
 * Keeping those arrays stable lets Vue and the mini-program renderer retain
 * previously loaded card instances while a new page is committed.
 */
export function appendGoodsToColumns(leftGoods, rightGoods, items = []) {
  const offset = leftGoods.length + rightGoods.length;
  items.forEach((item, index) => {
    (offset + index) % 2 === 0 ? leftGoods.push(item) : rightGoods.push(item);
  });
}

export function appendUniqueGoods(target, items = []) {
  const seenIds = new Set(target.map((item) => String(item.id)));
  const appended = [];
  for (const item of items) {
    if (item?.id == null) continue;
    const id = String(item.id);
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    target.push(item);
    appended.push(item);
  }
  return appended;
}

export function isSoldOut(item) {
  // 活动列表的 stock 是活动额度，合并商品详情后则是商品库存。任一明确耗尽即售罄。
  return [item.stock, item.spuStock, item.pointStock, item.seckillStock].some((stock) => {
    const value = typeof stock === 'string' && stock.trim() ? Number(stock) : stock;
    return Number.isFinite(value) && value <= 0;
  });
}

export function isCartItemSoldOut({ unavailable, spu, sku }) {
  // 下架、商品或规格已删除仍使用购物车的失效提示。
  if (!unavailable || spu?.status !== 1 || !sku) return false;
  return isSoldOut(spu) || isSoldOut(sku);
}

export function applyProductOffers(products, offers) {
  for (const product of products) {
    product.promos = offers
      .filter((offer) => String(offer.spuId) === String(product.id) && [1, 3].includes(offer.type))
      .map((offer) => {
        const label = offer.type === 1 ? '秒杀' : '拼团';
        const price = Number.isInteger(offer.price) ? ' ¥' + (offer.price / 100).toFixed(2) + '起' : '';
        return { id: offer.type + '-' + offer.activityId, title: label + price };
      });
  }
}
