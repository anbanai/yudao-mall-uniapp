<!-- 装修图文组件：热区 -->
<template>
  <view class="hotzone-wrap">
    <template v-if="data.imgUrl && !imageFailed">
      <image
        :src="sheep.$url.cdn(data.imgUrl)"
        class="hotzone-image"
        mode="widthFix"
        @error="imageFailed = true"
      />
      <view
        v-for="(item, index) in data.list"
        :key="index"
        class="hotzone-box"
        :style="{
          top: item.top * 2 + 'rpx',
          left: item.left * 2 + 'rpx',
          width: item.width * 2 + 'rpx',
          height: item.height * 2 + 'rpx',
        }"
        @tap.stop="sheep.$router.go(item.url)"
      />
    </template>
    <view v-else class="hotzone-links">
      <button
        v-for="(item, index) in links"
        :key="index"
        class="hotzone-link ss-reset-button"
        @tap="sheep.$router.go(item.url)"
      >{{ item.name || '查看详情' }}</button>
    </view>
  </view>
</template>

<script setup>
  import { computed, ref, watch } from 'vue';
  import sheep from '@/sheep';

  const props = defineProps({
    data: { type: Object, default: () => ({}) },
    styles: { type: Object, default: () => ({}) },
  });
  const imageFailed = ref(false);
  const links = computed(() => (props.data.list || []).filter((item) => item.url));
  watch(() => props.data.imgUrl, () => { imageFailed.value = false; });
</script>

<style lang="scss" scoped>
  .hotzone-wrap { position: relative; }
  .hotzone-image { display: block; width: 100%; }
  .hotzone-box { position: absolute; }
  .hotzone-links { display: flex; flex-wrap: wrap; }
  .hotzone-link { flex: 1; min-height: 80rpx; font-size: 26rpx; }
</style>
