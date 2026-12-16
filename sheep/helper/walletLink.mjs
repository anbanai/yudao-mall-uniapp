// 旧装修模板仍可能下发已经停用的钱包入口。
export function isDisabledWalletLink(link) {
  if (process.env.UNI_PLATFORM !== 'mp-weixin') return false;
  const path = typeof link === 'string' ? link : link?.url;
  return /^\/?pages\/user\/wallet\/money\/?(?:[?#]|$)/.test(path);
}

export function filterWalletLinks(items) {
  if (process.env.UNI_PLATFORM !== 'mp-weixin' || !Array.isArray(items)) return items;
  const visible = items.filter((item) => !isDisabledWalletLink(item?.url));
  return visible.length === items.length ? items : visible;
}
