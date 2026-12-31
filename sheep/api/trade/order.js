import request from '@/sheep/request';
import { isEmpty } from '@/sheep/helper/utils';

const OrderApi = {
  getDeliveryAvailability: (spuId, areaId) => request({
    url: '/trade/order/delivery-available',
    method: 'GET',
    params: { spuId, areaId },
    custom: { showError: false, showLoading: false },
  }),
  // 计算订单信息
  settlementOrder: (data, inlineErrorCode, silent = false) => {
    const data2 = {
      ...data,
    };
    const couponIds = [...new Set([...(data.couponIds || []), data.couponId].filter((id) => Number(id) > 0))];
    // 移除多余字段
    if (!(data.couponId > 0)) {
      delete data2.couponId;
    }
    if (!(data.addressId > 0)) {
      delete data2.addressId;
    }
    if (!(data.pickUpStoreId > 0)) {
      delete data2.pickUpStoreId;
    }
    if (isEmpty(data.receiverName)) {
      delete data2.receiverName;
    }
    if (isEmpty(data.receiverMobile)) {
      delete data2.receiverMobile;
    }
    if (!(data.combinationActivityId > 0)) {
      delete data2.combinationActivityId;
    }
    if (!(data.combinationHeadId > 0)) {
      delete data2.combinationHeadId;
    }
    if (!(data.seckillActivityId > 0)) {
      delete data2.seckillActivityId;
    }
    if (!(data.pointActivityId > 0)) {
      delete data2.pointActivityId;
    }
    if (!(data.deliveryType > 0)) {
      delete data2.deliveryType;
    }
    // 解决 SpringMVC 接受 List<Item> 参数的问题
    delete data2.items;
    delete data2.couponIds;
    for (let i = 0; i < data.items.length; i++) {
      data2[encodeURIComponent('items[' + i + '' + '].skuId')] = data.items[i].skuId + '';
      data2[encodeURIComponent('items[' + i + '' + '].count')] = data.items[i].count + '';
      if (data.items[i].cartId) {
        data2[encodeURIComponent('items[' + i + '' + '].cartId')] = data.items[i].cartId + '';
      }
    }
    const queryString = Object.keys(data2)
      .map((key) => `${key}=${encodeURIComponent(data2[key])}`)
      .concat(couponIds.map((id) => `couponIds=${encodeURIComponent(id)}`))
      .join('&');
    return request({
      url: `/trade/order/settlement?${queryString}`,
      method: 'GET',
      custom: {
        showError: !silent,
        showLoading: !silent,
        formalAuth: true,
        inlineErrorCode,
      },
    });
  },
  // 获得商品结算信息
  getSettlementProduct: (spuIds) => {
    return request({
      url: '/trade/order/settlement-product',
      method: 'GET',
      params: { spuIds },
      custom: {
        showLoading: false,
        showError: false,
        noRefresh: true,
      },
    });
  },
  // 创建订单
  createOrder: (data, inlineErrorCode) => {
    return request({
      url: `/trade/order/create`,
      method: 'POST',
      data,
      custom: {
        formalAuth: true,
        inlineErrorCode,
      },
    });
  },
  updateBuyerRemark: (data) => request({
    url: '/trade/order/update-buyer-remark',
    method: 'PUT',
    data,
    custom: { formalAuth: true },
  }),
  // 获得订单详细：sync 是可选参数
  getOrderDetail: (id, sync, { showError = true } = {}) => {
    return request({
      url: `/trade/order/get-detail`,
      method: 'GET',
      params: {
        id,
        sync,
      },
      custom: {
        showLoading: false,
        showError,
      },
    });
  },
  // 订单列表
  getOrderPage: (params) => {
    return request({
      url: '/trade/order/page',
      method: 'GET',
      params,
      custom: {
        showLoading: false,
      },
    });
  },
  // 确认收货
  receiveOrder: (id) => {
    return request({
      url: `/trade/order/receive`,
      method: 'PUT',
      params: {
        id,
      },
    });
  },
  // 取消订单
  cancelOrder: (id) => {
    return request({
      url: `/trade/order/cancel`,
      method: 'DELETE',
      params: {
        id,
      },
    });
  },
  // 删除订单
  deleteOrder: (id) => {
    return request({
      url: `/trade/order/delete`,
      method: 'DELETE',
      params: {
        id,
      },
    });
  },
  // 获得交易订单的物流轨迹
  getOrderExpressTrackList: (id, subOrderId, reshipmentId) => {
    return request({
      url: `/trade/order/get-express-track-list`,
      method: 'GET',
      params: {
        id,
        ...(subOrderId ? { subOrderId } : {}),
        ...(reshipmentId ? { reshipmentId } : {}),
      },
      custom: {
        showError: false,
      },
    });
  },
  // 生成微信物流查询组件运单令牌
  ensureWechatWaybillToken: (id) => {
    return request({
      url: '/trade/order/ensure-wechat-waybill-token',
      method: 'POST',
      params: { id },
      custom: {
        showLoading: false,
        showError: false,
      },
    });
  },
  // 获得交易订单数量
  getOrderCount: () => {
    return request({
      url: '/trade/order/get-count',
      method: 'GET',
      custom: {
        showLoading: false,
        auth: true,
        formalAuth: true,
      },
    });
  },
  // 创建单个评论
  createOrderItemComment: (data) => {
    return request({
      url: `/trade/order/item/create-comment`,
      method: 'POST',
      data,
    });
  },
};

export default OrderApi;
