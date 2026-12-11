export function createExpressTrackLoader({ getOrderExpressTrackList, onStateChange }) {
  let latest = 0;
  const publish = (request, state) => {
    if (request === latest) onStateChange(state);
    return state;
  };

  return async function loadExpressTracks(orderId, subOrderId) {
    const request = ++latest;
    publish(request, { status: 'loading', tracks: [], message: '' });

    let response;
    try {
      response = await getOrderExpressTrackList(orderId, subOrderId);
    } catch (_error) {
      return publish(request, {
        status: 'error',
        tracks: [],
        message: '物流信息加载失败，请稍后重试',
      });
    }

    if (response?.code !== 0 || !Array.isArray(response.data)) {
      return publish(request, {
        status: 'error',
        tracks: [],
        message: '物流信息加载失败，请稍后重试',
      });
    }
    if (response.data.length === 0) {
      return publish(request, { status: 'empty', tracks: [], message: '' });
    }
    return publish(request, { status: 'success', tracks: response.data, message: '' });
  };
}

export async function loadOrderInfo(getOrderDetail, orderId) {
  try {
    const response = await getOrderDetail(orderId);
    if (response?.code === 0 && response.data && typeof response.data === 'object') {
      return response.data;
    }
  } catch (_error) {
    // The tracking state remains independently usable when order details fail.
  }
  return {};
}
