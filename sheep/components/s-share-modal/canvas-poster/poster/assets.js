import SocialApi from '@/sheep/api/member/social';

export function formatImageUrlProtocol(url) {
  // #ifdef H5
  // H5平台 https协议下需要转换
  if (window.location.protocol === 'https:' && url.indexOf('http:') === 0) {
    url = url.replace('http:', 'https:');
  }
  // #endif

  // #ifdef MP-WEIXIN
  // 小程序平台 需要强制转换为https协议
  if (url.indexOf('http:') === 0) {
    url = url.replace('http:', 'https:');
  }
  // #endif

  return url;
}

// 获得微信小程序码 （Base64 image）
export async function getWxaQrcode(path, query) {
  const res = await SocialApi.getWxaQrcode(path, query);
  if (!res?.data || res.code !== 0) throw new Error('获取小程序码失败');
  return 'data:image/png;base64,' + res.data;
}
