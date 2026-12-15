<template>
  <s-layout title="会员中心" :bgStyle="{ color: '#FBF6E9' }">
    <view class="page">
      <view class="member-shell" :key="memberSession">
        <swiper
          v-if="memberCards.length"
          class="member-swiper"
          :current="selectedLevelIndex"
          :circular="false"
          :autoplay="false"
          @change="onLevelChange"
        >
          <swiper-item v-for="card in memberCards" :key="card.level">
            <view class="member-card" :style="memberCardStyle(card)">
              <view class="member-profile">
                <image v-if="displayAvatar" class="avatar" :src="assetUrl(displayAvatar)" mode="aspectFill" />
                <view v-else class="avatar avatar-placeholder">茶</view>
                <view class="profile-copy">
                  <text class="member-name">{{ displayName }}</text>
                  <text class="member-validity">{{ card.isCurrent ? levelExpireText : '会员等级权益预览' }}</text>
                </view>
              </view>
              <view class="member-benefit-summary">
                <text>{{ card.isCurrent ? '您已拥有' : card.isUpgrade ? '升级可享' : '该等级可享' }}</text>
                <text class="member-benefit-count">{{ card.benefitCount }}</text>
                <text>项权益</text>
              </view>
              <view class="member-stats">
                <text class="stat-label">会员积分</text>
                <text class="stat-value">{{ state.overview?.point ?? 0 }}</text>
              </view>
              <view v-if="cardUpgradeText(card)" class="level-expire">
                <text class="_icon-info-o" aria-hidden="true"></text>
                <text>{{ cardUpgradeText(card) }}</text>
              </view>
              <view class="member-rank">
                <image v-if="!card.backgroundUrl && card.icon" class="level-badge" :src="assetUrl(card.icon)" mode="aspectFit" />
                <text v-if="card.name" class="member-level">{{ card.name }}</text>
                <text v-if="!card.isUpgrade" class="level-status">{{ card.isCurrent ? '当前等级' : '权益预览' }}</text>
              </view>
            </view>
          </swiper-item>
        </swiper>
        <view v-if="memberCards.length > 1" class="level-navigation">
          <view class="level-indicators">
            <button
              v-for="(card, index) in memberCards"
              :key="card.level"
              class="level-indicator"
              :class="{ selected: index === selectedLevelIndex }"
              :aria-label="'查看' + card.name + '权益'"
              :aria-pressed="index === selectedLevelIndex"
              @tap="selectLevel(index)"
            ><view class="level-dot"></view></button>
          </view>
          <text class="level-swipe-hint">左右滑动，查看各等级权益</text>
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
          <text v-if="!recoveryState.message && !state.overview?.youzanAssetsRecovered" class="recovery-note">首次请验证本人手机号领取；后续导入自动到账；积分按增量累加，等级取高</text>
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
        <view class="section-head"><text class="section-title">{{ selectedCard.name ? selectedCard.name + '尊享权益' : '会员尊享以下权益' }}</text></view>
        <view v-if="!visibleBenefits.length" class="empty">暂无权益</view>
        <view v-else class="benefits-grid">
          <view v-for="item in visibleBenefits" :key="item.code" class="benefit-item" :class="{ inactive: !item.active, clickable: canOpenBenefitPopup(item) }" @tap="openBenefitPopup(item)">
            <view class="benefit-icon-frame" :class="{ 'has-icon': item.icon }">
              <image v-if="item.icon" class="benefit-icon-image" :src="assetUrl(item.icon)" mode="aspectFit" />
              <text v-else class="benefit-icon-fallback">茶</text>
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
  import { getMemberProgress } from '@/sheep/helper/member.mjs';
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
  const selectedLevelIndex = ref(0);
  const memberCards = computed(() => {
    const overview = state.overview;
    const current = {
      level: overview?.level ?? 0,
      name: overview?.levelName || '',
      consumptionThreshold: overview?.consumptionThreshold,
      icon: overview?.levelIcon,
      backgroundUrl: overview?.levelBackgroundUrl,
      benefits: overview?.benefits || [],
    };
    const levels = [...(overview?.levels || [])];
    const currentIndex = levels.findIndex((item) => item.level === current.level);
    // 未定级时接口返回 0，不额外生成默认会员卡。
    if (current.level > 0) {
      if (currentIndex < 0) levels.push(current);
      else levels[currentIndex] = { ...levels[currentIndex], ...current };
    }
    return levels.sort((left, right) => left.level - right.level).map((card) => ({
      ...card,
      isCurrent: card.level === current.level,
      isUpgrade: card.level > current.level,
      benefitCount: (card.benefits || []).filter((item) => item.active).length,
    }));
  });
  const selectedCard = computed(() => memberCards.value[selectedLevelIndex.value] || memberCards.value[0] || {});
  const visibleBenefits = computed(() => selectedCard.value.benefits || []);
  const displayName = computed(() => state.overview?.nickname || user.userInfo?.nickname || '会员');
  const displayAvatar = computed(() => state.overview?.avatar || user.userInfo?.avatar || '');
  function memberCardStyle(card) {
    return card.backgroundUrl ? { backgroundImage: `url(${assetUrl(card.backgroundUrl)})` } : {};
  }
  function selectLevel(index) {
    if (!Number.isInteger(index) || index < 0 || index >= memberCards.value.length) return;
    selectedLevelIndex.value = index;
    popupBenefit.value = null;
  }
  function onLevelChange(event) {
    selectLevel(event.detail.current);
  }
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
  const upgradeText = computed(() => cardUpgradeText(selectedCard.value));
  function cardUpgradeText(card) {
    const overview = state.overview;
    if (!overview || card.level == null) return '';
    if (card.isUpgrade) {
      return card.consumptionThreshold == null
        ? '升级条件请咨询客服'
        : `累计实付满 ¥${card.consumptionThreshold / 100}，即可升级为${card.name}`;
    }
    if (!card.isCurrent) return '该等级权益仅供预览';
    if (!overview.levels?.length) return '';
    const { next, isHighest } = getMemberProgress({ level: { level: overview.level ?? 0 } }, overview.levels);
    if (next) return `累计实付满 ¥${next.consumptionThreshold / 100}，即可升级为${next.name}`;
    if (!isHighest) return '';
    if (overview.consumptionThreshold > 0 && overview.levelName) {
      const periodDays = overview.levelReviewPeriodDays;
      return periodDays ? `每${periodDays}天按周期内实付金额评定是否保级` : '按周期内实付金额评定是否保级';
    }
    return '您已达到最高等级';
  }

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
    selectedLevelIndex.value = 0;
    popupBenefit.value = null;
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
      selectedLevelIndex.value = Math.max(0, memberCards.value.findIndex((card) => card.isCurrent));
      popupBenefit.value = null;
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
  .page {
    padding: 34rpx 26rpx 60rpx;
    color: #65482f;
    background-color: #fbf6e9;
    background-image: url('./paper.jpg');
    background-size: 100% auto;
    background-repeat: repeat-y;
  }
  .member-shell {
    padding: 12rpx 14rpx 14rpx;
    border: 2rpx solid #fff;
    border-radius: 14rpx;
    background: linear-gradient(180deg, #ffedd5, #fff 55%);
  }
  .member-swiper { height: 292rpx; }
  .level-navigation { display: flex; flex-direction: column; align-items: center; margin-top: 8rpx; }
  .level-indicators { display: flex; justify-content: center; flex-wrap: wrap; }
  .level-indicator { display: flex; width: 56rpx; height: 56rpx; align-items: center; justify-content: center; margin: 0; padding: 0; border: 0; border-radius: 0; background: transparent; line-height: 1; }
  .level-indicator::after { border: 0; }
  .level-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: #d7c6b2; }
  .level-indicator.selected .level-dot { width: 28rpx; border-radius: 8rpx; background: #896442; }
  .level-swipe-hint { color: #896442; font-size: 22rpx; line-height: 32rpx; }
  .level-status { padding: 2rpx 12rpx; border: 1rpx solid rgba(255, 255, 255, .5); border-radius: 16rpx; font-size: 18rpx; line-height: 24rpx; }
  .member-card {
    position: relative;
    box-sizing: border-box;
    height: 292rpx;
    padding: 32rpx 212rpx 0 34rpx;
    overflow: hidden;
    border-radius: 32rpx;
    background: #414147 center / 100% 100% no-repeat;
    color: #fff;
  }
  .member-profile { display: flex; align-items: center; gap: 14rpx; }
  .avatar { box-sizing: content-box; width: 56rpx; height: 56rpx; flex: 0 0 56rpx; border: 2rpx solid #fff; border-radius: 50%; }
  .avatar-placeholder { display: flex; align-items: center; justify-content: center; background: #8d603b; font-size: 28rpx; }
  .profile-copy { display: flex; min-width: 0; flex-direction: column; }
  .member-name { overflow: hidden; font-size: 30rpx; font-weight: 700; line-height: 36rpx; text-overflow: ellipsis; white-space: nowrap; }
  .member-validity { font-size: 16rpx; line-height: 22rpx; }
  .member-rank {
    position: absolute;
    right: 16rpx;
    bottom: 28rpx;
    display: flex;
    width: 186rpx;
    flex-direction: column;
    align-items: center;
    gap: 14rpx;
  }
  .level-badge { width: 144rpx; height: 144rpx; }
  .member-level { width: 100%; overflow: hidden; font-size: 34rpx; font-weight: 700; line-height: 44rpx; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
  .member-benefit-summary { display: flex; align-items: baseline; gap: 8rpx; margin-top: 10rpx; font-size: 24rpx; font-weight: 600; line-height: 1.2; }
  .member-benefit-count { color: #ffb650; font-size: 38rpx; line-height: 42rpx; }
  .member-stats { display: flex; align-items: baseline; gap: 12rpx; margin-top: 32rpx; }
  .stat-label { flex-shrink: 0; font-size: 24rpx; font-weight: 600; }
  .stat-value { color: #ffb650; font-size: 68rpx; font-weight: 700; line-height: 72rpx; }
  .level-expire { position: absolute; left: 34rpx; right: 204rpx; bottom: 28rpx; display: flex; align-items: center; gap: 4rpx; font-size: 16rpx; line-height: 20rpx; }
  .level-expire ._icon-info-o { flex: none; font-size: 18rpx; }
  .section-head { display: flex; justify-content: center; align-items: center; gap: 20rpx; margin: 12rpx 0 28rpx; }
  .benefit-panel { margin-top: 40rpx; padding: 24rpx 34rpx 72rpx; border: 2rpx solid rgba(255, 255, 255, .95); border-radius: 18rpx; background: linear-gradient(180deg, #fff0dc, #fff 40%); box-shadow: 0 10rpx 28rpx rgba(110, 83, 47, .04); }
  .section-head::before, .section-head::after { width: 58rpx; height: 10rpx; border-radius: 10rpx; background: linear-gradient(90deg, rgba(255, 190, 112, 0), #ffc078); box-shadow: 0 12rpx 10rpx rgba(255, 177, 89, .14); content: ''; }
  .section-head::after { transform: scaleX(-1); }
  .section-title { font-size: 32rpx; font-weight: 600; }
  .asset-recovery { margin: 20rpx 20rpx 16rpx; }
  .asset-recovery button { box-sizing: border-box; height: 78rpx; margin: 0; padding: 0 12rpx; border: 0; border-radius: 10rpx; background: #ffa022; color: #fff; font-size: 30rpx; font-weight: 500; line-height: 78rpx; }
  .asset-recovery button::after { border: 0; }
  .recovery-note, .recovery-message { display: block; margin-top: 12rpx; color: #999; font-size: 22rpx; line-height: 1.5; text-align: center; }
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
