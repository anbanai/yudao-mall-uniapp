<!-- 装修营销组件：优惠券  -->
<template>
  <s-block v-if="couponList.length || newcomerCoupons.length" :styles="wrapBlock ? blockStyles : undefined">
    <scroll-view v-if="couponList.length" scroll-x scroll-anchoring>
      <view class="coupon-row">
        <view
          v-for="(item, index) in couponList"
          :key="item.id"
          class="coupon-item"
          :class="{ 'artwork-pending': !loadedImages.has(artwork(item.id)) }"
          :style="{ width: couponWidth, marginLeft: index ? spacing + 'px' : 0 }"
          @tap="goCouponDetail(item)"
        >
          <image
            :key="artwork(item.id)"
            :src="artwork(item.id)"
            class="coupon-image"
            mode="widthFix"
            @load="loadedImages.add(artwork(item.id))"
            @error="failedImages.add(artwork(item.id))"
          />
          <button
            v-if="loadedImages.has(artwork(item.id))"
            class="newcomer-button"
            :class="{ 'vertical-button': columns === 2 }"
            :style="btnStyles"
            @tap.stop="onCouponAction(item)"
          >
            {{ isClaimedCoupon(item) ? '去使用' : '立即领取' }}
          </button>
        </view>
      </view>
    </scroll-view>
    <view
      v-for="item in newcomerCoupons"
      :key="item.templateId"
      class="newcomer-coupon" @tap="onNewcomerAction(item)"
      :class="{ 'artwork-pending': !loadedImages.has(artwork(item.templateId)) }"
    >
      <image
        :key="artwork(item.templateId)"
        :src="artwork(item.templateId)"
        class="coupon-image"
        mode="widthFix"
        @load="loadedImages.add(artwork(item.templateId))"
        @error="failedImages.add(artwork(item.templateId))"
      />
      <text
        v-if="loadedImages.has(artwork(item.templateId)) && item.reasonCode === 'REGISTER_AUTO_ISSUE'"
        class="registration-coupon-note"
      >注册即送，无需领取</text>
      <button
        v-else-if="loadedImages.has(artwork(item.templateId))"
        class="newcomer-button"
        :style="btnStyles"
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
  import { applyOrdinaryCouponClaimResult } from '@/sheep/helper/couponClaim.mjs';
  import { reactive, ref, watch, computed, onUnmounted } from 'vue';
  import { couponArtwork } from './artwork.mjs';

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
  const spacing = computed(() => props.data.space || 0);
  const couponWidth = computed(() =>
    `calc(${100 / columns.value}% - ${spacing.value * (columns.value - 1) / columns.value}px)`);
  const loadedImages = reactive(new Set());
  const failedImages = reactive(new Set());
  const hasNewcomerBackground = computed(() => props.newcomerOnly && props.styles.bgType === 'img');
  const blockStyles = computed(() => hasNewcomerBackground.value
    ? { ...props.styles, bgType: 'color', bgColor: 'transparent' }
    : props.styles);
  const btnStyles = computed(() => ({
    background: props.data.button ? props.data.button.bgColor || 'transparent' : '#b64b35',
    color: props.data.button?.color || '#fff',
  }));
  const ordinaryTemplates = ref([]);
  const newcomerTemplates = ref([]);
  const couponList = computed(() => ordinaryTemplates.value.filter((item) => hasArtwork(item.id)));
  const newcomerCoupons = computed(() =>
    newcomerTemplates.value.filter((item) => hasArtwork(item.templateId)));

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
    if (item.useUrl) {
      sheep.$router.go(item.useUrl);
      return;
    }
    sheep.$router.go('/pages/coupon/list', { templateId: item.templateId || item.id, type: 'unused' });
  }

  function artwork(id) {
    const src = couponArtwork(id, props.data, props.styles, props.newcomerOnly);
    return src ? sheep.$url.cdn(src) : '';
  }

  function hasArtwork(id) {
    const src = artwork(id);
    return src && !failedImages.has(src);
  }

  function goCouponDetail(item) {
    sheep.$router.go('/pages/coupon/detail', { id: item.id });
  }

  function onCouponAction(item) {
    if (isClaimedCoupon(item)) {
      goToCouponUse(item);
      return;
    }
    return onGetCoupon(item.id, item);
  }

  function onNewcomerAction(item) {
    if (item.reasonCode === 'REGISTER_AUTO_ISSUE') return;
    if (item.claimed) {
      goToCouponUse(item);
      return;
    }
    if (!item.canTake && item.reasonCode !== 'LOGIN_REQUIRED') {
      uni.showToast({ title: item.reason || '暂不可领取', icon: 'none' });
      return;
    }
    return item.newcomerOnly === false
      ? onGetCoupon(item.templateId, item)
      : claimNewcomer(item);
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
      const { code, msg, data: canTakeAgain } = await CouponApi.takeCoupon(id);
      if (code !== 0) {
        uni.showToast({ title: msg || '领取失败', icon: 'none' });
        return;
      }
      applyOrdinaryCouponClaimResult(item, canTakeAgain === true);
      await refreshAfterClaim();
    });
  }
  const templateIds = computed(() => {
    const ids = props.newcomerOnly ? [props.data.templateId] : props.data.couponIds || [];
    return ids.filter((id) => id && artwork(id));
  });

  async function getCouponTemplateList() {
    const request = ++latestRequest;
    const epoch = sessionEpoch();
    const current = () => tenantReady.value && request === latestRequest && isCurrentSession(epoch);
    const ids = templateIds.value;
    const selectedIds = new Set(ids.map(String));
    newcomerTemplates.value = tenantReady.value && epoch === displayedEpoch
      ? newcomerTemplates.value.filter((item) => item.claimed && selectedIds.has(String(item.templateId)))
      : [];
    displayedEpoch = epoch;
    ordinaryTemplates.value = [];
    if (!tenantReady.value || !ids.length) return;
    try {
      let newcomerIds = ids;
      let listedIds;
      const hasToken = Boolean(uni.getStorageSync('token'));
      if (!props.newcomerOnly) {
        const result = await CouponApi.getCouponTemplateListByIds(ids.join(','), false);
        if (!current() || result?.code !== 0) return;
        const templates = result.data || [];
        ordinaryTemplates.value = templates.filter((item) =>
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
        newcomerZone: props.newcomerOnly,
      });
      if (current()) {
        newcomerTemplates.value = visible.filter((item) =>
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
  .coupon-row {
    display: flex;
    align-items: center;
  }
  .coupon-item,
  .newcomer-coupon {
    position: relative;
    flex: none;
  }
  .coupon-image {
    display: block;
    width: 100%;
    height: auto;
  }
  .artwork-pending {
    visibility: hidden;
  }
  .registration-coupon-note {
    display: block;
    padding: 8px 12px;
    color: #5c4023;
    background: #fff6e5;
    font-size: 13px;
    text-align: center;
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
  .newcomer-coupon .newcomer-button {
    right: 5%;
    max-width: 20%;
    box-sizing: border-box;
    padding: 0;
    width: 132rpx;
    white-space: nowrap;
  }
  .newcomer-button.vertical-button {
    width: 50rpx;
    height: 140rpx;
    max-height: 100%;
    padding: 0;
    font-size: 24rpx;
    line-height: 1.2;
    writing-mode: vertical-lr;
    align-items: center;
    justify-content: center;
    display: flex;
  }
  .newcomer-button::after { border: 0; }
  .newcomer-button[disabled] { opacity: .55; }
</style>
