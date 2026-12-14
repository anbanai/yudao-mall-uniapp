import sheep from '@/sheep';

export function openOrderLogistics(orderId, subOrderId) {
  sheep.$router.go('/pages/order/express/log', {
    id: orderId,
    ...(subOrderId === null ? { legacy: 1 } : subOrderId ? { subOrderId } : {}),
  });
}
