import { inject, ref, watch } from 'vue';
import sheep from '@/sheep';
import OrderApi from '@/sheep/api/trade/order';
import { sessionEpoch, isCurrentSession } from '@/sheep/helper/sessionEpoch.mjs';
import { appendSettlementProduct } from '@/sheep/hooks/useGoods';

// 账号变化时重载商品，列表就绪或首页重新显示时批量更新报价。
export function useProductQuotes(getList, reload) {
  const refreshKey = inject('productQuoteRefresh', ref(0));
  watch([sessionEpoch, () => sheep.$store('user').isLogin], () => reload());
  watch([getList, refreshKey], async ([list], _, onCleanup) => {
    if (!list.length) return;
    const epoch = sessionEpoch();
    let active = true;
    onCleanup(() => { active = false; });
    try {
      const result = await OrderApi.getSettlementProduct(list.map((item) => item.id).join(','));
      if (active && isCurrentSession(epoch) && result?.code === 0) {
        appendSettlementProduct(list, result.data, sheep.$store('user').isLogin);
      }
    } catch {
      // 补价失败不影响基础商品展示。
    }
  }, { immediate: true, flush: 'post' });
}
