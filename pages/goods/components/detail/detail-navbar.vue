<!-- 商品详情：商品/评价/详情的 nav -->
<template>
  <su-fixed alway :bgStyles="{ background: '#fff' }" :val="0" noNav :opacity="!fixedTabs">
    <su-status-bar />
    <view
      class="ui-bar ss-flex ss-col-center ss-row-between"
      :class="[
        {
          'ss-p-x-20': sheep.$platform.provider !== 'alipay',
        },
      ]"
      :style="[{ height: sys_navBar - sys_statusBar + 'px' }]"
    >
      <!-- 左 -->
      <view class="icon-box ss-flex">
        <view class="icon-button icon-button-left ss-flex ss-row-center" @tap="onClickLeft">
          <text class="sicon-back" v-if="hasHistory" />
          <text class="sicon-home" v-else />
        </view>
        <view class="line"></view>
        <view class="icon-button icon-button-right ss-flex ss-row-center" @tap="onClickRight">
          <text class="sicon-more" />
        </view>
      </view>
      <!-- 中 -->
      <view class="detail-tab-card ss-flex-1" :class="{ 'fixed-tabs': fixedTabs }" :style="{ opacity: fixedTabs ? 1 : state.tabOpacityVal }">
        <view class="tab-box ss-flex ss-col-center ss-row-around">
          <view
            class="tab-item ss-flex-1 ss-flex ss-row-center ss-col-center"
            v-for="item in state.tabList"
            :key="item.value"
            @tap="onTab(item)"
          >
            <view class="tab-title" :class="state.curTab === item.value ? 'cur-tab-title' : ''">
              {{ item.label }}
            </view>
            <view v-show="state.curTab === item.value" class="tab-line"></view>
          </view>
        </view>
      </view>
      <!-- #ifdef MP -->
      <view :style="[capsuleStyle]"></view>
      <!-- #endif -->
    </view>
  </su-fixed>
  <view v-if="fixedTabs" :style="{ height: sys_navBar + 'px' }" />
</template>

<script setup>
  import { onBeforeUnmount, reactive } from 'vue';
  import { onPageScroll } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { showMenuTools } from '@/sheep/hooks/useModal';

  const sys_statusBar = sheep.$platform.device.statusBarHeight;
  const sys_navBar = sheep.$platform.navbar;
  const capsuleStyle = {
    width: sheep.$platform.capsule.width + 'px',
    height: sheep.$platform.capsule.height + 'px',
  };

  const state = reactive({
    tabOpacityVal: 0,
    curTab: 'goods',
    tabList: [
      {
        label: '商品',
        value: 'goods',
        to: 'detail-swiper-selector',
      },
      {
        label: '评价',
        value: 'comment',
        to: 'detail-comment-selector',
      },
      {
        label: '详情',
        value: 'detail',
        to: 'detail-content-selector',
      },
    ],
  });
  const emits = defineEmits(['clickLeft']);
  const props = defineProps({
    querySections: Function,
  });
  const fixedTabs = Boolean(props.querySections);
  const hasHistory = sheep.$router.hasHistory();

  function onClickLeft() {
    if (hasHistory) {
      sheep.$router.back();
    } else {
      sheep.$router.go('/pages/index/index');
    }
    emits('clickLeft');
  }

  function onClickRight() {
    showMenuTools();
  }

  let timer;
  onBeforeUnmount(() => clearTimeout(timer));
  function measureSections(tab) {
    const query = props.querySections ? props.querySections() : uni.createSelectorQuery();
    query.select('.detail-comment-selector').boundingClientRect();
    query.select('.detail-content-selector').boundingClientRect();
    query.selectViewport().scrollOffset();
    query.exec(([comment, detail, viewport]) => {
      if (!comment || !detail || !viewport) return;
      if (tab) {
        const target = tab.value === 'comment' ? comment : detail;
        uni.pageScrollTo({ scrollTop: viewport.scrollTop + target.top - sys_navBar + 1, duration: 200 });
        state.curTab = tab.value;
        return;
      }
      state.curTab = detail.top <= sys_navBar + 1 ? 'detail' : comment.top <= sys_navBar + 1 ? 'comment' : 'goods';
    });
  }

  function onTab(tab) {
    if (tab.value === 'goods') {
      uni.pageScrollTo({ scrollTop: 0, duration: 200 });
      state.curTab = 'goods';
    } else {
      measureSections(tab);
    }
  }

  onPageScroll((e) => {
    if (!props.querySections) {
      state.tabOpacityVal = e.scrollTop > sys_navBar ? 1 : e.scrollTop * 0.01;
    }
    if (timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      measureSections();
    }, 80);
  });
</script>

<style lang="scss" scoped>
  .icon-box {
    box-shadow: 0px 0px 4rpx rgba(51, 51, 51, 0.08), 0px 4rpx 6rpx 2rpx rgba(102, 102, 102, 0.12);
    border-radius: 30rpx;
    width: 134rpx;
    height: 56rpx;
    margin-left: 8rpx;
    border: 1px solid rgba(#fff, 0.4);
    .line {
      width: 2rpx;
      height: 24rpx;
      background: #e5e5e7;
    }
    .sicon-back {
      font-size: 32rpx;
      color: #000;
    }
    .sicon-home {
      font-size: 32rpx;
      color: #000;
    }
    .sicon-more {
      font-size: 32rpx;
      color: #000;
    }
    .icon-button {
      width: 67rpx;
      height: 56rpx;
      &-left:hover {
        background: rgba(0, 0, 0, 0.16);
        border-radius: 30rpx 0px 0px 30rpx;
      }
      &-right:hover {
        background: rgba(0, 0, 0, 0.16);
        border-radius: 0px 30rpx 30rpx 0px;
      }
    }
  }
  .left-box {
    position: relative;
    width: 60rpx;
    height: 60rpx;
    display: flex;
    justify-content: center;
    align-items: center;
    .circle {
      position: absolute;
      left: 0;
      top: 0;
      width: 60rpx;
      height: 60rpx;
      background: rgba(#fff, 0.6);
      border: 1rpx solid #ebebeb;
      border-radius: 50%;
      box-sizing: border-box;
      z-index: -1;
    }
  }
  .right {
    position: relative;
    width: 60rpx;
    height: 60rpx;
    display: flex;
    justify-content: center;
    align-items: center;
    .circle {
      position: absolute;
      left: 0;
      top: 0;
      width: 60rpx;
      height: 60rpx;
      background: rgba(#ffffff, 0.6);
      border: 1rpx solid #ebebeb;
      box-sizing: border-box;
      border-radius: 50%;
      z-index: -1;
    }
  }
  .detail-tab-card {
    width: 50%;
    &.fixed-tabs .tab-item .tab-line {
      width: 42rpx;
      background-color: #c32723;
    }

    .tab-item {
      height: 80rpx;
      position: relative;
      z-index: 11;

      .tab-title {
        font-size: 30rpx;
      }

      .cur-tab-title {
        font-weight: $font-weight-bold;
      }

      .tab-line {
        width: 60rpx;
        height: 6rpx;
        border-radius: 6rpx;
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
        bottom: 10rpx;
        background-color: var(--ui-BG-Main);
        z-index: 12;
      }
    }
  }
</style>
