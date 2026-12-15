const PROMOTION_CODE_PATTERN = /^[a-f0-9]{32}$/i;

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}

function decodeScene(scene) {
  if (typeof scene !== 'string') return '';
  try {
    return decodeURIComponent(scene);
  } catch {
    return scene;
  }
}

export function parseCouponDetailEntry(options = {}) {
  const explicitCode = decodeScene(options.promotionCode || '');
  const sceneCode = decodeScene(options.scene || '');
  const promotionCode = PROMOTION_CODE_PATTERN.test(explicitCode)
    ? explicitCode
    : PROMOTION_CODE_PATTERN.test(sceneCode)
    ? sceneCode
    : '';
  return {
    id: positiveId(options.id),
    couponId: positiveId(options.couponId),
    promotionCode,
  };
}
