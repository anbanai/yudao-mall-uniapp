function normalizeDisplayText(value) {
  return typeof value === 'string' ? value.trim() : value;
}

export function getGoodsTitle(data = {}) {
  return normalizeDisplayText(data.title || data.name);
}

export function getGoodsSubtitle(data = {}) {
  return normalizeDisplayText(data.subtitle || data.introduction);
}

export function shouldShowGoodsSubtitle(data = {}) {
  const title = getGoodsTitle(data);
  const subtitle = getGoodsSubtitle(data);
  return Boolean(subtitle) && subtitle !== title;
}

export function shouldShowMarketPrice(data = {}, fields = {}, variant = '') {
  const marketPriceEnabled =
    fields.marketPrice?.show ?? fields.original_price?.show ?? true;
  if (!marketPriceEnabled || fields.price?.show === false) return false;

  const marketPrice = Number(data.marketPrice);
  if (!Number.isFinite(marketPrice) || marketPrice <= 0) return false;
  if (variant === 'point' || data.activityType === 4) return true;

  let price = data.price;
  if (data.promotionPrice > 0 && data.promotionType !== 6) {
    price = data.promotionPrice;
  } else if (Array.isArray(price)) {
    price = price[0];
  }
  if (price === null || price === undefined || price === '') return false;
  const displayPrice = Number(price);
  return Number.isFinite(displayPrice) && displayPrice > 0 && marketPrice > displayPrice;
}

export function getPreSaleDeliveryLabel(data = {}) {
  if (data.isPreSale !== true) return '';
  const deliveryDays = Number(data.deliveryDays);
  if (!Number.isInteger(deliveryDays) || deliveryDays < 1) return '预售';
  return `预售 · 付款后${deliveryDays}天内发货`;
}

export function getGoodsImageHeight(width, imageWh) {
  const numericWidth = Number(width);
  const sourceWidth = Number(imageWh?.w);
  const sourceHeight = Number(imageWh?.h);
  if (numericWidth > 0 && sourceWidth > 0 && sourceHeight > 0) {
    return numericWidth * (sourceHeight / sourceWidth);
  }
  return numericWidth;
}
