import { computed, ref } from 'vue';
import { onHide, onShow, onUnload } from '@dcloudio/uni-app';
import dayjs from 'dayjs';
import { TimeStatusEnum } from '@/sheep/helper/const';
import sheep from '@/sheep';

export function useActivityClock(getActivity) {
  const now = ref(Date.now());
  let timer;
  function stop() {
    clearInterval(timer);
  }
  onShow(() => {
    stop();
    now.value = Date.now();
    timer = setInterval(() => { now.value = Date.now(); }, 1000);
  });
  onHide(stop);
  onUnload(stop);

  const start = computed(() => dayjs(getActivity()?.startTime).valueOf());
  const end = computed(() => dayjs(getActivity()?.endTime).valueOf());
  const timeStatusEnum = computed(() => {
    if (now.value < start.value) return TimeStatusEnum.WAIT_START;
    if (now.value >= end.value || getActivity()?.status !== 0) return TimeStatusEnum.END;
    return TimeStatusEnum.STARTED;
  });
  const endTime = computed(() => {
    const ms = Math.max(0, end.value - now.value);
    const seconds = Math.ceil(ms / 1000);
    const pad = (value) => String(value).padStart(2, '0');
    return { ms, h: pad(Math.floor(seconds / 3600)), m: pad(Math.floor(seconds / 60) % 60), s: pad(seconds % 60) };
  });
  function canPurchaseNow() {
    now.value = Date.now();
    if (timeStatusEnum.value === TimeStatusEnum.STARTED) return true;
    sheep.$helper.toast(timeStatusEnum.value === TimeStatusEnum.END ? '活动已结束' : '活动尚未开始');
    return false;
  }
  return { endTime, timeStatusEnum, canPurchaseNow };
}
