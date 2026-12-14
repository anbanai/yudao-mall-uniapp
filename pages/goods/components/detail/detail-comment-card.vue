<!-- 商品评论的卡片 -->
<template>
  <view class="detail-comment-card bg-white" :class="{ wide: fullWidth }">
    <view class="card-header ss-flex ss-col-center ss-row-between ss-p-b-30">
      <view class="ss-flex ss-col-center">
        <view v-if="!fullWidth" class="line"></view>
        <view class="title ss-m-r-10" :class="{ 'ss-m-l-20': !fullWidth }">{{ fullWidth ? '商品评价' : '评价' }}</view>
        <view v-if="!fullWidth || state.total" class="des">({{ state.total }})</view>
      </view>
      <view
        class="ss-flex ss-col-center"
        @tap="sheep.$router.go('/pages/goods/comment/list', { id: goodsId })"
        v-if="state.commentList.length > 0"
      >
        <button class="ss-reset-button more-btn">查看全部</button>
        <text class="cicon-forward" />
      </view>
      <text v-else-if="fullWidth" class="des">暂无评价</text>
    </view>
    <!-- 评论列表 -->
    <view class="card-content">
      <view class="comment-box ss-p-y-30" v-for="item in state.commentList" :key="item.id">
        <comment-item :item="item" />
      </view>
      <s-empty
        v-if="!fullWidth && state.commentList.length === 0"
        paddingTop="0"
        icon="/static/comment-empty.png"
        text="期待您的第一个评价"
      />
    </view>
  </view>
</template>

<script setup>
  import { reactive, watch } from 'vue';
  import sheep from '@/sheep';
  import CommentApi from '@/sheep/api/product/comment';
  import commentItem from './comment-item.vue';

  const props = defineProps({
    fullWidth: Boolean,
    refreshKey: { type: Number, default: 0 },
    goodsId: {
      type: [Number, String],
      default: 0,
    },
  });
  const emit = defineEmits(['rating-change']);

  const state = reactive({
    commentList: [], // 评论列表，只展示最近的 3 条
    total: 0, // 总评论数
  });

  watch([() => props.goodsId, () => props.refreshKey], async ([id], _, onCleanup) => {
    emit('rating-change', null);
    if (!id) {
      state.commentList = [];
      state.total = 0;
      return;
    }
    let active = true;
    onCleanup(() => { active = false; });
    const [result, rateResult] = await Promise.all([
      CommentApi.getCommentPage(id, 1, 3, 0),
      CommentApi.getCommentRate(id).catch(() => null),
    ]);
    if (active && rateResult?.code === 0) {
      emit('rating-change', rateResult.data?.goodCommentRate);
    }
    if (active && result?.code === 0) {
      state.commentList = result.data.list;
      state.total = result.data.total;
    }
  }, { immediate: true });
</script>

<style lang="scss" scoped>
  .detail-comment-card {
    margin: 0 20rpx 20rpx 20rpx;
    padding: 20rpx 20rpx 0 20rpx;
    &.wide {
      margin: 0 0 16rpx;
      padding: 30rpx 34rpx 0;
    }
    .card-header {
      .line {
        width: 6rpx;
        height: 30rpx;
        background: linear-gradient(180deg, var(--ui-BG-Main) 0%, var(--ui-BG-Main-gradient) 100%);
        border-radius: 3rpx;
      }

      .title {
        font-size: 30rpx;
        font-weight: bold;
        line-height: normal;
      }

      .des {
        font-size: 24rpx;
        color: $dark-9;
      }

      .more-btn {
        font-size: 24rpx;
        color: var(--ui-BG-Main);
        line-height: normal;
      }

      .cicon-forward {
        font-size: 24rpx;
        line-height: normal;
        color: $dark-9;
        margin-top: 4rpx;
      }

    }
  }

  .comment-box {
    border-bottom: 2rpx solid #eeeeee;
    &:last-child {
      border: none;
    }
  }
</style>
