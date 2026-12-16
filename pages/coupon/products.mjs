// 通用券的子范围与商品券、品类券的类型值相互独立。
export function couponProductRange(coupon) {
  if (coupon?.couponType === 2) return { kind: 'exchange', label: '兑换指定商品' };
  const originalOnly = coupon?.stackWithPromotion === false;
  const include = {
    kind: 'include',
    label: originalOnly ? '仅限指定商品原价购买时使用' : '指定商品可用',
  };
  if (coupon?.productScope === 3) {
    return {
      kind: 'category',
      label: originalOnly ? '仅限指定分类原价购买时使用' : '指定分类可用',
    };
  }
  if (coupon?.productScope === 2) return include;
  if (coupon?.productScope === 1) {
    switch (coupon.generalProductScope ?? 1) {
      case 1:
        return { kind: 'all', label: originalOnly ? '仅原价购买时可用' : '全部商品可用' };
      case 2:
        return include;
      case 3:
        return {
          kind: 'exclude',
          label: originalOnly ? '仅原价购买时可用，指定商品除外' : '指定商品不可用',
        };
    }
  }
  return { kind: 'invalid', label: '暂无适用商品' };
}

// 结算按最后一个达标档位计算满减。列表只判断单件已触发的减价，凑单后的优惠由结算确认。
function hasSingleItemDiscount(activity, price) {
  if (!activity?.rules?.length) return false;
  const value = activity.conditionType === 10 ? price : 1; // 10 满金额，20 满件数
  for (let i = activity.rules.length - 1; i >= 0; i--) {
    const rule = activity.rules[i];
    if (value >= rule.limit) return rule.discountPrice > 0;
  }
  return false;
}

// 结算报价在会员价或限时折扣实际生效时才返回 promotionPrice，零元活动价也要排除。
function lowestOriginalPrice(quote) {
  if (!Array.isArray(quote?.skus)) throw new Error('商品价格信息不完整');
  let lowest;
  for (const sku of quote.skus) {
    if (sku?.inStock === false) continue;
    if (sku?.inStock !== true || !Number.isSafeInteger(sku.price)) {
      throw new Error('商品价格信息不完整');
    }
    if (
      sku.price <= 0 ||
      sku.promotionPrice != null ||
      hasSingleItemDiscount(quote.rewardActivity, sku.price)
    ) {
      continue;
    }
    if (lowest === undefined || sku.price < lowest) lowest = sku.price;
  }
  return lowest;
}

async function originalPriceProducts(api, items) {
  const result = await api.getSettlementProduct(items.map((item) => item.id).join(','));
  if (result?.code !== 0 || !Array.isArray(result.data)) throw new Error('商品价格加载失败');
  const quotes = new Map(result.data.map((quote) => [String(quote.spuId), quote]));
  const products = [];
  for (const item of items) {
    const price = lowestOriginalPrice(quotes.get(String(item.id)));
    if (price !== undefined) products.push({ ...item, price });
  }
  return products;
}

// 商品分页接口会返回子分类，结算按商品本身的分类校验。
export async function couponProducts(api, coupon, pageNo, pageSize = 12) {
  const empty = { list: [], more: false };
  const { kind } = couponProductRange(coupon);
  if (coupon?.status !== 1 || kind === 'exchange' || kind === 'invalid') return empty;
  const ids = [
    ...new Set(
      (coupon.productScopeValues || []).map(String).filter((id) => /^[1-9][0-9]*$/.test(id)),
    ),
  ];
  if (kind !== 'all' && !ids.length) return empty;
  const byId = kind === 'include';
  const batch = ids.slice((pageNo - 1) * pageSize, pageNo * pageSize);
  if (byId && !batch.length) return empty;
  const result = byId
    ? await api.getSpuListByIds(batch.join(','))
    : await api.getSpuPage({
        pageNo,
        pageSize,
        ...(kind === 'category' ? { categoryIds: ids.join(',') } : {}),
      });
  const items = byId ? result?.data : result?.data?.list;
  if (result?.code !== 0 || !Array.isArray(items)) throw new Error('适用商品加载失败');
  const scoped = items.filter((item) => {
    if (!item?.id || item.stock === 0) return false;
    if (byId) return batch.includes(String(item.id));
    if (kind === 'exclude') return !ids.includes(String(item.id));
    return kind === 'all' || ids.includes(String(item.categoryId));
  });
  return {
    list:
      coupon.stackWithPromotion === false && scoped.length
        ? await originalPriceProducts(api, scoped)
        : scoped,
    more: pageNo * pageSize < (byId ? ids.length : result.data.total),
  };
}
