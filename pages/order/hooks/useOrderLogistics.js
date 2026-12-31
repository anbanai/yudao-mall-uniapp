import sheep from '@/sheep';

export function openOrderLogistics(orderId, subOrderId, reshipmentId) {
  sheep.$router.go('/pages/order/express/log', {
    id: orderId,
    ...(reshipmentId ? { reshipmentId } : {}),
    ...(subOrderId === null ? { legacy: 1 } : subOrderId ? { subOrderId } : {}),
  });
}
