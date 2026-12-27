import { nextTick, reactive, watch } from 'vue';

export function resolveDiyProductComponentType(type, data = {}) {
  if (
    type === 'ProductGroup' &&
    Array.isArray(data?.categoryIds) &&
    (!Array.isArray(data?.groupIds) || data.groupIds.length === 0)
  ) {
    return 'ProductCategory';
  }
  return type;
}

// 秒杀和拼团都需要在活动及其商品就绪后一次替换，避免旧请求追加到新列表。
export function useActivityProducts(props, getActivities, getSpus, toCard) {
  const state = reactive({ spuList: [], leftSpuList: [], rightSpuList: [] });
  let leftHeight = 0;
  let rightHeight = 0;

  function calculateGoodsColumn(height = 0, where = 'left') {
    const item = state.spuList[state.leftSpuList.length + state.rightSpuList.length];
    if (!item) return;
    if (where === 'left') leftHeight += height;
    else rightHeight += height;
    const column = leftHeight <= rightHeight ? state.leftSpuList : state.rightSpuList;
    column.push(item);
  }

  watch(
    [() => props.data.activityIds?.join(','), () => props.data.layoutType, () => props.refreshKey],
    async ([ids, layout], _, onCleanup) => {
      let current = true;
      onCleanup(() => { current = false; });
      try {
        const cards = [];
        if (ids) {
          const response = await getActivities(ids, { showLoading: false, showError: false });
          if (!current || response?.code !== 0) return;
          // 商品详情接口会记录足迹。活动卡片只批量读取可见商品。
          if (response.data.length) {
            const spuIds = [...new Set(response.data.map((activity) => activity.spuId))];
            const products = await getSpus(spuIds.join(','));
            if (!current || products?.code !== 0) return;
            const byId = new Map(products.data.map((spu) => [String(spu.id), spu]));
            for (const activity of response.data) {
              const spu = byId.get(String(activity.spuId));
              // 活动区块只展示活动价格，不保留批量接口附带的个人会员价。
              if (spu) cards.push(toCard(activity, { ...spu, memberPrice: undefined }));
            }
          }
        }
        state.spuList = cards;
        state.leftSpuList = [];
        state.rightSpuList = [];
        leftHeight = rightHeight = 0;
        if (layout === 'twoCol') {
          // 同一商品再次出现时也要重新挂载首张卡片，才能触发测高。
          await nextTick();
          if (current) calculateGoodsColumn();
        }
      } catch (error) {
        if (current) console.warn('[首页] 活动刷新失败', error);
      }
    },
    { immediate: true },
  );
  return { state, calculateGoodsColumn };
}
