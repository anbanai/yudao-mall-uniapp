<script setup>
  import { onLaunch, onShow, onError } from '@dcloudio/uni-app';
  import { ShoproInit } from './sheep';
  // #ifdef MP-WEIXIN
  import { homeRefresh } from './sheep/store/app';
  import OrderApi from './sheep/api/trade/order';
  import { handleWechatReceiptReturn } from './sheep/helper/wechatOrderReceipt.mjs';
  let firstShow = true;
  // #endif

  onLaunch(() => {
    void ShoproInit();
    // 隐藏原生导航栏 使用自定义底部导航
    uni.hideTabBar({
      fail: () => {},
    });

    // 加载Shopro底层依赖

  });

  onShow((options) => {
    // #ifdef MP-WEIXIN
    // 冷启动直达首页时，ShoproInit 已经在请求模板。
    if (!firstShow || (options?.path && options.path !== 'pages/index/index')) {
      homeRefresh.pending = true;
    }
    firstShow = false;
    void handleWechatReceiptReturn(options, OrderApi.receiveOrder).catch(() => {
      // 请求失败提示由请求层处理，用户可重新确认或刷新订单。
    });
    // #endif

    // #ifdef APP-PLUS
    // 获取urlSchemes参数
    const args = plus.runtime.arguments;
    if (args) {
    }

    // 获取剪贴板
    uni.getClipboardData({
      success: (res) => {},
    });
    // #endif
  });
</script>

<style lang="scss">
  @import '@/sheep/scss/index.scss';
</style>
