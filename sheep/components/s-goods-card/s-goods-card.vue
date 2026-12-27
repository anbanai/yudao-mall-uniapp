<!-- 装修商品组件：商品卡片 -->
<template>
  <s-empty
    v-if="state.loaded && state.error"
    icon="/static/internet-empty.png"
    text="商品加载失败，请重试"
    showAction
    actionText="重新加载"
    padding-top="60"
    @clickAction="retry"
  />
  <s-empty
    v-else-if="state.loaded && !state.goodsList.length"
    icon="/static/data-empty.png"
    text="当前首页配置的商品不存在或不可售"
    padding-top="60"
  />
  <!-- 商品卡片 -->
  <view>
    <!-- 布局1. 单列大图（上图，下内容）-->
    <view
      v-if="layoutType === LayoutTypeEnum.ONE_COL_BIG_IMG && state.goodsList.length"
      class="goods-sl-box"
    >
      <view
        class="goods-box"
        v-for="item in state.goodsList"
        :key="item.id"
        :style="[{ marginBottom: data.space * 2 + 'rpx' }]"
      >
        <s-goods-column
          variant="home"
          class=""
          size="sl"
          :goodsFields="data.fields"
          :tagStyle="data.badge"
          :data="item"
          :titleColor="data.fields.name?.color"
          :subTitleColor="data.fields.introduction.color"
          :topRadius="data.borderRadiusTop"
          :bottomRadius="data.borderRadiusBottom"
          @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
        >
          <!-- 购买按钮 -->
          <template v-slot:cart>
            <button class="ss-reset-button cart-btn" :style="[buyStyle]">
              {{ data.btnBuy.type === 'text' ? data.btnBuy.text : '' }}
            </button>
          </template>
        </s-goods-column>
      </view>
    </view>

    <!-- 布局2. 双列（每一列：上图，下内容）-->
    <view
      v-if="layoutType === LayoutTypeEnum.TWO_COL && state.goodsList.length"
      class="goods-md-wrap ss-flex ss-flex-wrap ss-col-top"
    >
      <view
        v-for="(column, index) in [state.leftGoodsList, state.rightGoodsList]"
        :key="index"
        class="goods-list-box"
      >
        <view
          v-for="item in column"
          :key="item.id"
          :class="index === 0 ? 'left-list' : 'right-list'"
          :style="{
            paddingRight: index === 0 ? data.space + 'rpx' : '',
            paddingLeft: index === 1 ? data.space + 'rpx' : '',
            marginBottom: data.space + 'px',
          }"
        >
          <s-goods-column
            variant="home"
            class="goods-md-box"
            size="md"
            :goodsFields="data.fields"
            :tagStyle="data.badge"
            :data="item"
            :titleColor="data.fields.name?.color"
            :subTitleColor="data.fields.introduction.color"
            :topRadius="data.borderRadiusTop"
            :bottomRadius="data.borderRadiusBottom"
            :titleWidth="330 - marginLeft - marginRight"
            @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
            :fixedImage="true"
            :imageWidth="345"
          >
            <!-- 购买按钮 -->
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                {{ data.btnBuy.type === 'text' ? data.btnBuy.text : '' }}
              </button>
            </template>
          </s-goods-column>
        </view>
      </view>
    </view>

    <!-- 布局3. 单列小图（左图，右内容） -->
    <view
      v-if="layoutType === LayoutTypeEnum.ONE_COL_SMALL_IMG && state.goodsList.length"
      class="goods-lg-box"
    >
      <view
        class="goods-box"
        :style="[{ marginBottom: data.space + 'px' }]"
        v-for="item in state.goodsList"
        :key="item.id"
      >
        <s-goods-column
          variant="home"
          class="goods-card"
          size="lg"
          :goodsFields="data.fields"
          :data="item"
          :tagStyle="data.badge"
          :titleColor="data.fields.name?.color"
          :subTitleColor="data.fields.introduction.color"
          :topRadius="data.borderRadiusTop"
          :bottomRadius="data.borderRadiusBottom"
          @tap="sheep.$router.go('/pages/goods/index', { id: item.id })"
        >
          <!-- 购买按钮 -->
          <template v-slot:cart>
            <button class="ss-reset-button cart-btn" :style="[buyStyle]">
              {{ data.btnBuy.type === 'text' ? data.btnBuy.text : '' }}
            </button>
          </template>
        </s-goods-column>
      </view>
    </view>
  </view>
</template>

<script setup>
  /**
   * 商品卡片
   */
  import { computed, reactive, watch } from 'vue';
  import sheep from '@/sheep';
  import SpuApi from '@/sheep/api/product/spu';
  import { useProductQuotes } from '@/sheep/hooks/useProductQuotes';
  import { appendGoodsToColumns } from '@/sheep/components/s-goods-column/goods-list-render.mjs';

  // 布局类型
  const LayoutTypeEnum = {
    // 单列大图
    ONE_COL_BIG_IMG: 'oneColBigImg',
    // 双列
    TWO_COL: 'twoCol',
    // 单列小图
    ONE_COL_SMALL_IMG: 'oneColSmallImg',
  };

  const state = reactive({
    goodsList: [],
    leftGoodsList: [],
    rightGoodsList: [],
    error: false,
    loaded: false,
  });
  const props = defineProps({
    refreshKey: Number,
    data: {
      type: Object,
      default: () => ({}),
    },
    styles: {
      type: Object,
      default: () => ({}),
    },
  });

  const layoutType = computed(() => props.data.layoutType);
  const marginLeft = computed(() => props.styles?.marginLeft || 0);
  const marginRight = computed(() => props.styles?.marginRight || 0);

  // 购买按钮样式
  const buyStyle = computed(() => {
    const btnBuy = props.data.btnBuy || {};
    if (btnBuy.type === 'text') {
      return {
        background: 'transparent',
        border: '1px solid #222',
        color: '#222',
        fontWeight: 700,
      };
    }
    if (btnBuy.type === 'img') {
      // 图片按钮
      return {
        width: '54rpx',
        height: '54rpx',
        background: `url(${sheep.$url.cdn(btnBuy.imgUrl)}) no-repeat`,
        backgroundSize: '100% 100%',
      };
    }
  });

  /**
   * 根据商品编号列表，获取商品列表
   * @param ids 商品编号列表
   * @return {Promise<undefined>} 商品列表
   */
  async function getGoodsListByIds(ids) {
    const response = await SpuApi.getSpuListByIds(ids);
    if (response?.code !== 0) {
      throw new Error(response?.msg || '商品接口返回失败');
    }
    return Array.isArray(response.data) ? response.data : [];
  }

  let generation = 0;
  async function loadGoods(keepList = false) {
    const current = ++generation;
    state.error = false;
    state.loaded = false;
    if (!keepList) state.goodsList = [];
    try {
      // 商品核心数据到达后立即渲染，营销信息随后补充。
      const ids = Array.isArray(props.data.spuIds) ? props.data.spuIds : [];
      const list = ids.length ? await getGoodsListByIds(ids.join(',')) : [];
      if (current !== generation) return;
      state.goodsList = list;
      state.leftGoodsList = [];
      state.rightGoodsList = [];
      if (layoutType.value === LayoutTypeEnum.TWO_COL) {
        appendGoodsToColumns(state.leftGoodsList, state.rightGoodsList, state.goodsList);
      }
    } catch {
      if (current !== generation) return;
      if (!state.goodsList.length) state.error = true;
    } finally {
      if (current === generation) state.loaded = true;
    }
  }

  function retry() {
    void loadGoods();
  }

  useProductQuotes(() => state.goodsList, loadGoods);
  watch(
    [() => props.refreshKey, () => props.data.spuIds?.join(','), layoutType],
    ([, ids], [, previous]) => loadGoods(ids === previous),
    { immediate: true },
  );
</script>

<style lang="scss" scoped>
  .goods-md-wrap {
    width: 100%;
  }

  .goods-list-box {
    width: 50%;
    box-sizing: border-box;

    .left-list {
      &:nth-last-child(1) {
        margin-bottom: 0 !important;
      }
    }

    .right-list {
      &:nth-last-child(1) {
        margin-bottom: 0 !important;
      }
    }
  }

  .goods-box {
    &:nth-last-of-type(1) {
      margin-bottom: 0 !important;
    }
  }

  .goods-md-box,
  .goods-sl-box,
  .goods-lg-box {
    position: relative;

    .cart-btn {
      flex-shrink: 0;
      z-index: 11;
      height: 50rpx;
      line-height: 1;
      padding: 0 16rpx;
      border-radius: 25rpx;
      font-size: 24rpx;
      color: #fff;
    }
  }
  .goods-sl-box .cart-btn,
  .goods-lg-box .cart-btn {
    position: absolute;
    right: 20rpx;
    bottom: 18rpx;
  }
</style>
