// 旧装修模板仍可能下发已经停用的钱包入口。
export function isDisabledWalletLink(link) {
  const path = typeof link === 'string' ? link : link?.url;
  if (/^\/?pages\/commission\/(?:wallet|withdraw)\/?(?:[?#]|$)/.test(path)) return true;
  return (
    process.env.UNI_PLATFORM === 'mp-weixin' && /^\/?pages\/user\/wallet\/money\/?(?:[?#]|$)/.test(path)
  );
}

export function filterWalletLinks(items) {
  if (!Array.isArray(items)) return items;
  const visible = items.filter((item) => !isDisabledWalletLink(item?.url));
  return visible.length === items.length ? items : visible;
}
