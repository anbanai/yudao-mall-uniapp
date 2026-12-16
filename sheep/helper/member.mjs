export function getMemberProgress(user = {}, levels = []) {
  const sorted = [...levels].sort((left, right) => left.level - right.level);
  const current = user.level || null;
  const higher = sorted.filter((item) => !current || item.level > current.level);
  // 同一金额能达到多档时，后端授予其中最高等级。
  const next = higher.reduce((target, item) => {
    if (item.consumptionThreshold == null) return target;
    if (!target || item.consumptionThreshold <= target.consumptionThreshold) return item;
    return target;
  }, undefined);
  return {
    levels: sorted, current, next,
    isHighest: !!current && sorted.length > 0 && higher.length === 0,
    discount: sorted.find((item) => item.level === current?.level)?.discountPercent ?? current?.discountPercent,
  };
}

export function discountText(percent) {
  if (percent == null) return '权益信息暂不可用';
  return percent < 100 ? `会员折扣 ${percent / 10} 折` : '暂无会员折扣';
}
