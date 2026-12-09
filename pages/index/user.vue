<!-- 个人中心：支持装修 -->
<template>
  <s-layout
    title="个人中心"
    tabbar="/pages/index/user"
    navbar="custom"
    :bgStyle="template.page"
    :navbarStyle="memberNavbarStyle"
    :showLeftButton="true"
    onShareAppMessage
    sharePage="user"
  >
    <view class="member-hero" :style="memberHeroStyle">
      <view class="profile-row">
        <view class="profile-main" @tap="openProfile">
          <image class="avatar" :src="avatarUrl" mode="scaleToFill" @error="onAvatarError" />
          <text class="nickname">{{ nickname }}</text>
        </view>
      </view>
      <button class="checkin-hit-area ss-reset-button" aria-label="签到" @tap="openCheckin" />
    </view>
    <view
      class="member-promo"
      role="button"
      :aria-label="isFormalLogin ? '进入会员权益中心' : '注册会员 尊享权益，限时专属新人礼 | 新人专属积分 | 15项会员权益，去注册'"
      @tap="openMembership"
    >
      <view class="member-promo-copy">
        <text class="member-promo-title">注册会员 尊享权益</text>
        <text class="member-promo-description">限时专属新人礼 | 新人专属积分 | 15项会员权益</text>
      </view>
      <image v-if="memberConfig.registerBanner" class="member-promo-background" :src="memberConfig.registerBanner" mode="aspectFill" />
      <view class="member-promo-action">
        <text>{{ isFormalLogin ? '查看权益' : '去注册' }}</text>
        <text class="member-promo-arrow">›</text>
      </view>
    </view>
    <view v-if="shortcutSections.member.length" class="shortcut-panel member-shortcuts">
      <view class="shortcut-grid shortcut-grid--four">
        <view v-for="item in shortcutSections.member" :key="item.key" class="shortcut-item" @tap="openConfiguredShortcut(item)">
          <image v-if="item.icon" class="shortcut-icon" :src="item.icon" mode="aspectFit" />
          <view v-else class="shortcut-icon-placeholder" />
          <text>{{ item.title }}</text>
        </view>
      </view>
    </view>
    <view class="orders-panel">
      <view class="orders-heading" @tap="openOrders(0)">
        <text>我的订单</text>
        <text class="all-orders">全部 ›</text>
      </view>
      <view class="shortcut-grid">
        <view
          v-for="item in orderShortcuts"
          :key="item.title"
          class="shortcut-item"
          @tap="openOrderShortcut(item)"
        >
          <uni-badge
            :text="isFormalLogin ? userStore.numData.orderCount[item.count] : 0"
            absolute="rightTop"
            size="small"
          >
            <image v-if="item.icon" class="shortcut-icon" :src="item.icon" mode="aspectFit" />
            <view v-else class="shortcut-icon-placeholder" />
          </uni-badge>
          <text>{{ item.title }}</text>
        </view>
      </view>
    </view>
    <view v-if="shortcutSections.app.length" class="shortcut-panel app-shortcuts">
      <view class="section-heading">我的应用</view>
      <view class="shortcut-grid">
        <view v-for="item in shortcutSections.app" :key="item.key" class="shortcut-item" @tap="openConfiguredShortcut(item)">
          <image v-if="item.icon" class="shortcut-icon" :src="item.icon" mode="aspectFit" />
          <view v-else class="shortcut-icon-placeholder" />
          <text>{{ item.title }}</text>
        </view>
      </view>
    </view>
    <s-block
      v-for="(item, index) in remainingComponents"
      :key="index"
      :styles="item.property.style"
      :allow-overflow="
        (item.id === 'ProductGroup' || item.id === 'ProductCategory') && item.property.sticky
      "
    >
      <s-block-item
        :type="item.id"
        :data="item.property"
        :styles="item.property.style"
        :refresh-key="productGroupRefreshKey"
      />
    </s-block>
    <s-empty
      v-if="userDataError"
      icon="/static/internet-empty.png"
      :text="userDataError"
      showAction
      actionText="重新加载"
      @clickAction="refreshUserData"
    />
  </s-layout>
</template>

<script setup>
  import { computed, ref } from 'vue';
  import { onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { showAuthModal } from '@/sheep/hooks/useModal';
  import { useUserAvatar } from '@/sheep/hooks/useUserAvatar';

  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const template = computed(() => sheep.$store('app').template.user);
  const memberTitleCells = [
    { type: 'text', text: '个人中心', textColor: '#111111', width: 6, left: 1, borderRadius: 0 },
  ];
  const memberNavbarStyle = {
    styleType: 'normal',
    showType: 'always',
    alwaysShow: true,
    bgType: 'color',
    bgColor: '#ffffff',
    mpCells: memberTitleCells,
    otherCells: memberTitleCells,
  };
  const userStore = sheep.$store('user');
  const memberConfig = computed(() => template.value?.page?.memberCenter || {});
  const memberHeroStyle = computed(() => memberConfig.value.profileBackground
    ? { backgroundImage: `url(${memberConfig.value.profileBackground})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : {});
  const defaultShortcuts = [
    { key: 'member-shop', title: '会员商城', section: 'member', icon: '', path: '/pages/goods/list', visible: true },
    { key: 'points', title: '我的积分', section: 'member', icon: '', path: '/pages/user/wallet/score', visible: true },
    { key: 'benefits', title: '我的权益', section: 'member', icon: '', path: '/pages/user/benefits/index', visible: true },
    { key: 'coupon', title: '优惠券', section: 'member', icon: '', path: '/pages/coupon/list', visible: true },
    { key: 'checkin', title: '签到领积分', section: 'member', icon: '', path: '/pages/app/sign', visible: true },
    { key: 'waiting-payment', title: '待付款', section: 'order', count: 'unpaidCount', orderType: 1, visible: true },
    { key: 'waiting-shipment', title: '待发货', section: 'order', count: 'undeliveredCount', orderType: 2, visible: true },
    { key: 'waiting-receipt', title: '待收货', section: 'order', count: 'deliveredCount', orderType: 3, visible: true },
    { key: 'review', title: '待/已评价', section: 'order', count: 'uncommentedCount', orderType: 4, visible: true },
    { key: 'refund', title: '退款/售后', section: 'order', count: 'afterSaleCount', path: '/pages/order/aftersale/list', visible: true },
    { key: 'group-buy', title: '我的团购', section: 'app', path: '/pages/activity/groupon/order', visible: true },
    { key: 'footprints', title: '我的足迹', section: 'app', path: '/pages/user/goods-log', visible: true },
    { key: 'customer-service', title: '联系客服', section: 'app', path: '/pages/public/faq', visible: true },
    { key: 'address', title: '收货地址', section: 'app', path: '/pages/user/address/list', visible: true },
    { key: 'profile', title: '个人信息', section: 'app', path: '/pages/user/info', visible: true },
  ];
  const configuredShortcuts = computed(() => {
    const configured = memberConfig.value.shortcuts;
    const source = Array.isArray(configured) ? configured : defaultShortcuts;
    return source.filter((item) => item.visible !== false);
  });
  const shortcutSections = computed(() => ({
    member: configuredShortcuts.value.filter((item) => item.section === 'member'),
    order: configuredShortcuts.value.filter((item) => item.section === 'order'),
    app: configuredShortcuts.value.filter((item) => item.section === 'app'),
  }));
  const productGroupRefreshKey = ref(0);
  const userDataError = ref('');
  const isFormalLogin = computed(() => userStore.isFormalLogin);
  const userInfo = computed(() => userStore.userInfo);
  const nickname = computed(() => userInfo.value?.nickname || '游客1782886...');
  const { avatarUrl, onAvatarError, retryAvatar } = useUserAvatar(() => userInfo.value?.avatar);
  const remainingComponents = computed(() =>
    (template.value?.components || []).filter(
      (item) => !['UserCard', 'UserWallet', 'UserOrder', 'Divider'].includes(item.id),
    ),
  );
  const orderShortcuts = computed(() => shortcutSections.value.order);
  let hasShown = false;

  function getUserDataErrorMessage(error) {
    return (
      error?.data?.msg ||
      error?.response?.data?.msg ||
      error?.response?.msg ||
      error?.message ||
      '用户信息加载失败，请重试'
    );
  }

  function openProfile() {
    sheep.$router.go('/pages/user/info');
  }

  function openCheckin() {
    sheep.$router.go('/pages/app/sign');
  }

  function openMembership() {
    if (userStore.isFormalLogin) sheep.$router.go('/pages/user/benefits/index');
    else showAuthModal();
  }

  function openOrders(value) {
    sheep.$router.go('/pages/order/list', { type: value });
  }

  function openOrderShortcut(item) {
    if (item.path) sheep.$router.go(item.path);
    else openOrders(item.orderType);
  }

  function openConfiguredShortcut(item) {
    if (item.key === 'benefits' && !userStore.isFormalLogin) {
      showAuthModal();
      return;
    }
    if (item.key === 'member-shop') {
      sheep.$router.go('/pages/goods/list', { memberShop: true });
      return;
    }
    if (item.path) {
      sheep.$router.go(item.path);
      return;
    }
    if (item.orderType) {
      openOrders(item.orderType);
    }
  }

  function openShortcut(item) {
    openConfiguredShortcut(item);
  }

  async function refreshUserData() {
    try {
      userDataError.value = '';
      await userStore.updateUserData({ force: true });
      retryAvatar();
    } catch (error) {
      userDataError.value = getUserDataErrorMessage(error);
      console.error('[用户中心] 用户信息加载失败', error);
    }
  }

  onShow(() => {
    if (hasShown) {
      productGroupRefreshKey.value += 1;
    } else {
      hasShown = true;
    }
    void refreshUserData();
  });

  onPullDownRefresh(() => {
    void refreshUserData().finally(() => {
      uni.stopPullDownRefresh();
    });
  });

  onPageScroll(() => {});
</script>

<style lang="scss" scoped>
  .member-hero {
    position: relative;
    height: 181rpx;
    overflow: hidden;
  }
  .member-promo-background {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .member-hero { background: #f4eadc; }
  .profile-row {
    z-index: 1;
    position: absolute;
    top: 48rpx;
    left: 22rpx;
    right: 170rpx;
    height: 108rpx;
    display: flex;
    align-items: center;
  }
  .profile-main {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 22rpx;
  }
  .avatar {
    width: 108rpx;
    height: 108rpx;
    flex: none;
    border-radius: 50%;
  }
  .nickname {
    max-width: 400rpx;
    overflow: hidden;
    color: #171513;
    font-size: 40rpx;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .checkin-hit-area {
    position: absolute;
    z-index: 1;
    top: 58rpx;
    right: 0;
    width: 178rpx;
    height: 90rpx;
    background: transparent;
  }
  .member-promo {
    position: relative;
    height: 152rpx;
    margin: 0 45rpx;
    border-radius: 24rpx;
    overflow: hidden;
    background: linear-gradient(110deg, #ffe4bd, #f5b66e);
  }
  .member-promo-copy { position: absolute; z-index: 1; top: 22rpx; left: 30rpx; display: flex; flex-direction: column; gap: 10rpx; color: #765035; }
  .member-promo-title { font-size: 34rpx; font-weight: 700; }
  .member-promo-description { font-size: 22rpx; }
  .member-promo-action {
    position: absolute;
    z-index: 1;
    top: 43%;
    right: 24rpx;
    display: flex;
    align-items: center;
    gap: 10rpx;
    transform: translateY(-50%);
    color: #765035;
    font-size: 24rpx;
  }
  .member-promo-arrow {
    display: flex;
    width: 25rpx;
    height: 25rpx;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #765035;
    color: #fff;
    font-size: 28rpx;
    line-height: 1;
  }
  .orders-panel {
    position: relative;
    z-index: 1;
    margin: 0 20rpx;
    padding: 20rpx 28rpx 24rpx;
    border-radius: 28rpx;
    background: #fff;
    box-shadow: 0 5rpx 12rpx rgba(63, 48, 29, 0.09);
  }
  .shortcut-panel { position: relative; z-index: 1; margin: 18rpx 20rpx; padding: 24rpx 28rpx; border-radius: 28rpx; background: #fff; box-shadow: 0 5rpx 12rpx rgba(63, 48, 29, 0.09); }
  .member-shortcuts { margin-top: 18rpx; }
  .app-shortcuts { margin-bottom: 28rpx; }
  .section-heading { padding-bottom: 16rpx; color: #111; font-size: 28rpx; }
  .orders-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16rpx;
    font-size: 28rpx;
    color: #111;
  }
  .all-orders {
    color: #999;
    font-size: 23rpx;
  }
  .shortcut-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    row-gap: 24rpx;
  }
  .shortcut-grid--four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .shortcut-item {
    min-width: 0;
    height: 112rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    color: #111;
    font-size: 24rpx;
    white-space: nowrap;
  }
  .shortcut-icon {
    width: 74rpx;
    height: 74rpx;
  }
  .shortcut-icon-placeholder {
    width: 74rpx;
    height: 74rpx;
    flex: none;
    margin-bottom: 0;
    border-radius: 12rpx;
    background: #fff1df;
  }
  :deep(.nav-icon .icon-box) {
    width: 70rpx !important;
    height: 70rpx !important;
    border-radius: 50% !important;
  }
  :deep(.nav-icon .icon-button-left) {
    width: 70rpx !important;
    height: 70rpx !important;
  }
  :deep(.nav-icon .line),
  :deep(.nav-icon .icon-button-right) {
    display: none !important;
  }
</style>
