import request from '@/sheep/request';

const CommentApi = {
  // 获得商品好评率
  getCommentRate: (spuId) => {
    return request({
      url: '/product/comment/rate',
      method: 'GET',
      params: { spuId },
      custom: {
        showLoading: false,
        showError: false,
      },
    });
  },
  // 获得商品评价分页
  getCommentPage: (spuId, pageNo, pageSize, type) => {
    return request({
      url: '/product/comment/page',
      method: 'GET',
      params: {
        spuId,
        pageNo,
        pageSize,
        type,
      },
      custom: {
        showLoading: false,
        showError: false,
      },
    });
  },
};
export default CommentApi;
