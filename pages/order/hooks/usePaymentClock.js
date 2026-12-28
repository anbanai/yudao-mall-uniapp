import { computed, ref, watch } from 'vue';
import { onShow, onHide } from '@dcloudio/uni-app';

// 每页共用一个计时器，切后台、过期和页面卸载后停止更新。
export function usePaymentClock(orders) {
  const now = ref(Date.now());
  const visible = ref(false);
  onShow(() => { visible.value = true; });
  onHide(() => { visible.value = false; });
  // 售后期通常跨越多天，只在最近一笔到期时刷新入口。
  const nextAfterSale = computed(() => orders().reduce((next, order) =>
    order.afterSaleExpireTime > now.value ? Math.min(next, order.afterSaleExpireTime) : next, Infinity));
  watch([visible, nextAfterSale], ([shown, end], _, onCleanup) => {
    if (!shown || !Number.isFinite(end)) return;
    const timer = setTimeout(() => { now.value = Date.now(); }, Math.max(0, end - Date.now()));
    onCleanup(() => clearTimeout(timer));
  });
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
