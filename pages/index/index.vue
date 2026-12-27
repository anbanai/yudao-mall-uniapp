<!-- 首页，支持店铺装修 -->
<template>
  <view class="home-page">
    <s-layout
      title="首页"
      navbar="custom"
      tabbar="/pages/index/index"
      :bgStyle="template?.page || {}"
      :navbarStyle="template?.navigationBar || {}"
      onShareAppMessage
      sharePage="home"
    >
      <template v-if="homeTemplateReady">
        <template v-for="(item, index) in homeComponents" :key="index">
          <s-coupon-block
            v-if="item.id === 'CouponCard' || item.id === 'NewcomerCoupon'"
            :data="item.property"
            :styles="item.property.style"
            :newcomer-only="item.id === 'NewcomerCoupon'"
            :refresh-key="homeRefresh.version + couponRefreshKey"
            @eligibility-change="couponRefreshKey++"
            wrap-block
          />
          <s-block
            v-else
            :styles="item.property.style"
            :allow-overflow="
              (item.id === 'ProductGroup' || item.id === 'ProductCategory') && item.property.sticky
            "
          >
            <s-block-item
              :type="item.id"
              :data="item.property"
              :styles="item.property.style"
              :refresh-key="homeRefresh.version + (item.property.groupIds?.length ? couponRefreshKey : 0)"
            />
          </s-block>
        </template>
      </template>
      <view v-else class="home-loading" aria-label="首页加载中">
        <view class="home-loading__search" />
        <view class="home-loading__banner" />
        <view class="home-loading__grid">
          <view v-for="item in 4" :key="item" class="home-loading__tile" />
        </view>
        <view class="home-loading__products">
          <view v-for="item in 4" :key="item" class="home-loading__product">
            <view class="home-loading__image" />
            <view class="home-loading__line home-loading__line--long" />
            <view class="home-loading__line" />
          </view>
        </view>
      </view>

      <su-popup
        :show="signInEntryVisible"
        type="center"
        round="16"
        :showClose="true"
        @close="closeSignInEntry"
      >
        <view class="sign-in-entry-card" @tap.stop>
          <view class="sign-in-entry-title">每日签到有礼</view>
          <view class="sign-in-entry-subtitle">今日签到可领取奖励，连续签到还有额外奖励</view>
          <view class="sign-in-entry-reward">
            <text>每日签到</text>
            <text class="sign-in-entry-reward-value"
              >+{{ signInEntryOverview?.rule?.dailyPoint || 0 }} 积分</text
            >
          </view>
          <view
            v-for="reward in signInEntryOverview?.rule?.rewards || []"
            :key="reward.continuousDay"
            class="sign-in-entry-reward"
          >
            <text>连续签到 {{ reward.continuousDay }} 天</text>
            <text class="sign-in-entry-reward-value">+{{ reward.point || 0 }} 积分</text>
          </view>
          <button class="sign-in-entry-button" @tap="goToSignIn">立即签到</button>
        </view>
      </su-popup>
    </s-layout>
  </view>
</template>

<script setup>
  import { computed, provide, ref } from 'vue';
  import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { homeRefresh } from '@/sheep/store/app';
  import SignInApi from '@/sheep/api/member/signin';
  import $share from '@/sheep/platform/share';
  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const template = computed(() => sheep.$store('app').template?.home);
  // The store starts with a placeholder object. A components array marks a loaded template.
  const homeComponents = computed(() =>
    Array.isArray(template.value?.components) ? template.value.components : [],
  );
  const waitingForFirstTemplate = ref(homeRefresh.pending);
  const homeTemplateReady = computed(() => {
    // #ifdef MP-WEIXIN
    if (!homeRefresh.version || waitingForFirstTemplate.value) return false;
    // #endif
    return Array.isArray(template.value?.components);
  });
  let previewTemplateId;
  const couponRefreshKey = ref(0);
  const productQuoteRefresh = ref(0);
  provide('productQuoteRefresh', productQuoteRefresh);
  let hasShown = false;
  let signInEntryRequesting = false;
  const signInEntryVisible = ref(false);
  const signInEntryOverview = ref(null);

  function formatLocalDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
  }

  function getSignInEntryStorageKey() {
    const userStore = sheep.$store('user');
    const identity = userStore.userInfo?.id || uni.getStorageSync('token');
    return identity ? `member-sign-in-entry:${identity}:${formatLocalDate()}` : '';
  }

  async function checkSignInEntry() {
    const userStore = sheep.$store('user');
    if (!userStore.isLogin || signInEntryRequesting) return;

    const storageKey = getSignInEntryStorageKey();
    if (!storageKey || uni.getStorageSync(storageKey)) return;

    signInEntryRequesting = true;
    try {
      const response = await SignInApi.getSignInOverview({ silent: true });
      if (response?.code !== 0 || !response.data?.rule) return;
      const overview = response.data;
      uni.setStorageSync(storageKey, true);
      if (overview.rule.entryEnabled === 0 && !overview.todaySignIn) {
        signInEntryOverview.value = overview;
        signInEntryVisible.value = true;
      }
    } catch {
      // 签到入口请求失败时不影响首页正常加载。
    } finally {
      signInEntryRequesting = false;
    }
  }

  function closeSignInEntry() {
    signInEntryVisible.value = false;
  }

  function goToSignIn() {
    closeSignInEntry();
    sheep.$router.go('/pages/app/sign');
  }
  // 在此处拦截改变一下首页轮播图 此处先写死后期复活 放到启动函数里
  // (async function() {
  // console.log('原代码首页定制化数据',template)
  // let {
  // 	data
  // } = await index2Api.decorate();
  // console.log('首页导航配置化过高无法兼容',JSON.parse(data[1].value))
  // 改变首页底部数据 但是没有通过数组id获取商品数据接口
  // let {
  // 	data: datas
  // } = await index2Api.spids();
  // template.value.data[9].data.goodsIds = datas.list.map(item => item.id);
  // template.value.data[0].data.list = JSON.parse(data[0].value).map(item => {
  // 	return {
  // 		src: item.picUrl,
  // 		url: item.url,
  // 		title: item.name,
  // 		type: "image"
  // 	}
  // })
  // }())

  onLoad((options) => {
    // #ifdef MP
    // 小程序识别二维码
    if (options.scene) {
      const sceneParams = decodeURIComponent(options.scene).split('=');
      console.log('sceneParams=>', sceneParams);
      options[sceneParams[0]] = sceneParams[1];
    }
    // #endif

    // 预览模板
    if (options.templateId) {
      previewTemplateId = options.templateId;
      sheep.$store('app').init(previewTemplateId);
    }

    // 解析分享信息
    if (options.spm) {
      $share.decryptSpm(options.spm);
    }

    // 进入指定页面(完整页面路径)
    if (options.page) {
      sheep.$router.go(decodeURIComponent(options.page));
    }
  });

  onShow(async () => {
    const refreshHome = homeRefresh.pending;
    homeRefresh.pending = false;
    if (hasShown && !refreshHome) {
      productQuoteRefresh.value += 1;
      couponRefreshKey.value += 1;
    }
    hasShown = true;
    void checkSignInEntry();
    if (refreshHome) {
      await sheep.$store('app').refreshHome(previewTemplateId);
      waitingForFirstTemplate.value = false;
    }

    // #ifdef APP-PLUS
    // ios首次授权网络，需要重新加载一次应用初始化
    // 可能需要考虑上uni.onNetworkStatusChange，uni.offNetworkStatusChange组合拳以及主动主动唤起权限申请
    // 一开始放app.vue，感觉负载太重，搬到这里来了。
    // 如果你的首页不是这个页面，需要把代码搬过去。
    if (sheep.$platform.os === 'ios') {
      if (await sheep.$platform.checkNetwork()) {
        await sheep.$store('app').init();
      }
    }
    // #endif
  });

  // 下拉刷新
  onPullDownRefresh(async () => {
    try {
      await sheep.$store('app').refreshHome(previewTemplateId);
    } finally {
      uni.stopPullDownRefresh();
    }
  });
</script>

<style lang="scss" scoped>
  .home-loading__search {
    height: 72rpx;
    margin: 20rpx;
    border-radius: 36rpx;
    background: #f1f2f4;
  }

  .home-loading__banner {
    height: 300rpx;
    margin: 0 20rpx 20rpx;
    border-radius: 12rpx;
    background: #f1f2f4;
  }

  .home-loading__grid {
    display: flex;
    gap: 16rpx;
    padding: 0 20rpx 20rpx;
  }

  .home-loading__tile {
    flex: 1;
    height: 120rpx;
    border-radius: 12rpx;
    background: #f1f2f4;
  }

  .home-loading__products {
    display: flex;
    flex-wrap: wrap;
    gap: 20rpx;
    padding: 0 20rpx;
  }

  .home-loading__product {
    width: calc(50% - 10rpx);
  }

  .home-loading__image {
    height: 330rpx;
    border-radius: 12rpx;
    background: #f1f2f4;
  }

  .home-loading__line {
    width: 70%;
    height: 24rpx;
    margin-top: 16rpx;
    border-radius: 12rpx;
    background: #f1f2f4;
  }

  .home-loading__line--long {
    width: 90%;
  }

  @keyframes home-loading-pulse {
    0%,
    100% {
      opacity: 0.55;
    }
    50% {
      opacity: 1;
    }
  }

  .home-loading__search,
  .home-loading__banner,
  .home-loading__tile,
  .home-loading__image,
  .home-loading__line {
    animation: home-loading-pulse 1.4s ease-in-out infinite;
  }
  .sign-in-entry-card {
    width: 620rpx;
    padding: 48rpx 36rpx 36rpx;
    background: #fff;
    border-radius: 24rpx;
  }

  .sign-in-entry-title {
    color: #222;
    font-size: 38rpx;
    font-weight: 600;
    text-align: center;
  }

  .sign-in-entry-subtitle {
    margin: 16rpx 0 28rpx;
    color: #999;
    font-size: 24rpx;
    text-align: center;
  }

  .sign-in-entry-reward {
    display: flex;
    justify-content: space-between;
    padding: 18rpx 0;
    color: #555;
    font-size: 26rpx;
    border-bottom: 1rpx solid #f1f2f4;
  }

  .sign-in-entry-reward-value {
    color: #ff6000;
    font-weight: 600;
  }

  .sign-in-entry-button {
    width: 80%;
    margin: 36rpx auto 0;
    color: #fff;
    background: #ff6000;
    border-radius: 44rpx;
  }
</style>
