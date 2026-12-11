<template>
  <view class="poster-preview" @touchmove.stop.prevent>
    <image
      v-if="painterImageUrl"
      class="poster-image"
      show-menu-by-longpress
      :src="painterImageUrl"
      mode="aspectFit"
    />
    <text v-else class="loading">海报生成中…</text>
    <view v-if="painterImageUrl" class="actions">
      <!-- #ifdef MP-WEIXIN -->
      <button class="action" @tap="sendImage">
        <image :src="friendIcon" /><text>发送给朋友</text>
      </button>
      <button class="action" @tap="saveForMoments">
        <image :src="momentsIcon" /><text>分享到朋友圈</text>
      </button>
      <button class="action" @tap="favorite">
        <image :src="favoriteIcon" /><text>收藏</text>
      </button>
      <!-- #endif -->
      <button class="action" @tap="onSavePoster">
        <image :src="saveIcon" /><text>保存图片</text>
      </button>
    </view>
    <button class="close" aria-label="关闭海报" @tap="emit('close')">
      <uni-icons type="closeempty" size="38rpx" color="#fff" />
    </button>
  </view>
  <l-painter
    ref="painter"
    pathType="url"
    @fail="onRenderFailure"
    @faill="onRenderFailure"
    :pixelRatio="1"
    hidden
  />
</template>

<script setup>
  import { onMounted, onBeforeUnmount, ref } from 'vue';
  import sheep from '@/sheep';
  import goods from './canvas-poster/poster/goods';
  import favoriteIcon from './poster-icons/favorite.png';
  import friendIcon from './poster-icons/friend.png';
  import momentsIcon from './poster-icons/moments.png';
  import saveIcon from './poster-icons/save.png';

  const props = defineProps({ shareInfo: { type: Object, required: true } });
  const emit = defineEmits(['close']);
  const painter = ref();
  const painterImageUrl = ref('');
  let active = true;
  onBeforeUnmount(() => {
    active = false;
  });

  function onRenderFailure() {
    if (!active) return;
    active = false;
    sheep.$helper.toast('海报生成失败，请稍后重试');
    emit('close');
  }

  onMounted(async () => {
    try {
      const views = await goods({ width: 772, shareInfo: props.shareInfo });
      if (!active) return;
      const drawing = painter.value;
      const rendered = await drawing.render({
        css: { width: 772, height: 1016, backgroundColor: '#ffffff' },
        views,
      });
      if (!active) return;
      if (!rendered) throw new Error('商品海报绘制失败');
      const { tempFilePath } = await new Promise((resolve, reject) => {
        drawing.canvasToTempFilePath({ success: resolve, fail: reject }).catch(reject);
      });
      if (!tempFilePath) throw new Error('商品海报导出失败');
      if (active) painterImageUrl.value = tempFilePath;
    } catch {
      onRenderFailure();
    }
  });
  // #ifdef MP-WEIXIN
  function reportFailure(err) {
    if (!err?.errMsg?.includes('cancel')) sheep.$helper.toast('操作失败，请重试');
  }
  function sendImage() {
    if (!wx.showShareImageMenu) return sheep.$helper.toast('请升级微信后发送图片');
    wx.showShareImageMenu({ path: painterImageUrl.value, fail: reportFailure });
  }
  function favorite() {
    if (!wx.addFileToFavorites) return sheep.$helper.toast('请升级微信后收藏图片');
    wx.addFileToFavorites({
      filePath: painterImageUrl.value,
      fileName: (props.shareInfo.poster.title || '商品海报') + '.png',
      fail: reportFailure,
    });
  }
  function saveForMoments() {
    uni.saveImageToPhotosAlbum({
      filePath: painterImageUrl.value,
      success: () =>
        uni.showModal({
          title: '海报已保存',
          content: '打开微信朋友圈，从相册选择这张海报即可发布。',
          showCancel: false,
        }),
      fail: reportFailure,
    });
  }
  // #endif

  // 保存海报图片
  const onSavePoster = () => {
    if (['WechatOfficialAccount', 'H5'].includes(sheep.$platform.name)) {
      sheep.$helper.toast('请长按图片保存');
      return;
    }

    // 非H5 保存到相册
    uni.saveImageToPhotosAlbum({
      filePath: painterImageUrl.value,
      success: () => {
        emit('close');
        sheep.$helper.toast('保存成功');
      },
      fail: (err) => {
        sheep.$helper.toast('保存失败');
        console.log('图片保存失败:', err);
      },
    });
  };
</script>

<style lang="scss" scoped>
  .poster-preview {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    z-index: 10078;
    background: rgba(0, 0, 0, 0.8);
  }
  .poster-image,
  .loading {
    position: absolute;
    left: 50%;
    top: 43.74%;
    transform: translate(-50%, -50%);
  }
  .poster-image {
    width: 71.5vw;
    height: 94.1vw;
    max-height: 61vh;
  }
  .loading {
    color: white;
    font-size: 26rpx;
  }
  .actions {
    position: absolute;
    left: 3%;
    right: 3%;
    bottom: 14.7%;
    display: flex;
    justify-content: space-around;
    align-items: flex-end;
  }
  .action,
  .close {
    padding: 0;
    margin: 0;
    border: 0;
    color: white;
    background: transparent;
  }
  .action::after,
  .close::after {
    border: 0;
  }
  .action {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16rpx;
  }
  .action image {
    box-sizing: border-box;
    width: 100rpx;
    height: 100rpx;
    padding: 20rpx;
    border-radius: 18rpx;
    background: #2c2c2c;
  }
  .action text {
    color: #eee;
    font-size: 18rpx;
    line-height: 1.4;
  }
  .close {
    position: absolute;
    left: 50%;
    bottom: 6.2%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58rpx;
    height: 58rpx;
    border-radius: 50%;
    background: #303030;
  }
</style>
