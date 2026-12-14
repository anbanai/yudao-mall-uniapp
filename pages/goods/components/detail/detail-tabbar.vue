<!-- 商品详情的底部导航 -->
<template>
  <su-fixed bottom placeholder bg="bg-white">
    <view class="ui-tabbar-box" :class="{ commerce: commerceNav }">
      <view class="ui-tabbar ss-flex ss-col-center ss-row-between">
        <template v-if="commerceNav">
          <view class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center" @tap="goHome">
            <text class="cicon-home-o item-icon" />
            <view class="item-title">首页</view>
          </view>
          <view class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center" @tap="goCart">
            <text class="cicon-cart-o item-icon" />
            <view class="item-title">购物车</view>
          </view>
        </template>
        <view
          v-if="collectIcon"
          class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center"
          @tap="onFavorite"
        >
          <block v-if="commerceNav">
            <uni-icons
              :type="modelValue.favorite ? 'heart-filled' : 'heart'"
              :color="modelValue.favorite ? '#c32723' : '#3a3633'"
              size="44rpx"
            />
            <view class="item-title">{{ modelValue.favorite ? '已收藏' : '收藏' }}</view>
          </block>
          <block v-else-if="modelValue.favorite">
            <image
              class="item-icon"
              :src="sheep.$url.static('/static/img/shop/goods/collect_1.gif')"
              mode="aspectFit"
            />
            <view class="item-title">已收藏</view>
          </block>
          <block v-else>
            <image
              class="item-icon"
              :src="sheep.$url.static('/static/img/shop/goods/collect_0.png')"
              mode="aspectFit"
            />
            <view class="item-title">收藏</view>
          </block>
        </view>
        <view
          v-if="serviceIcon"
          class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center"
          @tap="onChat"
        >
          <uni-icons v-if="commerceNav" type="headphones" size="44rpx" color="#3a3633" />
          <image
            v-else
            class="item-icon"
            :src="sheep.$url.static('/static/img/shop/goods/message.png')"
            mode="aspectFit"
          />
          <view class="item-title">客服</view>
        </view>
        <view
          v-if="shareIcon && !commerceNav"
          class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center"
          @tap="showShareModal"
        >
          <text class="cicon-share-line-o item-icon" />
          <view class="item-title">分享</view>
        </view>
        <slot></slot>
      </view>
    </view>
  </su-fixed>
</template>

<script setup>
  /**
   *
   * 底部导航
   *
   * @property {String} bg 			 			- 背景颜色Class
   * @property {String} ui 			 			- 自定义样式Class
   * @property {Boolean} noFixed 		 			- 是否定位
   * @property {Boolean} topRadius 		 		- 上圆角
   */
  import { ref, watch } from 'vue';
  import { sessionEpoch, isCurrentSession } from '@/sheep/helper/sessionEpoch.mjs';
  import sheep from '@/sheep';
  import { showKefuModal, showShareModal } from '@/sheep/hooks/useModal';
  import FavoriteApi from '@/sheep/api/product/favorite';


  // 接收参数
  const props = defineProps({
    modelValue: {
      type: Object,
      default() {},
    },
    bg: {
      type: String,
      default: 'bg-white',
    },
    bgStyles: {
      type: Object,
      default() {},
    },
    ui: {
      type: String,
      default: '',
    },

    noFixed: {
      type: Boolean,
      default: false,
    },
    topRadius: {
      type: Number,
      default: 0,
    },
    collectIcon: {
      type: Boolean,
      default: true,
    },
    serviceIcon: {
      type: Boolean,
      default: true,
    },
    shareIcon: {
      type: Boolean,
      default: true,
    },
    commerceNav: {
      type: Boolean,
      default: false,
    },
  });

  const savingFavorite = ref(false);
  let favoriteRead = 0;
  watch([() => props.modelValue?.id, () => sheep.$store('user').isFormalLogin, sessionEpoch],
    async ([id, loggedIn]) => {
      const read = ++favoriteRead;
      const product = props.modelValue;
      if (!product || !props.collectIcon) return;
      product.favorite = false;
      if (!id || !loggedIn) return;
      const result = await FavoriteApi.isFavoriteExists(id);
      if (read === favoriteRead && result?.code === 0) product.favorite = result.data;
    }, { immediate: true });

  function onFavorite() {
    const product = props.modelValue;
    const wanted = !product.favorite;
    return sheep.$router.requireFormalAuth(async () => {
      if (savingFavorite.value || props.modelValue !== product) return;
      savingFavorite.value = true;
      const epoch = sessionEpoch();
      ++favoriteRead;
      try {
        const result = wanted ? await FavoriteApi.createFavorite(product.id)
          : await FavoriteApi.deleteFavorite(product.id);
        if (isCurrentSession(epoch) && result?.code === 0) product.favorite = wanted;
      } finally {
        savingFavorite.value = false;
      }
    });
  }

  const onChat = () => {
    void showKefuModal({
      id: props.modelValue.id,
    }, sheep.$router);
  };

  const goHome = () => sheep.$router.go('/pages/index/index');
  const goCart = () => sheep.$router.go('/pages/index/cart');

</script>

<style lang="scss" scoped>
  .ui-tabbar-box {
    box-shadow: 0px -6px 10px 0px rgba(51, 51, 51, 0.2);
  }
  .ui-tabbar {
    display: flex;
    height: 50px;
    background: #fff;

    .detail-tabbar-item {
      width: 100rpx;

      .item-icon {
        width: 40rpx;
        height: 40rpx;
        font-size: 40rpx;
        line-height: 40rpx;
      }

      .item-title {
        font-size: 20rpx;
        font-weight: 500;
        line-height: 20rpx;
        margin-top: 12rpx;
      }
    }
  }
  .ui-tabbar-box.commerce {
    box-shadow: 0 -1px 0 rgba(36, 30, 22, 0.08);
    .ui-tabbar {
      height: 120rpx;
      color: #3a3633;
      .detail-tabbar-item {
        width: 80rpx;
        .item-title {
          font-size: 21rpx;
          line-height: 26rpx;
          margin-top: 6rpx;
        }
      }
    }
  }
</style>
