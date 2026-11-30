import { normalizeGroupIds } from '../components/s-goods-group/product-group.mjs';

export function getHomeImageTarget(item) {
  if (item?.id !== 'ImageBar') return;
  const [path, query = ''] = String(item.property?.url || '').split('?');
  // URLSearchParams is unavailable in some WeChat base libraries.
  const params = Object.fromEntries(query.split('&').map((entry) => entry.split('=')));
  if (path === '/pages/coupon/detail' && /^\d+$/.test(params.id)) {
    return { type: 'coupon', id: Number(params.id) };
  }
  if (path === '/pages/goods/group-list' && params.groupIds) {
    return { type: 'group', ids: normalizeGroupIds(params.groupIds) };
  }
}

export async function canShowHomeImage(target, { coupons, groups, newcomer }) {
  if (target.type === 'group') {
    const response = await groups(target.ids.join(','));
    return response?.code === 0 && response.data?.length > 0;
  }
  const response = await coupons(String(target.id));
  const template = response?.data?.find((item) => Number(item.id) === target.id);
  if (response?.code !== 0 || !template || template.canTake !== true) return false;
  return template.newcomerOnly ? newcomer(target.id) : true;
}

export async function visibleStoreGroups(groups, checkEligibility) {
  const isNewcomer = (group) => group.name?.trim() === '新人专区';
  if (!groups.some(isNewcomer)) return groups;
  try {
    if (await checkEligibility()) return groups;
  } catch {
    // An unavailable identity check only affects the newcomer section.
  }
  return groups.filter((group) => !isNewcomer(group));
}
