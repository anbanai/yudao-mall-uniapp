import request from '@/sheep/request';

import CouponApi from '@/sheep/api/promotion/coupon';
import { visibleStoreGroups } from '@/sheep/helper/homeEntry.mjs';
import { canShowVisitorEntry } from '@/sheep/helper/newcomerCoupons.mjs';
import { sessionEpoch, isCurrentSession } from '@/sheep/helper/sessionEpoch.mjs';

async function canShowNewcomerGroup(epoch) {
  if (uni.getStorageSync('token')) {
    const response = await CouponApi.getMemberNewcomerEntry();
    if (response?.code !== 401) return response?.code === 0 && response.data === true;
  }
  // #ifdef MP-WEIXIN
  return canShowVisitorEntry(CouponApi, async () => (await uni.login({ provider: 'weixin' })).code, epoch);
  // #endif
  // #ifndef MP-WEIXIN
  return false;
  // #endif
}

const GroupApi = {
  getGroupListByIds: async (ids) => {
    const epoch = sessionEpoch();
    const result = await request({
      url: '/product/group/list-by-ids',
      method: 'GET',
      params: { ids },
      custom: { showLoading: false, showError: false },
    });
    if (result?.code !== 0 || !Array.isArray(result.data)) return result;
    const data = await visibleStoreGroups(result.data, () => canShowNewcomerGroup(epoch));
    return { ...result, data: isCurrentSession(epoch) ? data : [] };
  },
  getGroupSpuPage: (params) =>
    request({
      url: '/product/group/spu-page',
      method: 'GET',
      params,
      custom: { showLoading: false, showError: false },
    }),
};

export default GroupApi;
