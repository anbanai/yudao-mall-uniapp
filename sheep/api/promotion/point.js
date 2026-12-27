import request from '@/sheep/request';

const PointApi = {
  // 获得积分商城活动分页
  getPointActivityPage: (params, custom) => {
    return request({ url: '/promotion/point-activity/page', method: 'GET', params, custom });
  },

  // 获得积分商城活动列表，基于活动编号数组
  getPointActivityListByIds: (ids, custom) => {
    return request({
      custom,
      url: '/promotion/point-activity/list-by-ids',
      method: 'GET',
      params: {
        ids,
      },
    });
  },

  // 获得积分商城活动明细
  getPointActivity: (id) => {
    return request({
      url: '/promotion/point-activity/get-detail',
      method: 'GET',
      params: { id },
    });
  },
};

export default PointApi;
