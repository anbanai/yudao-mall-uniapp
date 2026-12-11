import request from '@/sheep/request';

const ActivityApi = {
  getProductOffers: (spuIds) => request({
    url: '/promotion/activity/product-offers',
    method: 'GET',
    params: { spuIds },
    custom: { showLoading: false, showError: false },
  }),
  // 获得单个商品，进行中的拼团、秒杀、砍价活动信息
  getActivityListBySpuId: (spuId) => {
    return request({
      url: '/promotion/activity/list-by-spu-id',
      method: 'GET',
      params: {
        spuId,
      },
    });
  },
};

export default ActivityApi;
