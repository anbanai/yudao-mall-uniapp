import request from '@/sheep/request';

const SignInApi = {
  getSignInOverview: ({ silent = false } = {}) =>
    request({
      url: '/member/sign-in/rule/overview',
      method: 'GET',
      custom: { showLoading: !silent, showError: !silent, noRefresh: silent },
    }),
  getSignInRecordSummary: () =>
    request({ url: '/member/sign-in/record/get-summary', method: 'GET' }),
  createSignInRecord: () => request({ url: '/member/sign-in/record/create', method: 'POST' }),
  getSignInConfigList: () => request({ url: '/member/sign-in/config/list', method: 'GET' }),
};

export default SignInApi;
