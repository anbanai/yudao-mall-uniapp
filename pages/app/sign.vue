<template>
  <s-layout title="会员中心" navbar="none" :bgStyle="{ color: '#ffcc88' }">
    <su-navbar statusBar title="会员中心" :leftWidth="44">
      <template #left>
        <view class="home" role="button" aria-label="回到首页" @tap="goHome">
          <text class="sicon-home" />
        </view>
      </template>
      <template #center><text class="nav-title">会员中心</text></template>
    </su-navbar>
    <view class="sign-page" :style="{ minHeight: `calc(100vh - ${navbarHeight}px)` }">
      <view v-if="!rule" class="notice">
        {{ state.loading ? '加载中…' : state.message }}
        <button v-if="!state.loading" class="retry" @tap="getOverview">重新加载</button>
      </view>
      <template v-else>
        <view class="summary">
          <view class="headline">每日签到+{{ primaryAward }}</view>
          <view class="streak">当前周期已连续签到{{ state.overview.continuousDay }}天</view>
          <button class="rules" @tap="state.popup = 'rules'">签到玩法</button>
        </view>

        <view class="calendar">
          <view class="month-bar">
            <button class="arrow" aria-label="上个月" @tap="changeMonth(-1)"
              ><text class="sicon-back"
            /></button>
            <button class="month" aria-label="回到本月" @tap="resetMonth">{{ monthLabel }}</button>
            <button class="arrow next" aria-label="下个月" @tap="changeMonth(1)"
              ><text class="sicon-back"
            /></button>
          </view>
          <view class="grid">
            <text v-for="name in weekNames" :key="name" class="weekday">{{ name }}</text>
            <view
              v-for="item in calendarDays"
              :key="item.key"
              class="day"
              :class="{ outside: item.outside }"
            >
              <text :class="{ signed: item.signed }">{{ item.day }}</text>
            </view>
          </view>
          <button
            class="action"
            :disabled="state.loading || state.signing || state.overview.todaySignIn"
            @tap="onSign"
          >
            {{ state.overview.todaySignIn ? '今日已签到' : state.signing ? '签到中…' : '立即签到' }}
          </button>
        </view>

        <view v-if="rule.rewards && rule.rewards.length" class="rewards">
          <view class="reward-title">{{ period }}连续签到可领取以下奖励</view>
          <view class="reward-list">
            <view v-for="(reward, index) in rule.rewards" :key="index" class="reward">
              <view>连续{{ reward.continuousDay }}天</view>
              <view class="amount">
                <text
                  class="value"
                  :class="{ compact: (reward.point || reward.experience) > 999 }"
                  >{{ reward.point || reward.experience || 0 }}</text
                >{{ reward.point ? '积分' : '经验' }}
              </view>
              <view v-if="reward.point && reward.experience" class="experience"
                >+{{ reward.experience }}经验</view
              >
              <view class="medal" aria-hidden="true">
                <view class="coin"
                  ><uni-icons type="star-filled" size="28rpx" color="#fff7e3"
                /></view>
                <view class="pocket" />
              </view>
            </view>
          </view>
        </view>
        <su-popup :show="!!state.popup" type="center" round="20" @close="closePopup">
          <view class="dialog">
            <template v-if="state.popup === 'rules'">
              <view class="dialog-title">签到玩法</view>
              <scroll-view scroll-y class="details">
                <view>活动周期：{{ period }}</view>
                <view>每日签到获得{{ dailyAward }}。</view>
                <view v-for="reward in rewardDetails" :key="reward.continuousDay">
                  连续签到{{ reward.continuousDay }}天，额外获得{{ reward.awardText }}。
                </view>
                <view v-if="rule.ruleDescription" class="description">{{
                  rule.ruleDescription
                }}</view>
              </scroll-view>
            </template>
            <template v-else-if="state.popup === 'success'">
              <view class="dialog-title">签到成功</view>
              <view>已连续签到{{ state.signResult.day }}天</view>
              <view class="received">本次获得{{ resultAward }}</view>
            </template>
            <button class="action" @tap="closePopup">我知道了</button>
          </view>
        </su-popup>
      </template>
    </view>
  </s-layout>
</template>

<script setup>
  import { onShow } from '@dcloudio/uni-app';
  import { computed, reactive } from 'vue';
  import dayjs from 'dayjs';
  import sheep from '@/sheep';
  import SignInApi from '@/sheep/api/member/signin';
  import { buildCalendar, formatSignDate, signDate } from './sign-calendar.mjs';
  import { createSignActions } from './sign-actions.mjs';

  const navbarHeight = sheep.$platform.navbar;
  const weekNames = ['日', '一', '二', '三', '四', '五', '六'];
  const state = reactive({
    loading: false,
    message: '',
    overview: null,
    month: signDate().slice(0, 7),
    signing: false,
    popup: '',
    signResult: {},
  });
  const rule = computed(() => state.overview?.rule);
  const { getOverview, onSign } = createSignActions(state, SignInApi);
  const rewardDetails = computed(() =>
    (rule.value?.rewards || []).map(({ continuousDay, point, experience }) => ({
      continuousDay,
      awardText: formatAward(point, experience),
    })),
  );
  const period = computed(() =>
    rule.value
      ? [rule.value.periodStart, rule.value.periodEnd]
          .map(formatSignDate)
          .filter(Boolean)
          .map((date) => date.replace(/-/g, '.'))
          .join(' - ')
      : '',
  );
  const monthLabel = computed(() => dayjs(state.month).format('YYYY年M月'));
  const calendarDays = computed(() =>
    rule.value ? buildCalendar(state.month, state.overview) : [],
  );
  const dailyAward = computed(() =>
    formatAward(rule.value?.dailyPoint, rule.value?.dailyExperience),
  );
  const primaryAward = computed(() =>
    rule.value?.dailyPoint ? `${rule.value.dailyPoint}积分` : dailyAward.value,
  );
  const resultAward = computed(() =>
    formatAward(state.signResult.point, state.signResult.experience),
  );

  function formatAward(point, experience) {
    return (
      [point && `${point}积分`, experience && `${experience}经验`].filter(Boolean).join('、') ||
      '0积分'
    );
  }

  function goHome() {
    sheep.$router.go('/pages/index/index');
  }

  function resetMonth() {
    state.month = signDate().slice(0, 7);
  }

  function changeMonth(offset) {
    state.month = dayjs(state.month).add(offset, 'month').format('YYYY-MM');
  }

  function closePopup() {
    state.popup = '';
  }

  let lastShownDate = signDate();
  onShow(() => {
    if (state.signing) return;
    const today = signDate();
    if (lastShownDate !== today) {
      lastShownDate = today;
      state.overview = null;
      closePopup();
      resetMonth();
    }
    getOverview();
  });
</script>

<style lang="scss" scoped>
  .nav-title {
    color: #222;
    font-size: 30rpx;
    font-weight: 600;
  }
  .home {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58rpx;
    height: 58rpx;
    margin-left: -10rpx;
    border: 1px solid #eee;
    border-radius: 50%;
    color: #111;
    font-size: 32rpx;
  }
  .sign-page {
    box-sizing: border-box;
    padding: 0 31rpx calc(48rpx + env(safe-area-inset-bottom));
    color: #080808;
    background: radial-gradient(
        circle at 81% 32rpx,
        transparent 222rpx,
        #fff 223rpx,
        transparent 225rpx,
        transparent 317rpx,
        #fff 318rpx,
        transparent 320rpx
      ),
      radial-gradient(circle at 14% 332rpx, transparent 233rpx, #fff 234rpx, transparent 236rpx) top
        left / 100% 205rpx no-repeat,
      radial-gradient(circle at 4% 503rpx, transparent 294rpx, #fff 295rpx, transparent 297rpx),
      radial-gradient(
        circle at 58.5% calc(100% - 134rpx),
        transparent 242rpx,
        #fff 243rpx,
        transparent 245rpx
      ),
      radial-gradient(
        circle at 58% calc(100% - 66rpx),
        #ffd08b 8%,
        #ffe7b7 258rpx,
        transparent 259rpx
      ),
      radial-gradient(ellipse 480rpx 350rpx at 88% 60rpx, #ffa554 12%, transparent 87%),
      radial-gradient(ellipse 320rpx 460rpx at 4% 307rpx, #ffe1ae, #ffc36d 95%, transparent),
      #ffcc88;
  }
  button {
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    line-height: inherit;
    color: inherit;
    font-size: inherit;
    &::after {
      border: none;
    }
  }
  .summary {
    position: relative;
    box-sizing: border-box;
    height: 200rpx;
    padding-top: 54rpx;
    color: #fff;
  }
  .headline {
    font-size: 40rpx;
    font-weight: 700;
    line-height: 60rpx;
  }
  .streak {
    margin-top: 16rpx;
    font-size: 28rpx;
    line-height: 42rpx;
  }
  .rules {
    position: absolute;
    top: 45rpx;
    right: 0;
    width: 125rpx;
    line-height: 42rpx;
    border-radius: 24rpx;
    background: rgba(91, 48, 18, 0.36);
    font-size: 25rpx;
  }
  .calendar,
  .rewards,
  .notice {
    background: white;
    border-radius: 28rpx;
  }
  .calendar {
    padding: 18rpx 0 32rpx;
  }
  .month-bar {
    display: flex;
    align-items: center;
    margin-left: 16rpx;
    height: 70rpx;
  }
  .arrow {
    width: 72rpx;
    line-height: 70rpx;
    color: #999;
    font-size: 32rpx;
    .sicon-back {
      transform: scale(1.25, 0.65);
    }
  }
  .next {
    transform: rotate(180deg);
  }
  .month {
    width: 216rpx;
    line-height: 70rpx;
    font-size: 32rpx;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    margin: 20rpx 14rpx 0 5rpx;
    text-align: center;
    font-size: 30rpx;
  }
  .weekday {
    color: #999;
    line-height: 67rpx;
    margin-bottom: 7rpx;
  }
  .day {
    height: 66.5rpx;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .outside {
    color: #ccc;
  }
  .signed {
    width: 54rpx;
    line-height: 54rpx;
    color: white;
    background: #ffa026;
    border-radius: 50%;
  }
  .action {
    width: calc(100% - 63rpx);
    margin: 25rpx 37rpx 0 26rpx;
    line-height: 90rpx;
    color: #fff;
    font-size: 32rpx;
    border-radius: 46rpx;
    background: linear-gradient(90deg, #ffcd8b, #ff9e1e);
    &[disabled] {
      color: #fff;
      background: #ffc37a;
    }
  }
  .rewards {
    margin-top: 28rpx;
    padding: 28rpx 25rpx 31rpx;
  }
  .reward-title {
    font-size: 28rpx;
    text-align: center;
    line-height: 44rpx;
  }
  .reward-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16rpx;
    margin: 22rpx 8rpx 0;
  }
  .reward {
    position: relative;
    box-sizing: border-box;
    min-height: 164rpx;
    border-radius: 7rpx;
    padding: 22rpx 114rpx 15rpx 15rpx;
    color: #999;
    background: #f7f8fa;
    font-size: 24rpx;
    line-height: 36rpx;
    overflow-wrap: anywhere;
  }
  .amount {
    margin-top: 28rpx;
    color: #333;
    line-height: 52rpx;
  }
  .value {
    font-size: 44rpx;
    font-weight: 600;
    margin-right: 4rpx;
  }
  .compact {
    font-size: 30rpx;
  }
  .experience {
    color: #865521;
    font-size: 22rpx;
  }
  .medal {
    position: absolute;
    right: 26rpx;
    top: 28rpx;
    width: 98rpx;
    height: 104rpx;
  }
  .coin {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: auto;
    width: 82rpx;
    height: 82rpx;
    border-radius: 50%;
    border: 2rpx solid #fff4c6;
    background: radial-gradient(
      circle at 46% 60%,
      #ffcc55,
      #ff9b0e 48%,
      #fff5ab 51%,
      #ffcf3b 60%,
      #fffbed 69%
    );
    box-shadow: 0 0 2rpx #ffc640, inset 4rpx 4rpx 6rpx #fff;
  }
  .pocket {
    position: absolute;
    inset: 60rpx 0 0;
    border-radius: 6rpx 6rpx 12rpx 12rpx;
    border: 2rpx solid #ffe0a4;
    background: radial-gradient(ellipse at 50% 0%, #ff8c15, #ffcb82 35%, #fff2da 76%);
    box-shadow: inset 0 0 6rpx #fff;
    &::before {
      content: '';
      position: absolute;
      top: -2rpx;
      left: 50%;
      transform: translateX(-50%);
      width: 18rpx;
      height: 12rpx;
      border: 2rpx solid #fff7de;
      border-top: none;
      border-radius: 0 0 12rpx 12rpx;
      background: #ff9b0e;
    }
  }
  .notice,
  .dialog {
    padding: 40rpx;
    text-align: center;
    font-size: 28rpx;
    line-height: 1.7;
  }
  .retry,
  .received {
    color: #bc6000;
  }
  .dialog {
    width: 590rpx;
    box-sizing: border-box;
    background: #fff;
  }
  .dialog-title {
    font-weight: 600;
    font-size: 34rpx;
    margin-bottom: 20rpx;
  }
  .details {
    max-height: 50vh;
    text-align: left;
  }
  .description {
    margin-top: 16rpx;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
