<!-- 装修商品组件：【积分商城】商品卡片 -->
<template>
  <!-- 商品卡片 -->
  <view>
    <button v-if="state.loadFailed" class="ss-reset-button" @tap="retry++">积分商品加载失败，点击重试</button>
    <!-- 布局1. 单列大图（上图，下内容）-->
    <view
      v-if="layoutType === LayoutTypeEnum.ONE_COL_BIG_IMG && state.spuList.length"
      class="goods-sl-box"
    >
      <view
        class="goods-box"
        v-for="item in state.spuList"
        :key="item.activityId"
        :style="[{ marginBottom: data.space * 2 + 'rpx' }]"
      >
        <s-goods-column
          class=""
          size="sl"
          :goodsFields="data.fields"
          :tagStyle="data.badge"
          :data="item"
          :titleColor="data.fields.name?.color"
          :subTitleColor="data.fields.introduction.color"
          :topRadius="data.borderRadiusTop"
          :bottomRadius="data.borderRadiusBottom"
          @click="sheep.$router.go('/pages/goods/point', { id: item.activityId })"
        >
          <!-- 购买按钮 -->
          <template v-slot:cart>
            <button class="ss-reset-button cart-btn" :style="[buyStyle]">
              {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
            </button>
          </template>
        </s-goods-column>
      </view>
    </view>

    <!-- 布局2. 单列小图（左图，右内容） -->
    <view
      v-if="layoutType === LayoutTypeEnum.ONE_COL_SMALL_IMG && state.spuList.length"
      class="goods-lg-box"
    >
      <view
        class="goods-box"
        :style="[{ marginBottom: data.space + 'px' }]"
        v-for="item in state.spuList"
        :key="item.activityId"
      >
        <s-goods-column
          class="goods-card"
          size="lg"
          :goodsFields="data.fields"
          :data="item"
          :tagStyle="data.badge"
          :titleColor="data.fields.name?.color"
          :subTitleColor="data.fields.introduction.color"
          :topRadius="data.borderRadiusTop"
          :bottomRadius="data.borderRadiusBottom"
          @click="sheep.$router.go('/pages/goods/point', { id: item.activityId })"
        >
          <!-- 购买按钮 -->
          <template v-slot:cart>
            <button class="ss-reset-button cart-btn" :style="[buyStyle]">
              {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
            </button>
          </template>
        </s-goods-column>
      </view>
    </view>

    <!-- 布局3. 双列（每一列：上图，下内容）-->
    <view
      v-if="layoutType === LayoutTypeEnum.TWO_COL && state.spuList.length"
      class="goods-md-wrap ss-flex ss-flex-wrap ss-col-top"
    >
      <view class="goods-list-box">
        <view
          class="left-list"
          :style="[{ paddingRight: data.space + 'rpx', marginBottom: data.space + 'rpx' }]"
          v-for="item in state.leftSpuList"
          :key="item.activityId"
        >
          <s-goods-column
            class="goods-md-box goods-md-box--point"
            variant="point"
            size="md"
            :goodsFields="data.fields"
            :tagStyle="data.badge"
            :data="item"
            :titleColor="data.fields.name?.color"
            :subTitleColor="data.fields.introduction.color"
            :topRadius="data.borderRadiusTop"
            :bottomRadius="data.borderRadiusBottom"
            :titleWidth="330 - marginLeft - marginRight"
            @click="sheep.$router.go('/pages/goods/point', { id: item.activityId })"
            @getHeight="calculateGoodsColumn($event, 'left')"
          >
            <!-- 购买按钮 -->
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
              </button>
            </template>
          </s-goods-column>
        </view>
      </view>
      <view class="goods-list-box">
        <view
          class="right-list"
          :style="[{ paddingLeft: data.space + 'rpx', marginBottom: data.space + 'rpx' }]"
          v-for="item in state.rightSpuList"
          :key="item.activityId"
        >
          <s-goods-column
            class="goods-md-box goods-md-box--point"
            variant="point"
            size="md"
            :goodsFields="data.fields"
            :tagStyle="data.badge"
            :data="item"
            :titleColor="data.fields.name?.color"
            :subTitleColor="data.fields.introduction.color"
            :topRadius="data.borderRadiusTop"
            :bottomRadius="data.borderRadiusBottom"
            :titleWidth="330 - marginLeft - marginRight"
            @click="sheep.$router.go('/pages/goods/point', { id: item.activityId })"
            @getHeight="calculateGoodsColumn($event, 'right')"
          >
            <!-- 购买按钮 -->
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
              </button>
            </template>
          </s-goods-column>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
  /**
   * 商品卡片
   */
  import { computed, reactive, ref, watch } from 'vue';
  import sheep from '@/sheep';
  import SpuApi from '@/sheep/api/product/spu';
  import PointApi from '@/sheep/api/promotion/point';
  import { tenantReady } from '@/sheep/store/app';
  import { PromotionActivityTypeEnum } from '@/sheep/helper/const';
  import { mergePointActivitiesWithSpus } from './point-block.mjs';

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
    loadFailed: false,
    spuList: [],
    leftSpuList: [],
    rightSpuList: [],
  });
  const props = defineProps({
    data: {
      type: Object,
      default() {},
    },
    styles: {
      type: Object,
      default() {},
    },
  });

  const layoutType = computed(() => props.data.layoutType);
  const btnBuy = computed(() => props.data.btnBuy || {});
  const marginLeft = computed(() => props.styles?.marginLeft || 0);
  const marginRight = computed(() => props.styles?.marginRight || 0);

  // 购买按钮样式
  const buyStyle = computed(() => {
    if (btnBuy.value.type === 'text') {
      // 文字按钮：线性渐变背景颜色
      return {
        background: `linear-gradient(to right, ${btnBuy.value.bgBeginColor}, ${btnBuy.value.bgEndColor})`,
      };
    }
    if (btnBuy.value.type === 'img') {
      // 图片按钮
      return {
        width: '54rpx',
        height: '54rpx',
        background: `url(${sheep.$url.cdn(btnBuy.value.imgUrl)}) no-repeat`,
        backgroundSize: '100% 100%',
      };
    }
  });

  //region 商品瀑布流布局
  // 下一个要处理的商品索引
  let count = 0;
  // 左列的高度
  let leftHeight = 0;
  // 右列的高度
  let rightHeight = 0;

  /**
   * 计算商品在左列还是右列
   * @param height 商品的高度
   * @param where 添加到哪一列
   */
  function calculateGoodsColumn(height = 0, where = 'left') {
    // 处理完
    if (!state.spuList[count]) return;
    // 增加列的高度
    if (where === 'left') leftHeight += height;
    if (where === 'right') rightHeight += height;
    // 添加到矮的一列
    if (leftHeight <= rightHeight) {
      state.leftSpuList.push(state.spuList[count]);
    } else {
      state.rightSpuList.push(state.spuList[count]);
    }
    // 计数
    count++;
  }

  //endregion

  async function getActivityCards(activities) {
    if (!activities.length) return [];
    const ids = activities.map((activity) => activity.spuId).join(',');
    const { code, data, msg } = await SpuApi.getSpuListByIds(ids);
    if (code !== 0) throw new Error(msg || '积分商品加载失败');
    return mergePointActivitiesWithSpus(activities, data, PromotionActivityTypeEnum.POINT.type);
  }

  const retry = ref(0);
  const allEnabled = computed(() => props.data?.sourceType === 'all');
  const activityIds = computed(() => Array.isArray(props.data?.activityIds) ? props.data.activityIds.join(',') : '');
  watch([tenantReady, allEnabled, activityIds, layoutType, retry], async ([ready, all, ids, layout], _, onCleanup) => {
    let current = true;
    onCleanup(() => { current = false; });
    state.loadFailed = false;
    state.spuList = [];
    state.leftSpuList = [];
    state.rightSpuList = [];
    count = 0;
    leftHeight = 0;
    rightHeight = 0;
    if (!ready || (!all && !ids)) return;
    try {
      if (all) {
        const pageSize = 50;
        const cards = [];
        for (let pageNo = 1; ; pageNo++) {
          const { code, data, msg } = await PointApi.getPointActivityPage({ pageNo, pageSize });
          if (!current) return;
          if (code !== 0) throw new Error(msg || '积分活动加载失败');
          const pageCards = await getActivityCards(data.list);
          cards.push(...pageCards);
          if (!current) return;
          if (pageNo * pageSize >= data.total) break;
        }
        state.spuList = cards;
      } else {
        const { code, data, msg } = await PointApi.getPointActivityListByIds(ids);
        if (!current) return;
        if (code !== 0) throw new Error(msg || '积分活动加载失败');
        const cards = await getActivityCards(data);
        if (!current) return;
        state.spuList = cards;
      }

      // 只有双列布局时需要
      if (layout === LayoutTypeEnum.TWO_COL) {
        // 分列
        calculateGoodsColumn();
      }
    } catch (error) {
      if (!current) return;
      state.loadFailed = true;
      console.error('加载积分商城装修组件失败', error);
    }
  }, { immediate: true });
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
      z-index: 11;
      height: 50rpx;
      line-height: 50rpx;
      padding: 0 20rpx;
      border-radius: 25rpx;
      font-size: 24rpx;
      color: #fff;
    }
  }

  .goods-md-box:not(.goods-md-box--point),
  .goods-sl-box,
  .goods-lg-box {
    .cart-btn {
      position: absolute;
      bottom: 18rpx;
      right: 20rpx;
      z-index: 11;
      height: 50rpx;
      line-height: 50rpx;
      padding: 0 20rpx;
      border-radius: 25rpx;
      font-size: 24rpx;
      color: #fff;
    }
  }
</style>
