import { signDate } from './sign-calendar.mjs';

const SIGN_IN_CONFIG_NOT_EXISTS = 1004009000;
const SIGN_IN_RECORD_TODAY_EXISTS = 1004010000;

export function createSignActions(state, api) {
  function showInactive() {
    state.overview = null;
    state.popup = '';
    state.message = '签到活动还未开始';
  }

  async function getOverview() {
    if (state.loading) return;
    state.loading = true;
    state.message = '签到信息加载失败';
    try {
      const res = await api.getSignInOverview();
      if (res?.code === 0 && res.data?.rule) {
        state.overview = res.data;
      } else if (res?.code === SIGN_IN_CONFIG_NOT_EXISTS || res?.code === 0) {
        showInactive();
      }
    } catch {
      // The request layer reports failures. Keep an already confirmed sign-in visible.
    } finally {
      state.loading = false;
    }
  }

  async function onSign() {
    if (state.signing || state.loading || !state.overview || state.overview.todaySignIn) return;
    state.signing = true;
    try {
      const res = await api.createSignInRecord();
      if (res?.code === SIGN_IN_CONFIG_NOT_EXISTS) return showInactive();
      const alreadySigned = res?.code === SIGN_IN_RECORD_TODAY_EXISTS;
      if (!alreadySigned && (res?.code !== 0 || !res.data)) return;

      const today = signDate();
      state.month = today.slice(0, 7);
      state.overview.todaySignIn = true;
      state.overview.signedDates = [...new Set([...(state.overview.signedDates || []), today])];
      if (!alreadySigned) {
        state.signResult = res.data;
        state.overview.continuousDay = res.data.day;
        state.popup = 'success';
      }
      await getOverview();
    } catch {
      // A lost response does not tell us whether the server recorded the sign-in.
      await getOverview();
    } finally {
      state.signing = false;
    }
  }

  return { getOverview, onSign };
}
