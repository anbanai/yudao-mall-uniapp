// 通用券的子范围与商品券、品类券的类型值相互独立。
export function couponProductRange(coupon) {
  if (coupon?.couponType === 2) return { kind: 'exchange', label: '兑换指定商品' };
  if (coupon?.productScope === 3) return { kind: 'category', label: '指定分类可用' };
  if (coupon?.productScope === 2) return { kind: 'include', label: '指定商品可用' };
  if (coupon?.productScope === 1) {
    switch (coupon.generalProductScope ?? 1) {
      case 1: return { kind: 'all', label: '全部商品可用' };
      case 2: return { kind: 'include', label: '指定商品可用' };
      case 3: return { kind: 'exclude', label: '指定商品不可用' };
    }
  }
  return { kind: 'invalid', label: '暂无适用商品' };
}

// 商品分页接口会返回子分类，结算按商品本身的分类校验。
export async function couponProducts(api, coupon, pageNo, pageSize = 12) {
  const empty = { list: [], more: false };
  const { kind } = couponProductRange(coupon);
  if (coupon?.status !== 1 || kind === 'exchange' || kind === 'invalid') return empty;
  const ids = [...new Set((coupon.productScopeValues || []).map(String).filter((id) => /^[1-9][0-9]*$/.test(id)))];
  if (kind !== 'all' && !ids.length) return empty;
  const byId = kind === 'include';
  const batch = ids.slice((pageNo - 1) * pageSize, pageNo * pageSize);
  if (byId && !batch.length) return empty;
  const result = byId
    ? await api.getSpuListByIds(batch.join(','))
    : await api.getSpuPage({ pageNo, pageSize, ...(kind === 'category' ? { categoryIds: ids.join(',') } : {}) });
  const items = byId ? result?.data : result?.data?.list;
  if (result?.code !== 0 || !Array.isArray(items)) throw new Error('适用商品加载失败');
  return {
    list: items.filter((item) => {
      if (!item?.id || item.stock === 0) return false;
      if (byId) return batch.includes(String(item.id));
      if (kind === 'exclude') return !ids.includes(String(item.id));
      return kind === 'all' || ids.includes(String(item.categoryId));
    }),
    more: pageNo * pageSize < (byId ? ids.length : result.data.total),
  };
}
