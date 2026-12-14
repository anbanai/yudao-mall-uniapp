export function couponArtwork(templateId, data, styles, newcomerOnly) {
  if (newcomerOnly) {
    return styles.bgType === 'img' ? styles.bgImg?.trim() || '' : '';
  }
  return data.couponImages?.[templateId]?.trim() || '';
}
