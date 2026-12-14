<template>
  <s-layout title="签到有礼">
    <s-empty v-if="state.loading" icon="/static/data-empty.png" text="签到活动还未开始" />
    <view v-else class="sign-page">
      <view class="summary-card">
        <view class="summary-title">签到日历</view>
        <view class="summary-row">
          <text
            >当前周期 {{ state.overview.rule.periodStart }} 至
            {{ state.overview.rule.periodEnd }}</text
          >
          <text class="streak">连续 {{ state.overview.continuousDay }} 天</text>
        </view>
        <view class="calendar-head">
          <text v-for="item in weekNames" :key="item">{{ item }}</text>
        </view>
        <view class="calendar-grid">
          <view
            v-for="(item, index) in calendarDays"
            :key="`${item.date || 'empty'}-${index}`"
            class="calendar-cell"
          >
            <view
              v-if="item.date"
              :class="['date-number', { signed: item.signed, today: item.today }]"
            >
              {{ item.day }}
              <text v-if="item.signed" class="signed-mark">✓</text>
            </view>
          </view>
        </view>
        <view class="sign-action">
          <button v-if="!state.overview.todaySignIn" class="sign-btn" @tap="onSign">签到</button>
          <button v-else class="sign-btn disabled" disabled>今日已签到</button>
        </view>
      </view>

      <view class="info-card">
        <view class="card-title">签到奖励</view>
        <view>每日签到奖励 {{ state.overview.rule.dailyPoint }} 积分</view>
        <view v-if="state.overview.rule.dailyExperience"
          >每日签到奖励 {{ state.overview.rule.dailyExperience }} 经验</view
        >
        <view v-for="reward in state.overview.rule.rewards" :key="reward.continuousDay">
          连续签到 {{ reward.continuousDay }} 天，额外奖励 {{ reward.point }} 积分<span
            v-if="reward.experience"
            >，{{ reward.experience }} 经验</span
          >
        </view>
      </view>

      <su-popup :show="state.showModel" type="center" round="10" :isMaskClick="false">
        <view class="result-card">
          <text class="result-icon">✓</text>
          <view class="result-title">签到成功</view>
          <view>已连续签到 {{ state.signResult.day }} 天</view>
          <view class="result-award"
            >本次获得 {{ state.signResult.point }} 积分<span v-if="state.signResult.experience"
              >，{{ state.signResult.experience }} 经验</span
            ></view
          >
          <button class="confirm-btn" @tap="onConfirm">确认</button>
        </view>
      </su-popup>
    </view>
  </s-layout>
</template>

<script setup>
  import { onReady } from '@dcloudio/uni-app';
  import { reactive } from 'vue';
  import SignInApi from '@/sheep/api/member/signin';

  const weekNames = ['日', '一', '二', '三', '四', '五', '六'];
  const state = reactive({
    loading: true,
    overview: null,
    calendarDays: [],
    showModel: false,
    signResult: {},
  });

  function formatLocalDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
  }

  function buildCalendar() {
    const rule = state.overview.rule;
    const start = new Date(`${rule.periodStart}T00:00:00`);
    const end = new Date(`${rule.periodEnd}T00:00:00`);
    const signed = new Set(state.overview.signedDates || []);
    const days = [];
    for (let i = 0; i < start.getDay(); i += 1) days.push({});
    for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
      const dateText = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
        2,
        '0',
      )}-${String(date.getDate()).padStart(2, '0')}`;
      days.push({
        date: dateText,
        day: date.getDate(),
        signed: signed.has(dateText),
        today: dateText === formatLocalDate(),
      });
    }
    state.calendarDays = days;
  }

  async function getOverview() {
    const { code, data } = await SignInApi.getSignInOverview();
    if (code !== 0 || !data) return;
    state.overview = data;
    state.loading = false;
    buildCalendar();
  }

  async function onSign() {
    const { code, data } = await SignInApi.createSignInRecord();
    if (code !== 0) return;
    state.signResult = data;
    state.showModel = true;
    await getOverview();
  }

  function onConfirm() {
    state.showModel = false;
  }
  onReady(getOverview);
</script>

<style lang="scss" scoped>
  .sign-page {
    padding: 24rpx;
    background: #f7f8fa;
    min-height: 100vh;
  }
  .summary-card,
  .info-card {
    padding: 30rpx;
    background: #fff;
    border-radius: 16rpx;
    margin-bottom: 20rpx;
  }
  .summary-title,
  .card-title {
    font-size: 34rpx;
    font-weight: 600;
    color: #222;
    margin-bottom: 20rpx;
  }
  .summary-row {
    display: flex;
    justify-content: space-between;
    color: #888;
    font-size: 24rpx;
  }
  .streak {
    color: #ff6000;
    font-weight: 600;
  }
  .calendar-head,
  .calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    text-align: center;
  }
  .calendar-head {
    margin-top: 36rpx;
    color: #999;
    font-size: 24rpx;
  }
  .calendar-cell {
    height: 82rpx;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .date-number {
    width: 54rpx;
    height: 54rpx;
    line-height: 54rpx;
    border-radius: 50%;
    color: #333;
    position: relative;
  }
  .date-number.signed {
    background: #ff6000;
    color: #fff;
  }
  .date-number.today {
    border: 2rpx solid #ff6000;
  }
  .signed-mark {
    position: absolute;
    right: -12rpx;
    top: -14rpx;
    font-size: 20rpx;
  }
  .sign-action {
    display: flex;
    justify-content: center;
    margin-top: 20rpx;
  }
  .sign-btn,
  .confirm-btn {
    width: 70%;
    background: #ff6000;
    color: #fff;
    border-radius: 44rpx;
  }
  .sign-btn.disabled {
    background: #ccc;
  }
  .info-card {
    color: #666;
    font-size: 26rpx;
    line-height: 2.1;
  }
  .result-card {
    width: 560rpx;
    padding: 56rpx 30rpx 40rpx;
    text-align: center;
    background: #fff;
    border-radius: 20rpx;
  }
  .result-icon {
    font-size: 88rpx;
    color: #ff6000;
  }
  .result-title {
    margin: 12rpx 0 20rpx;
    font-size: 36rpx;
    font-weight: 600;
  }
  .result-award {
    margin: 20rpx 0 36rpx;
    color: #ff6000;
  }
</style>
