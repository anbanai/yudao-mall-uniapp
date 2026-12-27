<!-- 装修营销组件：营销文章 -->
<template>
  <view
    class="richtext"
    :style="[
      {
        marginLeft: styles.marginLeft + 'px',
        marginRight: styles.marginRight + 'px',
        marginBottom: styles.marginBottom + 'px',
        marginTop: styles.marginTop + 'px',
        padding: styles.padding + 'px',
      },
    ]"
  >
    <mp-html :content="state.content"></mp-html>
  </view>
</template>
<script setup>
  import { reactive, watch } from 'vue';
  import ArticleApi from '@/sheep/api/promotion/article';

  const props = defineProps({
    refreshKey: Number,
    data: {
      type: Object,
      default: {},
    },
    styles: {
      type: Object,
      default() {},
    },
  });

  const state = reactive({
    content: '',
  });

  watch([() => props.data.id, () => props.refreshKey], async ([id], _, onCleanup) => {
    let current = true;
    onCleanup(() => { current = false; });
    try {
      const result = await ArticleApi.getArticle(id, undefined, { showLoading: false, showError: false });
      if (current && result?.code === 0) state.content = result.data?.content || '';
    } catch (error) {
      if (current) console.warn('[首页] 文章刷新失败', error);
    }
  }, { immediate: true });
</script>
<style lang="scss" scoped>
  // 修复 https://t.zsxq.com/8v0JG 反馈的问题，richtext height 不自适应的问题
  .richtext {
    width: 100%;
    height: auto;
  }
</style>
