<template>
  <s-layout title="会员中心" :bgStyle="{ color: '#FBF6E9' }">
    <view class="page">
      <view class="member-shell" :key="memberSession">
        <view class="member-card" :style="memberCardStyle">
          <view class="member-card-header">
            <view class="member-profile">
              <image v-if="displayAvatar" class="avatar" :src="assetUrl(displayAvatar)" mode="aspectFill" />
              <view v-else class="avatar avatar-placeholder">{{ displayName.slice(0, 1) }}</view>
              <view class="profile-copy">
                <text class="member-name">{{ displayName }}</text>
                <text class="member-validity">{{ levelExpireText }}</text>
              </view>
            </view>
            <view class="member-rank">
              <image v-if="state.overview?.levelIcon" class="level-badge" :src="assetUrl(state.overview.levelIcon)" mode="aspectFit" />
              <text class="member-level">{{ state.overview?.levelName || '普通会员' }}</text>
            </view>
          </view>
          <view class="member-benefit-summary">
            <text>您已拥有</text>
            <text class="member-benefit-count">{{ activeBenefitCount }}</text>
            <text>项权益</text>
          </view>
          <view class="member-stats">
            <text class="stat-label">会员积分</text>
            <text class="stat-value">{{ state.overview?.point ?? 0 }}</text>
          </view>
          <view class="level-expire">
            <uni-icons type="info" size="14" color="#ffffff" />
            <text>{{ upgradeText }}</text>
          </view>
        </view>
        <!-- #ifdef MP-WEIXIN -->
        <view class="asset-recovery">
          <view v-if="user.isFormalLogin && recoveryState.message" class="recovery-message" aria-live="polite">
            <text class="result-title">{{ recoveryState.resultTitle }}</text>
            <view v-for="row in recoveryState.rows" :key="row.label" class="receipt-row">
              <text>{{ row.label }}</text><text class="receipt-value">{{ row.value }}</text>
            </view>
            <text v-if="!recoveryState.rows.length">{{ recoveryState.message }}</text>
          </view>
          <button v-if="!user.isFormalLogin || recoveryState.action === 'login'" @tap="loginForRecovery">
            微信手机号登录
          </button>
          <button v-else-if="recoveryState.needsRefresh" :disabled="recoveryState.busy" @tap="refreshOnly">
            会员卡暂未更新，点击刷新
          </button>
          <button
            v-else-if="recoveryState.action !== 'done' && !state.overview?.youzanAssetsRecovered
              && recoveryState.action !== 'review' && (state.overview || !state.loading)"
            class="recovery-button"
            open-type="getPhoneNumber"
            :disabled="recoveryState.busy"
            :loading="recoveryState.busy"
            @getphonenumber="recover"
          >
            {{ recoveryButtonText }}
          </button>
          <button v-if="user.isFormalLogin && recoveryState.action && recoveryState.action !== 'done'"
            class="contact-button" @tap="showKefuModal({}, sheep.$router)">联系客服</button>
          <text v-if="!recoveryState.message && !state.overview?.youzanAssetsRecovered" class="recovery-note">按本人微信授权手机号匹配，旧积分累加，等级取高</text>
        </view>
        <!-- #endif -->
      </view>

      <view v-if="state.loading" class="state">正在加载权益...</view>
      <view v-else-if="state.error" class="state">
        <text>权益暂时无法加载</text>
        <button class="retry" @tap="load">重新加载</button>
      </view>
      <view v-else-if="state.overview">
        <view class="benefit-panel">
        <view class="section-head"><text class="section-title">会员尊享以下权益</text></view>
        <view v-if="!visibleBenefits.length" class="empty">暂无权益</view>
        <view v-else class="benefits-grid">
          <view v-for="item in visibleBenefits" :key="item.code" class="benefit-item" :class="{ inactive: !item.active, clickable: canOpenBenefitPopup(item) }" @tap="openBenefitPopup(item)">
            <view class="benefit-icon-frame" :class="{ 'has-icon': item.icon }">
              <image v-if="item.icon" class="benefit-icon-image" :src="assetUrl(item.icon)" mode="aspectFit" />
              <text v-else class="benefit-icon-fallback">{{ iconText(item) }}</text>
            </view>
            <text class="benefit-name">{{ item.name }}</text>
          </view>
        </view>
        </view>
      </view>
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <su-popup :show="recoveryState.resultOpen" type="center" round="16" @close="recoveryState.resultOpen = false">
      <view class="result-dialog" role="alert">
        <text class="result-title" :class="{ 'result-success': recoveryState.action === 'done' }">{{ recoveryState.resultTitle }}</text>
        <view v-for="row in recoveryState.rows" :key="row.label" class="receipt-row">
          <text>{{ row.label }}</text><text class="receipt-value">{{ row.value }}</text>
        </view>
        <text v-if="!recoveryState.rows.length" class="result-detail">{{ recoveryState.message }}</text>
        <button class="result-confirm" @tap="recoveryState.resultOpen = false">我知道了</button>
      </view>
    </su-popup>
    <!-- #endif -->
    <su-popup :show="!!popupBenefit" type="center" round="16" :showClose="true" @close="popupBenefit = null">
      <image
        v-if="popupBenefit?.popupImageUrl"
        class="benefit-popup-image"
        :src="assetUrl(popupBenefit.popupImageUrl)"
        mode="widthFix"
      />
    </su-popup>
  </s-layout>
</template>

<script setup>
  import { computed, reactive, ref, watch } from 'vue';
  import { onShow } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import BenefitApi from '@/sheep/api/member/benefit';
  import { sessionEpoch } from '@/sheep/helper/sessionEpoch.mjs';
  // #ifdef MP-WEIXIN
  import UserApi from '@/sheep/api/member/user';
  import { createRecovery } from '@/sheep/helper/member.mjs';
  import { showAuthModal, showKefuModal } from '@/sheep/hooks/useModal';
  // #endif

  const user = sheep.$store('user');
  const memberSession = computed(sessionEpoch);
  const state = reactive({ loading: true, error: false, overview: null });
  const popupBenefit = ref(null);
  let overviewRequestId = 0;
  const visibleBenefits = computed(() => state.overview?.benefits || []);
  const activeBenefitCount = computed(() => visibleBenefits.value.filter((item) => item.active).length);
  const displayName = computed(() => state.overview?.nickname || user.userInfo?.nickname || '会员');
  const displayAvatar = computed(() => state.overview?.avatar || user.userInfo?.avatar || '');
  const memberCardStyle = computed(() => {
    const image = state.overview?.levelBackgroundUrl;
    return image ? { backgroundImage: `url(${assetUrl(image)})` } : {};
  });
  const levelExpireText = computed(() => {
    const value = state.overview?.levelExpireTime;
    if (!value) return '会员等级有效期一年';
    if (Array.isArray(value)) {
      const [year, month, day] = value;
      return `有效期至${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      const timestamp = value < 1e12 ? value * 1000 : value;
      const date = new Date(timestamp);
      return `有效期至${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
    return `有效期至${String(value).slice(0, 10)}`;
  });
  const nextLevel = computed(() => {
    const current = Number(state.overview?.level || 0);
    return state.overview?.levels?.find((level) => Number(level.level) > current) || null;
  });
  const upgradeText = computed(() => {
    if (!nextLevel.value) return '您已达到最高等级';
    const threshold = Number(nextLevel.value.consumptionThreshold);
    if (!Number.isFinite(threshold) || threshold <= 0) {
      return `继续积累消费，即可升级为${nextLevel.value.name}`;
    }
    const amount = Number((threshold / 100).toFixed(2));
    return `12个月内累计消费满 ¥${amount}，即可升级为${nextLevel.value.name}`;
  });

  // #ifdef MP-WEIXIN
  const recoveryState = reactive({ busy: false, needsRefresh: false, action: '', message: '', resultOpen: false, resultTitle: '', rows: [] });
  const recoveryButtonText = computed(() => {
    if (recoveryState.busy) return '正在核对旧资产…';
    if (recoveryState.action === 'noMatch') return '重新选择原会员手机号';
    if (recoveryState.action === 'retry') return '重新授权并核对结果';
    return '请授权微信手机号，恢复旧资产';
  });
  const loginForRecovery = () => showAuthModal('wechatLogin');
  const { recover, refreshOnly } = createRecovery(recoveryState, {
    formal: () => user.isFormalLogin,
    login: loginForRecovery,
    epoch: sessionEpoch,
    submit: UserApi.recoverYouzanAssets,
    refresh: async () => {
      await Promise.all([user.getInfo(), loadOverview()]);
    },
  });
  // #endif

  watch([sessionEpoch, () => user.isFormalLogin], ([, formal]) => {
    overviewRequestId++;
    state.overview = null;
    state.loading = false;
    state.error = false;
    // #ifdef MP-WEIXIN
    recoveryState.resultOpen = false;
    recoveryState.rows = [];
    recoveryState.resultTitle = '';
    recoveryState.action = '';
    recoveryState.message = '';
    recoveryState.needsRefresh = false;
    // #endif
    if (formal) void load();
  });

  function iconText(item) {
    if (item.code === 'POINT_MULTIPLIER') return '分';
    if (item.code?.includes('BIRTHDAY')) return '生';
    if (item.code?.includes('QUARTER')) return '季';
    return '礼';
  }
  function assetUrl(path) { return sheep.$url.cdn(path); }
  function canOpenBenefitPopup(item) { return item?.popupEnabled === true && !!item.popupImageUrl; }
  function openBenefitPopup(item) {
    if (canOpenBenefitPopup(item)) popupBenefit.value = item;
  }
  async function loadOverview({ showLoading = false } = {}) {
    const owner = sessionEpoch();
    const requestId = ++overviewRequestId;
    const isCurrent = () => sessionEpoch() === owner && requestId === overviewRequestId;
    // #ifdef MP-WEIXIN
    // A read started during recovery can return an overview from before the receipt.
    const preserveRecoveryReceipt = recoveryState.busy;
    // #endif
    if (showLoading) {
      state.loading = true;
      state.error = false;
    }
    try {
      const result = await BenefitApi.getOverview();
      if (!isCurrent()) return;
      if (result?.code !== 0) throw new Error('权益加载失败');
      state.overview = result.data || { benefits: [], levels: [] };
      // #ifdef MP-WEIXIN
      if (!preserveRecoveryReceipt && state.overview.youzanAssetsRecovered === false && recoveryState.action === 'done') {
        Object.assign(recoveryState, { action: '', message: '', resultOpen: false, resultTitle: '', rows: [] });
      }
      // #endif
      state.error = false;
    } catch (error) {
      if (!isCurrent()) return;
      if (state.loading) state.error = true;
      throw error;
    } finally {
      if (isCurrent()) state.loading = false;
    }
  }

  async function load() {
    const requests = [loadOverview({ showLoading: true })];
    if (user.isFormalLogin) {
      requests.push(user.getInfo());
    }
    await Promise.allSettled(requests);
  }
  onShow(load);
</script>

<style lang="scss" scoped>
  .page { padding: 34rpx 25rpx 60rpx; color: #65482f; background-color: #fbf6e9; background-image: linear-gradient(115deg, rgba(237, 229, 187, .28) 0%, transparent 36%, rgba(255, 220, 199, .2) 64%, transparent 100%), linear-gradient(35deg, rgba(255, 255, 255, .34) 0%, transparent 46%, rgba(247, 227, 185, .24) 100%), linear-gradient(180deg, #f8f7e7 0%, #fff2df 52%, #faf6e9 100%); background-position: top center; }
  .member-shell { display: block; padding: 18rpx; border: 2rpx solid rgba(255, 255, 255, .9); border-radius: 16rpx; background: rgba(255, 255, 255, .92); box-shadow: 0 10rpx 28rpx rgba(110, 83, 47, .06); }
  .member-card { position: relative; box-sizing: border-box; min-height: 296rpx; padding: 28rpx 28rpx 20rpx; overflow: hidden; border-radius: 28rpx; background-color: #555a63; background-image: linear-gradient(120deg, #777d88, #42464f 52%, #777b84); background-position: center; background-size: cover; color: #fff; box-shadow: 0 8rpx 20rpx rgba(35, 37, 42, .14); }
  .member-card::before { position: absolute; top: 0; right: 0; bottom: 0; left: 0; background: linear-gradient(110deg, rgba(31, 34, 42, .16), rgba(255, 255, 255, .08)); content: ''; }
  .member-card-header, .member-benefit-summary, .member-stats, .level-expire { position: relative; }
  .member-card-header { display: flex; align-items: flex-start; justify-content: space-between; }
  .member-profile { display: flex; min-width: 0; align-items: center; gap: 16rpx; }
  .avatar { width: 56rpx; height: 56rpx; flex: 0 0 56rpx; border: 2rpx solid rgba(255, 255, 255, .9); border-radius: 50%; }
  .avatar-placeholder { display: flex; align-items: center; justify-content: center; background: #8d603b; font-size: 28rpx; }
  .profile-copy { display: flex; min-width: 0; flex-direction: column; gap: 4rpx; }
  .member-name { overflow: hidden; max-width: 230rpx; font-size: 30rpx; font-weight: 700; line-height: 1.2; text-overflow: ellipsis; white-space: nowrap; }
  .member-validity { font-size: 18rpx; line-height: 1.35; opacity: .92; }
  .member-rank { position: absolute; top: 0; right: 0; z-index: 1; display: flex; width: 180rpx; flex-direction: column; align-items: center; }
  .level-badge { width: 180rpx; height: 180rpx; margin-top: 44rpx; }
  .member-level { position: absolute; top: 0; left: 0; z-index: 2; width: 100%; overflow: hidden; font-size: 32rpx; font-weight: 700; line-height: 1.3; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
  .member-benefit-summary { display: flex; align-items: baseline; gap: 10rpx; margin-top: 10rpx; font-size: 30rpx; }
  .member-benefit-count { color: #ffb650; font-size: 48rpx; font-weight: 700; line-height: 1; }
  .member-stats { display: flex; align-items: baseline; gap: 12rpx; margin-top: 20rpx; }
  .stat-label { font-size: 24rpx; font-weight: 600; }
  .stat-value { color: #ffb650; font-size: 72rpx; font-weight: 700; line-height: 1; }
  .level-expire { display: flex; align-items: center; gap: 8rpx; overflow: hidden; margin-top: 0; font-size: 18rpx; line-height: 1.35; opacity: .94; white-space: nowrap; }
  .section-head { display: flex; justify-content: center; align-items: center; gap: 20rpx; margin: 12rpx 0 28rpx; }
  .benefit-panel { margin-top: 32rpx; padding: 34rpx 34rpx 72rpx; border: 2rpx solid rgba(255, 255, 255, .95); border-radius: 18rpx; background: linear-gradient(180deg, #fff0dc, #fff 40%); box-shadow: 0 10rpx 28rpx rgba(110, 83, 47, .04); }
  .section-head::before, .section-head::after { width: 58rpx; height: 10rpx; border-radius: 10rpx; background: linear-gradient(90deg, rgba(255, 190, 112, 0), #ffc078); box-shadow: 0 12rpx 10rpx rgba(255, 177, 89, .14); content: ''; }
  .section-head::after { transform: scaleX(-1); }
  .section-title { font-size: 36rpx; font-weight: 600; }
  .asset-recovery { margin-top: 20rpx; }
  .asset-recovery button { box-sizing: border-box; height: 78rpx; margin: 0; padding: 0 12rpx; border: 0; border-radius: 10rpx; background: #ff9b19; color: #fff; font-size: 30rpx; line-height: 78rpx; }
  .asset-recovery button::after { border: 0; }
  .asset-recovery .recovery-button { margin: 0 16rpx; box-shadow: 0 6rpx 14rpx rgba(232, 141, 22, .12); }
  .recovery-note, .recovery-message { display: block; margin-top: 16rpx; color: #96928b; font-size: 22rpx; line-height: 1.5; text-align: center; }
  .recovery-message { margin-bottom: 12rpx; padding: 0 16rpx; background: transparent; color: #96928b; font-size: 22rpx; text-align: center; }
  .recovery-message .result-title { display: inline; margin-bottom: 0; color: inherit; font-size: inherit; font-weight: 400; }
  .asset-recovery .contact-button { display: inline-block; width: auto; height: 44rpx; margin: 8rpx auto 0; padding: 0 12rpx; background: transparent; color: #65482f; font-size: 22rpx; line-height: 44rpx; }
  .result-dialog { box-sizing: border-box; width: 82vw; max-height: 75vh; overflow-y: auto; padding: 44rpx 36rpx 32rpx; color: #25362c; }
  .result-title { display: block; margin-bottom: 16rpx; font-size: 34rpx; font-weight: 700; }
  .result-dialog .result-title { font-size: 38rpx; color: #783e19; }
  .result-dialog .result-success { color: #205a3e; }
  .receipt-row { display: flex; justify-content: space-between; align-items: baseline; gap: 20rpx; padding: 14rpx 0; border-top: 1px solid #d6ded7; font-size: 27rpx; }
  .receipt-value { max-width: 65%; overflow-wrap: anywhere; text-align: right; font-weight: 600; }
  .result-detail { display: block; font-size: 28rpx; line-height: 1.6; }
  .result-confirm { margin-top: 30rpx; background: #20523c; color: #fff; font-size: 30rpx; }
  .benefits-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 34rpx 10rpx; }
  .benefit-item { display: flex; min-width: 0; flex-direction: column; align-items: center; gap: 12rpx; text-align: center; }
  .benefit-icon-frame { display: flex; width: 104rpx; height: 104rpx; box-sizing: border-box; align-items: center; justify-content: center; border: 2rpx solid #896442; border-radius: 12rpx; }
  .benefit-icon-frame.has-icon { border: 0; }
  .benefit-icon-image { width: 88rpx; height: 88rpx; }
  .benefit-icon-fallback { color: #896442; font-size: 48rpx; }
  .benefit-name { width: 100%; overflow-wrap: anywhere; color: #765536; font-size: 24rpx; line-height: 1.35; }
  .benefit-item.inactive { opacity: .45; filter: grayscale(1); }
  .benefit-item.clickable { cursor: pointer; }
  .benefit-popup-image { display: block; width: 78vw; max-height: 75vh; border-radius: 12rpx; }
  .empty, .state { padding: 50rpx 30rpx; text-align: center; color: #778279; font-size: 24rpx; }
</style>
