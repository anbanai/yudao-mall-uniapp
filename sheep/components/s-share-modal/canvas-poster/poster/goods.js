import { formatImageUrlProtocol, getWxaQrcode } from './assets';

const goods = async (poster) => {
  const width = poster.width;
  const { point, price, priceSuffix } = poster.shareInfo.poster;
  const amount =
    point == null ? '¥' + price : `${point} 积分` + (Number(price) > 0 ? ` + ¥${price}` : '');
  const priceFontSize = Math.min(
    56,
    470 /
      Math.max(
        1,
        Array.from(amount).reduce((units, ch) => units + (ch.charCodeAt(0) > 255 ? 1 : 0.55), 0),
      ),
  );
  // #ifdef MP-WEIXIN
  const wxa_qrcode = await getWxaQrcode(
    poster.shareInfo.path,
    poster.shareInfo.poster.query ?? poster.shareInfo.query,
  );
  // #endif
  return [
    {
      type: 'view',
      css: {
        position: 'fixed',
        left: 0,
        top: 0,
        width,
        height: width * (1016 / 772),
        backgroundColor: '#ffffff',
      },
    },
    {
      type: 'image',
      src: formatImageUrlProtocol(poster.shareInfo.poster.image),
      css: {
        position: 'fixed',
        left: 0,
        top: 0,
        width,
        height: width,
        objectFit: 'cover',
      },
    },
    {
      type: 'text',
      text: poster.shareInfo.poster.title,
      css: {
        position: 'fixed',
        left: width * (38 / 772),
        top: width * (816 / 772),
        color: '#222',
        fontSize: width * (33 / 772),
        lineHeight: width * 0.053,
        lineClamp: 1,
        maxWidth: width * (535 / 772),
      },
    },
    {
      type: 'view',
      css: {
        position: 'fixed',
        left: width * (38 / 772),
        top: width * (925 / 772),
        width: width * (530 / 772),
      },
      views: [
        {
          type: 'text',
          text: amount,
          css: {
            fontSize: width * (priceFontSize / 772),
            lineHeight: '1em',
            fontFamily: 'serif',
            fontWeight: 'bold',
            color: '#cc0000',
          },
        },
        {
          type: 'text',
          text: priceSuffix || '',
          css: {
            verticalAlign: 'bottom',
            fontSize: width * (32 / 772),
            lineHeight: '1em',
            fontFamily: 'serif',
            fontWeight: 'bold',
            color: '#cc0000',
          },
        },
      ],
    },
    // #ifndef MP-WEIXIN
    {
      type: 'qrcode',
      text: poster.shareInfo.link,
      css: {
        position: 'fixed',
        left: width * (581 / 772),
        top: width * (800 / 772),
        width: width * (146 / 772),
        height: width * (146 / 772),
      },
    },
    // #endif
    // #ifdef MP-WEIXIN
    {
      type: 'image',
      src: wxa_qrcode,
      css: {
        position: 'fixed',
        left: width * (581 / 772),
        top: width * (800 / 772),
        width: width * (146 / 772),
        height: width * (146 / 772),
      },
    },
    // #endif
    {
      type: 'text',
      text: '扫码立即购买',
      css: {
        position: 'fixed',
        left: width * 0.735,
        top: width * (963 / 772),
        color: '#333',
        width: width * 0.224,
        textAlign: 'center',
        fontFamily: 'serif',
        fontSize: width * 0.032,
      },
    },
  ];
};

export default goods;
