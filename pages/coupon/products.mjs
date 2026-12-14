// 商品分页接口会返回子分类，结算按商品本身的分类校验。
export async function couponProducts(api, coupon, pageNo, pageSize = 12) {
  const empty = { list: [], more: false };
  if (coupon?.status !== 1 || coupon.couponType === 2) return empty;
  const scope = coupon.productScope;
  const ids = [...new Set((coupon.productScopeValues || []).map(String).filter((id) => /^[1-9][0-9]*$/.test(id)))];
  if (![1, 2, 3].includes(scope) || (scope !== 1 && !ids.length)) return empty;
  const batch = ids.slice((pageNo - 1) * pageSize, pageNo * pageSize);
  if (scope === 2 && !batch.length) return empty;
  const result = scope === 2
    ? await api.getSpuListByIds(batch.join(','))
    : await api.getSpuPage({ pageNo, pageSize, ...(scope === 3 ? { categoryIds: ids.join(',') } : {}) });
  const items = scope === 2 ? result?.data : result?.data?.list;
  if (result?.code !== 0 || !Array.isArray(items)) throw new Error('适用商品加载失败');
  return {
    list: items.filter((item) => {
      if (!item?.id || item.stock === 0) return false;
      if (scope === 2) return batch.includes(String(item.id));
      return scope === 1 || ids.includes(String(item.categoryId));
    }),
    more: pageNo * pageSize < (scope === 2 ? ids.length : result.data.total),
  };
}
