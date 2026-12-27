import request from '@/sheep/request';

const CategoryApi = {
  // 查询分类列表
  getCategoryList: () => {
    return request({
      url: '/product/category/list',
      method: 'GET',
    });
  },
  // 查询分类列表，指定编号
  getCategoryListByIds: (ids, custom) => {
    return request({
      url: '/product/category/list-by-ids',
      custom,
      method: 'GET',
      params: { ids },
    });
  },
};

export default CategoryApi;
