import request from '@/sheep/request';

// 仅由佣金和提现页引入，避免被公共 API 的 eager glob 打包。
export default {
  createBrokerageWithdraw: (data) => {
    return request({
      url: '/trade/brokerage-withdraw/create',
      method: 'POST',
      data,
    });
  },
  getBrokerageWithdrawPage: (params) => {
    const queryString = Object.keys(params)
      .map((key) => encodeURIComponent(key) + '=' + params[key])
      .join('&');
    return request({
      url: `/trade/brokerage-withdraw/page?${queryString}`,
      method: 'GET',
    });
  },
  getBrokerageWithdraw: (id) => {
    return request({
      url: `/trade/brokerage-withdraw/get`,
      method: 'GET',
      params: { id },
    });
  },
};
