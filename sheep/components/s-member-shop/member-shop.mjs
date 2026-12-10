const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;

export function buildMemberShopQuery(property = {}) {
  const sort = {
    latest: { sortField: 'createTime', sortAsc: false },
    sales: { sortField: 'salesCount', sortAsc: false },
    priceAsc: { sortField: 'price', sortAsc: true },
    priceDesc: { sortField: 'price', sortAsc: false },
  }[property.sortType] || {};
  const requestedSize = Number(property.pageSize);

  return {
    pageNo: 1,
    pageSize: Number.isFinite(requestedSize)
      ? Math.min(Math.max(Math.trunc(requestedSize), 1), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE,
    memberShop: true,
    ...sort,
  };
}
