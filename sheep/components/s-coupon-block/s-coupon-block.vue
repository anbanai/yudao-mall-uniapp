<!-- 装修营销组件：优惠券  -->
<template>
  <s-block v-if="couponList.length || newcomerCoupons.length" :styles="wrapBlock ? blockStyles : undefined">
    <scroll-view
      v-if="couponList.length"
      class="scroll-box"
      scroll-x
      scroll-anchoring
      :style="[bgStyle, { marginLeft: `${data.space || 0}px` }]"
    >
      <view
        class="coupon-box ss-flex"
        :style="couponList.length === 2 ? couponBoxStyleTwo : couponBoxStyleNormal"
      >
        <view
          class="coupon-item"
          :style="[couponBg, { marginLeft: `${data.space || 0}px` }]"
          v-for="(item, index) in couponList"
          :key="index"
        >
          <su-coupon
            :size="SIZE_LIST[columns - 1]"
            :textColor="data.textColor"
            background=""
            :couponId="item.id"
            :title="formatCouponTitle(item)"
            :type="formatCouponDiscountType(item)"
            :value="formatCouponDiscountValue(item)"
            :sellBy="formatValidityType(item)"
            :surplus="item.totalCount === -1 ? -1 : item.totalCount - item.takeCount"
          >
            <template v-slot:btn>
              <!-- 两列时，领取按钮坚排 -->
              <button
                v-if="columns === 2"
                @click.stop="onCouponAction(item)"
                class="ss-reset-button card-btn vertical"
                :style="[btnStyles]"
              >
                <view class="btn-text">{{ isClaimedCoupon(item) ? '去使用' : '立即领取' }}</view>
              </button>
              <button
                v-else
                class="ss-reset-button card-btn"
                :style="[btnStyles]"
                @click.stop="onCouponAction(item)"
              >
                {{ isClaimedCoupon(item) ? '去使用' : '立即领取' }}
              </button>
            </template>
          </su-coupon>
        </view>
      </view>
    </scroll-view>
    <view v-for="item in newcomerCoupons" :key="item.templateId" class="newcomer-coupon" @tap="onNewcomerAction(item)" :class="{ 'without-image': !newcomerImage }">
      <image v-if="newcomerImage" :src="newcomerImage" class="newcomer-image" mode="widthFix" />
      <button
        class="newcomer-button"
        :style="data.button ? { ...btnStyles, background: data.button.bgColor || 'transparent' } : undefined"
        :disabled="claimingId === item.templateId"
        @tap.stop="onNewcomerAction(item)"
      >
        {{ item.claimed ? '去使用' : '立即领取' }}
      </button>
    </view>
  </s-block>
</template>

<script setup>
  import sheep from '@/sheep';
  import CouponApi from '@/sheep/api/promotion/coupon';
  import { tenantReady } from '@/sheep/store/app';
  import { sessionEpoch, isCurrentSession } from '@/sheep/helper/sessionEpoch.mjs';
  import { getVisibleNewcomerCoupons } from '@/sheep/helper/newcomerCoupons.mjs';
  import { ref, watch, computed, onUnmounted } from 'vue';
  import { CouponTemplateValidityTypeEnum, PromotionDiscountTypeEnum } from '@/sheep/helper/const';
  import { floatToFixed2, formatDate } from '@/sheep/helper/utils';
  import { formatDiscountPercent } from '@/sheep/hooks/useGoods';

  const props = defineProps({
    newcomerOnly: Boolean,
    wrapBlock: Boolean,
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
  const emit = defineEmits(['eligibility-change']);
  const columns = computed(() => props.data.columns || 1);
  const SIZE_LIST = ['lg', 'md', 'xs'];
  const couponBg = computed(() => ({
    background: `url(${sheep.$url.cdn(props.data.bgImg)}) no-repeat top center / 100% 100%`,
  }));
  const hasNewcomerBackground = computed(() => props.newcomerOnly && props.styles.bgType === 'img');
  const newcomerImage = computed(() => {
    const src = hasNewcomerBackground.value ? props.styles.bgImg : props.data.bgImg;
    return src ? sheep.$url.cdn(src) : '';
  });
  const blockStyles = computed(() => hasNewcomerBackground.value
    ? { ...props.styles, bgType: 'color', bgColor: 'transparent' }
    : props.styles);
  const btnStyles = computed(() => ({
    background: props.data.button?.bgColor,
    color: props.data.button?.color,
  }));
  // 两列优惠券时的排版方式
  const couponBoxStyleNormal = {
    display: 'flex',
    'justify-content': 'space-between',
  };
  // 非两列优惠券时的排版方式
  const couponBoxStyleTwo = {
    display: 'flex',
    'justify-content': 'space-around',
  };
  // 设置背景样式
  const bgStyle = computed(() => {
    // 直接从 props.styles 解构
    const { bgType, bgImg, bgColor } = props.styles;

    // 根据 bgType 返回相应的样式
    return {
      background: bgType === 'img' ? `url(${bgImg}) no-repeat top center / 100% 100%` : bgColor,
    };
  });
  // 格式化【折扣类型】
  const formatCouponDiscountType = (coupon) => {
    if (coupon.discountType === PromotionDiscountTypeEnum.PRICE.type) {
      return 'reduce';
    }
    if (coupon.discountType === PromotionDiscountTypeEnum.PERCENT.type) {
      return 'percent';
    }
    return `未知【${coupon.discountType}】`;
  };

  // 格式化【折扣】
  const formatCouponDiscountValue = (coupon) => {
    if (coupon.discountType === PromotionDiscountTypeEnum.PRICE.type) {
      return floatToFixed2(coupon.discountPrice);
    }
    if (coupon.discountType === PromotionDiscountTypeEnum.PERCENT.type) {
      return formatDiscountPercent(coupon.discountPercent);
    }
    return `未知【${coupon.discountType}】`;
  };

  // 格式化【有效期限】
  const formatValidityType = (row) => {
    if (row.validityType === CouponTemplateValidityTypeEnum.DATE.type) {
      return `${formatDate(row.validStartTime)} 至 ${formatDate(row.validEndTime)}`;
    }
    if (row.validityType === CouponTemplateValidityTypeEnum.TERM.type) {
      return `领取后第 ${row.fixedStartTerm} - ${row.fixedEndTerm} 天内可用`;
    }
    return '未知【' + row.validityType + '】';
  };

  // 格式化【优惠券标题】
  const formatCouponTitle = (coupon) => {
    return `满${floatToFixed2(coupon.usePrice)}元${
      coupon.discountType === PromotionDiscountTypeEnum.PRICE.type
        ? ',减' + floatToFixed2(coupon.discountPrice) + '元'
        : ',打' + formatDiscountPercent(coupon.discountPercent) + '折'
    }`;
  };

  const couponList = ref([]);
  const newcomerCoupons = ref([]);
  let latestRequest = 0;
  let displayedEpoch;
  const claimingId = ref(null);

  function refreshAfterClaim() {
    if (props.refreshKey === undefined) return getCouponTemplateList();
    emit('eligibility-change');
  }

  function isClaimedCoupon(item) {
    return item.claimed === true || (
      item.canTake === false && ['ALREADY_TAKEN', 'TAKE_LIMIT_REACHED'].includes(item.reasonCode)
    );
  }

  function goToCouponUse(item) {
    sheep.$router.go(item.useUrl || '/pages/index/category');
  }
  function onCouponAction(item) {
    if (isClaimedCoupon(item)) {
      goToCouponUse(item);
      return;
    }
    return onGetCoupon(item.id, item);
  }

  function onNewcomerAction(item) {
    if (item.claimed) {
      goToCouponUse(item);
      return;
    }
    if (!item.canTake && item.reasonCode !== 'LOGIN_REQUIRED') {
      uni.showToast({ title: item.reason || '暂不可领取', icon: 'none' });
      return;
    }
    return claimNewcomer(item);
  }

  async function claimNewcomer(item) {
    return sheep.$router.requireFormalAuth(async () => {
      if (claimingId.value) return;
      claimingId.value = item.templateId;
      try {
        const result = await CouponApi.takeNewcomerCoupon(item.templateId);
        if (result?.code === 0) {
          const claimed = result.data?.reasonCode === 'CLAIMED';
          if (claimed || result.data?.reasonCode === 'ALREADY_TAKEN') {
            item.claimed = true;
            item.canTake = false;
          }
          uni.showToast({
            title: claimed ? '领取成功' : result.data?.reason || '暂不可领取',
            icon: claimed ? 'success' : 'none',
          });
          await refreshAfterClaim();
        } else if (result?.data?.reason) {
          uni.showToast({ title: result.data.reason, icon: 'none' });
        }
      } finally {
        claimingId.value = null;
      }
    });
  }

  // 立即领取优惠券
  async function onGetCoupon(id, item) {
    await sheep.$router.requireFormalAuth(async () => {
      const { code, msg } = await CouponApi.takeCoupon(id);
      if (code !== 0) {
        uni.showToast({ title: msg || '领取失败', icon: 'none' });
        return;
      }
      item.claimed = true;
      item.canTake = false;
      item.reasonCode = 'TAKE_LIMIT_REACHED';
      await refreshAfterClaim();
    });
  }
  const templateIds = computed(() => props.newcomerOnly
    ? [props.data.templateId].filter(Boolean)
    : props.data.couponIds || []);

  async function getCouponTemplateList() {
    const request = ++latestRequest;
    const epoch = sessionEpoch();
    const current = () => tenantReady.value && request === latestRequest && isCurrentSession(epoch);
    const ids = templateIds.value;
    const selectedIds = new Set(ids.map(String));
    newcomerCoupons.value = tenantReady.value && epoch === displayedEpoch
      ? newcomerCoupons.value.filter((item) => item.claimed && selectedIds.has(String(item.templateId)))
      : [];
    displayedEpoch = epoch;
    couponList.value = [];
    if (!tenantReady.value || !ids.length) return;
    try {
      let newcomerIds = ids;
      let listedIds;
      const hasToken = Boolean(uni.getStorageSync('token'));
      if (!props.newcomerOnly) {
        const result = await CouponApi.getCouponTemplateListByIds(ids.join(','), false);
        if (!current() || result?.code !== 0) return;
        const templates = result.data || [];
        couponList.value = templates.filter((item) =>
          item.newcomerOnly !== true && (item.canTake !== false || isClaimedCoupon(item)));
        listedIds = new Set(templates.map((item) => String(item.id)));
        newcomerIds = templates.filter((item) => item.newcomerOnly === true).map((item) => item.id);
        // 售罄模板会从可领列表移除，会员仍可使用先前领取的新人券。
        if (hasToken) newcomerIds.push(...ids.filter((id) => !listedIds.has(String(id))));
      }
      const visible = await getVisibleNewcomerCoupons(newcomerIds, {
        api: CouponApi,
        hasToken,
        weixin: sheep.$platform.name === 'WechatMiniProgram',
        getCode: async () => (await uni.login({ provider: 'weixin' })).code,
        current,
        epoch,
        refreshKey: props.refreshKey,
      });
      if (current()) {
        newcomerCoupons.value = visible.filter((item) =>
          !listedIds || listedIds.has(String(item.templateId)) || item.claimed);
      }
    } catch (error) {
      if (current()) console.warn('[首页新人券] 无法确认展示资格', error);
    }
  }

  watch([tenantReady, templateIds, sessionEpoch, () => props.refreshKey], getCouponTemplateList, { immediate: true });
  onUnmounted(() => { latestRequest += 1; });
</script>

<style lang="scss" scoped>
  .card-btn {
    width: 140rpx;
    height: 50rpx;
    border-radius: 25rpx;
    font-size: 24rpx;
    line-height: 50rpx;

    &.vertical {
      width: 50rpx;
      height: 140rpx;
      margin: auto 20rpx auto 0;

      .btn-text {
        font-size: 24rpx;
        text-align: center;
        writing-mode: vertical-lr;
      }
    }
  }

  .coupon-item {
    &:nth-of-type(1) {
      margin-left: 0 !important;
    }
  }

  .newcomer-coupon {
    position: relative;
    &.without-image { min-height: 80rpx; }
  }
  .newcomer-image {
    display: block;
    width: 100%;
    height: auto;
  }
  .newcomer-button {
    position: absolute;
    top: 50%;
    right: 16rpx;
    transform: translateY(-50%);
    margin: 0;
    padding: 0 22rpx;
    line-height: 58rpx;
    border-radius: 5rpx;
    background: #b64b35;
    color: #fff;
    font-size: 22rpx;
  }
  .newcomer-button::after { border: 0; }
  .newcomer-button[disabled] { opacity: .55; }
</style>
