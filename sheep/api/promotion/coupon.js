import request from '@/sheep/request';

const CouponApi = {
  // 获得优惠劵模板列表
  getCouponTemplateListByIds: (ids, claimableOnly = true) => {
    return request({
      url: '/promotion/coupon-template/list-by-ids',
      method: 'GET',
      params: { ids, claimableOnly },
      custom: {
        noRefresh: true, // 携带当前会员凭证以返回真实的 canTake
        showLoading: false, // 不展示 Loading，避免领取优惠劵时，不成功提示
        showError: false,
      },
    });
  },
  // 获得优惠劵模版列表
  getCouponTemplateList: (spuId, productScope, count) => {
    return request({
      url: '/promotion/coupon-template/list',
      method: 'GET',
      params: { spuId, productScope, count },
    });
  },
  // 获得优惠劵模版分页
  getCouponTemplatePage: (params) => {
    return request({
      url: '/promotion/coupon-template/page',
      method: 'GET',
      params,
    });
  },
  // 获得优惠劵模版
  getCouponTemplate: (id) => {
    return request({
      url: '/promotion/coupon-template/get',
      method: 'GET',
      params: { id },
    });
  },
  // 首页新人券资格（公开查询）
  getNewcomerCoupon: (id, { isToken = true, noRefresh = false, newcomerZone = false } = {}) => {
    return request({
      url: '/promotion/coupon-template/newcomer',
      method: 'GET',
      params: { id, newcomerZone },
      custom: { showLoading: false, showError: false, isToken, noRefresh },
    });
  },
  getMemberNewcomerEntry: () => request({
    url: '/promotion/coupon-template/newcomer-entry',
    method: 'GET',
    custom: { noRefresh: true, showLoading: false, showError: false },
  }),
  getWeixinVisitorEntry: (code) => request({
    url: '/promotion/coupon-template/newcomer-weixin-visitor',
    method: 'POST',
    data: { code },
    custom: { isToken: false, noRefresh: true, showLoading: false, showError: false },
  }),
  // 授权领取首页新人券
  takeNewcomerCoupon: (templateId) => {
    return request({
      url: '/promotion/coupon/take-newcomer',
      method: 'POST',
      data: { templateId },
      custom: { auth: true, formalAuth: true, showLoading: true, loadingMsg: '领取中' },
    });
  },
  // 解析后台生成的推广码及小程序分享路径
  resolveCouponPromotion: (code) => {
    return request({
      url: '/promotion/coupon-promotion/resolve',
      method: 'GET',
      params: { code },
      custom: { showLoading: false, showError: false },
    });
  },
  // 授权领取推广券，服务端记录推广归因
  takeCouponPromotion: (code) => {
    return request({
      url: '/promotion/coupon-promotion/take',
      method: 'POST',
      params: { code },
      custom: { auth: true, formalAuth: true, showLoading: true, loadingMsg: '领取中' },
    });
  },
  // 我的优惠劵列表
  getCouponPage: (params) => {
    return request({
      url: '/promotion/coupon/page',
      method: 'GET',
      params,
    });
  },
  // 领取优惠券
  takeCoupon: (templateId) => {
    return request({
      url: '/promotion/coupon/take',
      method: 'POST',
      data: { templateId },
      custom: {
        auth: true,
        formalAuth: true,
        showLoading: true,
        loadingMsg: '领取中',
        showSuccess: true,
        successMsg: '领取成功',
      },
    });
  },
  // 获得优惠劵
  getCoupon: (id) => {
    return request({
      url: '/promotion/coupon/get',
      method: 'GET',
      params: { id },
    });
  },
  // 获得未使用的优惠劵数量
  getUnusedCouponCount: () => {
    return request({
      url: '/promotion/coupon/get-unused-count',
      method: 'GET',
      custom: {
        showLoading: false,
        auth: true,
        formalAuth: true,
      },
    });
  },
};

export default CouponApi;
