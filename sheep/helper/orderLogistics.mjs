export function parcelReshipments(order, subOrderId) {
  return (order.reshipments || []).filter((row) =>
    subOrderId == null ? row.subOrderId == null : String(row.subOrderId) === String(subOrderId),
  );
}

export function createExpressTrackLoader({ getOrderExpressTrackList, onStateChange }) {
  let latest = 0;
  const publish = (request, state) => {
    if (request === latest) onStateChange(state);
    return state;
  };

  return async function loadExpressTracks(orderId, subOrderId, reshipmentId) {
    const request = ++latest;
    publish(request, { status: 'loading', tracks: [], message: '' });

    let response;
    try {
      response = await getOrderExpressTrackList(orderId, subOrderId, reshipmentId);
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
    // 顺丰直查可能按时间正序返回，页面首条和状态都应使用最新节点。
    const tracks = [...response.data].sort((a, b) =>
      new Date(b.time).getTime() - new Date(a.time).getTime());
    return publish(request, { status: 'success', tracks, message: '' });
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

export function shipmentStatus(shipment, tracks) {
  // 仅识别承运商最新节点的明确状态，避免把“请及时签收”等提示当作签收。
  const latest = tracks[0]?.content?.trim() || '';
  const status = latest.match(/^(?:【(已签收|已揽收|已发货)】|(已签收|已揽收|已发货)(?:$|[，。\s]))/);
  if (status) return status[1] || status[2];
  return shipment.logisticsNo || shipment.deliveryTime ? '已发货' : '暂无发货信息';
}
