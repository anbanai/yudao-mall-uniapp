import { computed, ref, watch } from 'vue';
import { onShow, onHide } from '@dcloudio/uni-app';

// 每页共用一个计时器，切后台、过期和页面卸载后停止更新。
export function usePaymentClock(orders) {
  const now = ref(Date.now());
  const visible = ref(false);
  onShow(() => { visible.value = true; });
  onHide(() => { visible.value = false; });
  const deadline = computed(() => orders().reduce((latest, order) =>
    order.status === 0 && Number.isFinite(order.payExpireTime)
      ? Math.max(latest, order.payExpireTime) : latest, 0));
  watch([visible, deadline], ([shown, end], _, onCleanup) => {
    if (!shown) return;
    now.value = Date.now();
    if (end <= now.value) return;
    const timer = setInterval(() => {
      now.value = Date.now();
      if (now.value >= end) clearInterval(timer);
    }, 1000);
    onCleanup(() => clearInterval(timer));
  });
  return now;
}
