export function getOrderShippingNotice(notice, deliveryType) {
  if (deliveryType !== 1 || typeof notice !== 'string') {
    return '';
  }

  return notice.trim();
}
