<!-- 页面 -->
<template>
  <view class="ss-goods-wrap">
    <!-- xs卡片：横向紧凑型，一行放两个，图片左内容右边  -->
    <view
      v-if="size === 'xs'"
      :class="['xs-goods-card', variant && `goods-card--${variant}`, 'ss-flex', 'ss-col-stretch']"
      :style="[elStyles]"
      @tap="onClick"
    >
      <view v-if="tagStyle.show" class="tag-icon-box">
        <image
          class="tag-icon"
          :src="sheep.$url.cdn(tagStyle.src || tagStyle.imgUrl)"
          lazy-load
        ></image>
      </view>
      <view class="xs-img-box">
        <image class="goods-img" :src="goodsImage" mode="aspectFit" lazy-load />
        <view v-if="soldOut" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>
      <view
        v-if="goodsFields.title?.show || goodsFields.name?.show || goodsFields.price?.show"
        class="xs-goods-content ss-flex-col ss-row-around"
      >
        <view class="goods-title-line">
          <view v-if="preSaleDeliveryLabel" class="pre-sale-delivery">{{
            preSaleDeliveryLabel
          }}</view>
          <view
            v-if="goodsFields.title?.show || goodsFields.name?.show"
            class="xs-goods-title ss-line-1"
            :style="[{ color: titleColor, width: titleWidth ? titleWidth + 'rpx' : '' }]"
          >
            {{ data.title || data.name }}
          </view>
        </view>
        <view v-if="data.merchantName" class="merchant-name ss-font-20 ss-line-1">
          {{ data.merchantName }}
        </view>
        <!-- 活动信息 -->
        <view class="iconBox" v-if="discountText || data.rewardActivity">
          <view class="card" v-if="discountText">{{ discountText }}</view>
          <view
            class="card2"
            v-for="item in getRewardActivityRuleItemDescriptions(data.rewardActivity).slice(0, 1)"
            :key="item"
          >
            {{ item }}
          </view>
        </view>
        <view
          v-if="goodsFields.price?.show"
          class="xs-goods-price font-OPPOSANS"
          :style="[{ color: goodsFields.price.color }]"
        >
          <!-- 活动价格 -->
          <view
            class="ss-flex"
            v-if="data.activityType && data.activityType === PromotionActivityTypeEnum.POINT.type"
          >
            <image
              :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
              class="point-img"
            ></image>
            <text class="point-text ss-m-r-16">
              {{ data.point }}
              {{
                !data.pointPrice || data.pointPrice === 0
                  ? ''
                  : `+${priceUnit}${fen2yuan(data.pointPrice)}`
              }}
            </text>
          </view>
          <template v-else>
            <text class="price-unit ss-font-24">{{ priceUnit }}</text>
            <text v-if="data.promotionPrice > 0 && data.promotionType !== 6">{{
              fen2yuan(data.promotionPrice)
            }}</text>
            <text v-else>
              {{ isArray(data.price) ? fen2yuan(data.price[0]) : fen2yuan(data.price) }}
            </text>
            <view
              v-if="(data.promotionPrice > 0 && data.promotionType === 6) || data.memberPrice > 0"
              class="member-price-note"
            >
              会员价
              {{
                priceUnit +
                fen2yuan(
                  data.promotionPrice > 0 && data.promotionType === 6
                    ? data.promotionPrice
                    : data.memberPrice,
                )
              }}
            </view>
          </template>
          <view
            v-if="shouldShowMarketPrice(data, goodsFields, variant)"
            class="goods-origin-price xs-goods-origin-price font-OPPOSANS ss-flex"
            :style="[{ color: goodsFields.marketPrice?.color || originPriceColor }]"
          >
            <text class="price-unit ss-font-20">{{ priceUnit }}</text>
            <view class="ss-m-l-8">{{ fen2yuan(data.marketPrice) }}</view>
          </view>
        </view>
      </view>
    </view>

    <!-- sm卡片：竖向紧凑，一行放三个，图上内容下 -->
    <view
      v-if="size === 'sm'"
      :class="['sm-goods-card', variant && `goods-card--${variant}`, 'ss-flex-col']"
      :style="[elStyles]"
      @tap="onClick"
    >
      <view v-if="tagStyle.show" class="tag-icon-box">
        <image
          class="tag-icon"
          :src="sheep.$url.cdn(tagStyle.src || tagStyle.imgUrl)"
          lazy-load
        ></image>
      </view>
      <view class="sm-img-box">
        <image class="goods-img" :src="goodsImage" mode="aspectFill" :lazy-load="lazyLoad" />
        <view v-if="soldOut" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>

      <view
        v-if="goodsFields.title?.show || goodsFields.name?.show || goodsFields.price?.show"
        class="sm-goods-content"
        :style="[{ color: titleColor, width: titleWidth ? titleWidth + 'rpx' : '' }]"
      >
        <view
          v-if="goodsFields.title?.show || goodsFields.name?.show"
          :class="[titleLines > 1 ? 'ss-line-2' : 'ss-line-1', 'sm-goods-title', 'ss-m-b-16']"
        >
          {{ data.title || data.name }}
        </view>
        <view v-if="data.merchantName" class="merchant-name ss-font-20 ss-line-1">
          {{ data.merchantName }}
        </view>
        <!-- 活动信息 -->
        <view class="iconBox" v-if="discountText || data.rewardActivity">
          <view class="card" v-if="discountText">{{ discountText }}</view>
          <view
            class="card2"
            v-for="item in getRewardActivityRuleItemDescriptions(data.rewardActivity).slice(0, 1)"
            :key="item"
          >
            {{ item }}
          </view>
        </view>
        <view v-if="goodsFields.price?.show" class="sm-price-line">
          <view class="sm-goods-price font-OPPOSANS" :style="[{ color: goodsFields.price.color }]">
            <!-- 活动价格 -->
            <view
              class="ss-flex"
              v-if="data.activityType && data.activityType === PromotionActivityTypeEnum.POINT.type"
            >
              <image
                :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                class="point-img"
              ></image>
              <text class="point-text ss-m-r-16">
                {{ data.point }}
                {{
                  !data.pointPrice || data.pointPrice === 0
                    ? ''
                    : `+${priceUnit}${fen2yuan(data.pointPrice)}`
                }}
              </text>
            </view>
            <template v-else>
              <text class="price-unit ss-font-24">{{ priceUnit }}</text>
              <text v-if="data.promotionPrice > 0 && data.promotionType !== 6">{{
                fen2yuan(data.promotionPrice)
              }}</text>
              <text v-else>
                {{ isArray(data.price) ? fen2yuan(data.price[0]) : fen2yuan(data.price) }}
              </text>
              <view
                v-if="(data.promotionPrice > 0 && data.promotionType === 6) || data.memberPrice > 0"
                class="member-price-note"
              >
                会员价
                {{
                  priceUnit +
                  fen2yuan(
                    data.promotionPrice > 0 && data.promotionType === 6
                      ? data.promotionPrice
                      : data.memberPrice,
                  )
                }}
              </view>
            </template>
            <view
              v-if="shouldShowMarketPrice(data, goodsFields, variant)"
              class="goods-origin-price sm-goods-origin-price font-OPPOSANS ss-flex"
              :style="[{ color: goodsFields.marketPrice?.color || originPriceColor }]"
            >
              <text class="price-unit ss-font-20">{{ priceUnit }}</text>
              <view class="ss-m-l-8">{{ fen2yuan(data.marketPrice) }}</view>
            </view>
          </view>
          <view v-if="preSaleDeliveryLabel" class="pre-sale-delivery">{{
            preSaleDeliveryLabel
          }}</view>
        </view>
      </view>
    </view>

    <!-- md卡片：竖向，一行放两个，图上内容下 -->
    <view
      v-if="size === 'md'"
      :class="['md-goods-card', variant && `goods-card--${variant}`, 'ss-flex-col']"
      :style="[elStyles]"
      @tap="onClick"
    >
      <view v-if="tagStyle.show" class="tag-icon-box">
        <image class="tag-icon" :src="sheep.$url.cdn(tagStyle.src || tagStyle.imgUrl)" lazy-load />
      </view>
      <view class="md-img-box">
        <image
          v-if="data.image_wh && !fixedImage"
          class="goods-img"
          :src="goodsImage"
          mode="widthFix"
          :lazy-load="lazyLoad"
        />
        <image
          v-else
          class="goods-img"
          :src="goodsImage"
          :style="[{ height: fixedImage ? fixedImageHeight : defaultImgWidth * 2 + 'rpx' }]"
          mode="aspectFill"
          :lazy-load="lazyLoad"
        />
        <view v-if="soldOut" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>
      <view
        class="md-goods-content ss-flex-col ss-row-around ss-p-b-20 ss-p-t-20 ss-p-x-16"
        :id="elId"
      >
        <view class="goods-title-line">
          <view v-if="preSaleDeliveryLabel" class="pre-sale-delivery">{{
            preSaleDeliveryLabel
          }}</view>
          <view
            v-if="goodsFields.title?.show || goodsFields.name?.show"
            class="md-goods-title ss-line-1"
            :style="[{ color: titleColor, width: titleWidth ? titleWidth + 'rpx' : '' }]"
          >
            {{ data.title || data.name }}
          </view>
        </view>
        <view v-if="data.merchantName" class="merchant-name ss-font-20 ss-line-1">
          {{ data.merchantName }}
        </view>
        <view
          v-if="
            (goodsFields.subtitle?.show || goodsFields.introduction?.show) &&
            shouldShowGoodsSubtitle(data)
          "
          class="md-goods-subtitle ss-m-t-16 ss-line-1"
          :style="[{ color: subTitleColor, background: subTitleBackground }]"
        >
          {{ data.subtitle || data.introduction }}
        </view>
        <slot name="activity">
          <view v-if="data.promos?.length" class="tag-box ss-flex-wrap ss-flex ss-col-center">
            <view
              class="activity-tag ss-m-r-10 ss-m-t-16"
              v-for="item in data.promos"
              :key="item.id"
            >
              {{ item.title }}
            </view>
          </view>
        </slot>
        <!-- 活动信息 -->
        <view class="iconBox" v-if="discountText || data.rewardActivity">
          <view class="card" v-if="discountText">{{ discountText }}</view>
          <view
            class="card2"
            v-for="item in getRewardActivityRuleItemDescriptions(data.rewardActivity).slice(0, 1)"
            :key="item"
          >
            {{ item }}
          </view>
        </view>
        <template v-if="variant === 'point'">
          <view class="md-point-action ss-flex ss-col-top">
            <view class="md-point-meta ss-flex ss-col-center">
              <view
                v-if="goodsFields.price?.show"
                class="md-point-score md-goods-price font-OPPOSANS"
                :style="[{ color: goodsFields.price.color }]"
              >
                <image
                  :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                  class="point-img"
                ></image>
                <text class="point-text">{{ data.point }}</text>
              </view>
              <view
                v-if="goodsFields.price?.show && data.pointPrice > 0"
                class="md-point-cash md-goods-price font-OPPOSANS"
                :style="[{ color: goodsFields.price.color }]"
              >
                <text>+</text>
                <text class="price-unit ss-font-24">{{ priceUnit }}</text>
                <text>{{ fen2yuan(data.pointPrice) }}</text>
              </view>
            </view>
            <slot name="cart" />
          </view>
          <view
            v-if="shouldShowMarketPrice(data, goodsFields)"
            class="goods-origin-price font-OPPOSANS ss-flex"
            :style="[{ color: originPriceColor }]"
          >
            <text class="price-unit ss-font-20">{{ priceUnit }}</text>
            <view class="ss-m-l-8">{{ fen2yuan(data.marketPrice) }}</view>
          </view>
        </template>
        <view v-else class="ss-flex ss-m-t-16">
          <view class="ss-flex ss-flex-1 ss-flex-wrap ss-col-bottom">
            <view
              v-if="goodsFields.price?.show"
              class="md-goods-price font-OPPOSANS ss-m-r-10"
              :style="[{ color: goodsFields.price.color }]"
            >
              <!-- 活动价格 -->
              <view
                class="ss-flex"
                v-if="
                  data.activityType && data.activityType === PromotionActivityTypeEnum.POINT.type
                "
              >
                <image
                  :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                  class="point-img"
                ></image>
                <text class="point-text ss-m-r-16">
                  {{ data.point }}
                  {{
                    !data.pointPrice || data.pointPrice === 0
                      ? ''
                      : `+${priceUnit}${fen2yuan(data.pointPrice)}`
                  }}
                </text>
              </view>
              <template v-else>
                <text class="price-unit ss-font-24">{{ priceUnit }}</text>
                <text v-if="data.promotionPrice > 0 && data.promotionType !== 6">{{
                  fen2yuan(data.promotionPrice)
                }}</text>
                <text v-else>
                  {{ isArray(data.price) ? fen2yuan(data.price[0]) : fen2yuan(data.price) }}
                </text>
                <view
                  v-if="(data.promotionPrice > 0 && data.promotionType === 6) || data.memberPrice > 0"
                  class="member-price-note"
                >
                  会员价
                  {{
                    priceUnit +
                    fen2yuan(
                      data.promotionPrice > 0 && data.promotionType === 6
                        ? data.promotionPrice
                        : data.memberPrice,
                    )
                  }}
                </view>
              </template>
            </view>
            <view
              v-if="
                shouldShowMarketPrice(data, goodsFields)
              "
              class="goods-origin-price font-OPPOSANS ss-flex"
              :style="[{ color: originPriceColor }]"
            >
              <text class="price-unit ss-font-20">{{ priceUnit }}</text>
              <view class="ss-m-l-8">{{ fen2yuan(data.marketPrice) }}</view>
            </view>
          </view>
          <slot name="cart">
            <view class="cart-box ss-flex ss-col-center ss-row-center">
              <image class="cart-icon" src="/static/img/shop/tabbar/category2.png" mode="" />
            </view>
          </slot>
        </view>
      </view>
    </view>

    <!-- lg卡片：横向型，一行放一个，图片左内容右边  -->
    <view
      v-if="size === 'lg'"
      class="lg-goods-card ss-flex ss-col-stretch"
      :style="[elStyles]"
      @tap="onClick"
    >
      <view v-if="tagStyle.show" class="tag-icon-box">
        <image
          class="tag-icon"
          :src="sheep.$url.cdn(tagStyle.src || tagStyle.imgUrl)"
          lazy-load
        ></image>
      </view>
      <view v-if="seckillTag" class="seckill-tag ss-flex ss-row-center">秒杀</view>
      <view v-if="grouponTag" class="groupon-tag ss-flex ss-row-center">
        <view class="tag-icon">拼团</view>
      </view>
      <view class="lg-img-box">
        <image class="goods-img" :src="goodsImage" mode="aspectFill" lazy-load />
        <view v-if="soldOut" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>
      <view class="lg-goods-content ss-flex-1 ss-flex-col ss-row-between ss-p-b-10 ss-p-t-20">
        <view>
          <view class="goods-title-line">
            <view v-if="preSaleDeliveryLabel" class="pre-sale-delivery">{{
              preSaleDeliveryLabel
            }}</view>
            <view
              v-if="goodsFields.title?.show || goodsFields.name?.show"
              class="lg-goods-title ss-line-2"
              :style="[{ color: titleColor }]"
            >
              {{ data.title || data.name }}
            </view>
          </view>
          <view v-if="data.merchantName" class="merchant-name ss-font-20 ss-line-1">
            {{ data.merchantName }}
          </view>
          <view
            v-if="
              (goodsFields.subtitle?.show || goodsFields.introduction?.show) &&
              shouldShowGoodsSubtitle(data)
            "
            class="lg-goods-subtitle ss-m-t-10 ss-line-1"
            :style="[{ color: subTitleColor, background: subTitleBackground }]"
          >
            {{ data.subtitle || data.introduction }}
          </view>
        </view>
        <view>
          <slot name="activity">
            <view v-if="data.promos?.length" class="tag-box ss-flex ss-col-center">
              <view class="activity-tag ss-m-r-10" v-for="item in data.promos" :key="item.id">
                {{ item.title }}
              </view>
            </view>
          </slot>
          <!-- 活动信息 -->
          <view class="iconBox" v-if="discountText || data.rewardActivity">
            <view class="card" v-if="discountText">{{ discountText }}</view>
            <view
              class="card2"
              v-for="item in getRewardActivityRuleItemDescriptions(data.rewardActivity).slice(0, 1)"
              :key="item"
            >
              {{ item }}
            </view>
          </view>
          <view v-if="goodsFields.price?.show" class="ss-flex ss-col-bottom font-OPPOSANS">
            <view class="sl-goods-price ss-m-r-12" :style="[{ color: goodsFields.price.color }]">
              <!-- 活动价格 -->
              <view
                class="ss-flex"
                v-if="
                  data.activityType && data.activityType === PromotionActivityTypeEnum.POINT.type
                "
              >
                <image
                  :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                  class="point-img"
                ></image>
                <text class="point-text ss-m-r-16">
                  {{ data.point }}
                  {{
                    !data.pointPrice || data.pointPrice === 0
                      ? ''
                      : `+${priceUnit}${fen2yuan(data.pointPrice)}`
                  }}
                </text>
              </view>
              <template v-else>
                <text class="price-unit ss-font-24">{{ priceUnit }}</text>
                <text v-if="data.promotionPrice > 0 && data.promotionType !== 6">{{
                  fen2yuan(data.promotionPrice)
                }}</text>
                <text v-else>
                  {{ isArray(data.price) ? fen2yuan(data.price[0]) : fen2yuan(data.price) }}
                </text>
                <view
                  v-if="(data.promotionPrice > 0 && data.promotionType === 6) || data.memberPrice > 0"
                  class="member-price-note"
                >
                  会员价
                  {{
                    priceUnit +
                    fen2yuan(
                      data.promotionPrice > 0 && data.promotionType === 6
                        ? data.promotionPrice
                        : data.memberPrice,
                    )
                  }}
                </view>
              </template>
            </view>
            <view
              v-if="
                shouldShowMarketPrice(data, goodsFields)
              "
              class="goods-origin-price ss-m-t-16 font-OPPOSANS ss-flex"
              :style="[{ color: originPriceColor }]"
            >
              <text class="price-unit ss-font-20">{{ priceUnit }}</text>
              <view class="ss-m-l-8">{{ fen2yuan(data.marketPrice) }}</view>
            </view>
          </view>
        </view>
      </view>

      <slot name="cart">
        <view class="buy-box ss-flex ss-col-center ss-row-center" v-if="buttonShow"> 去购买</view>
      </slot>
    </view>

    <!-- sl卡片：竖向型，一行放一个，图片上内容下边 -->
    <view v-if="size === 'sl'" class="sl-goods-card ss-flex-col" :style="[elStyles]" @tap="onClick">
      <view v-if="tagStyle.show" class="tag-icon-box">
        <image class="tag-icon" :src="sheep.$url.cdn(tagStyle.src || tagStyle.imgUrl)" lazy-load />
      </view>
      <view class="sl-img-box">
        <image class="goods-img" :src="goodsImage" mode="aspectFill" lazy-load />
        <view v-if="soldOut" class="sold-out"><text class="sold-out-label">已售罄</text></view>
      </view>
      <view class="sl-goods-content">
        <view>
          <view class="goods-title-line">
            <view v-if="preSaleDeliveryLabel" class="pre-sale-delivery">{{
              preSaleDeliveryLabel
            }}</view>
            <view
              v-if="goodsFields.title?.show || goodsFields.name?.show"
              class="sl-goods-title ss-line-1"
              :style="[{ color: titleColor }]"
            >
              {{ data.title || data.name }}
            </view>
          </view>
          <view v-if="data.merchantName" class="merchant-name ss-font-20 ss-line-1">
            {{ data.merchantName }}
          </view>
          <view
            v-if="
              (goodsFields.subtitle?.show || goodsFields.introduction?.show) &&
              shouldShowGoodsSubtitle(data)
            "
            class="sl-goods-subtitle ss-m-t-16"
            :style="[{ color: subTitleColor, background: subTitleBackground }]"
          >
            {{ data.subtitle || data.introduction }}
          </view>
        </view>
        <view>
          <slot name="activity">
            <view v-if="data.promos?.length" class="tag-box ss-flex ss-col-center ss-flex-wrap">
              <view
                class="activity-tag ss-m-r-10 ss-m-t-16"
                v-for="item in data.promos"
                :key="item.id"
              >
                {{ item.title }}
              </view>
            </view>
          </slot>
          <!-- 活动信息 -->
          <view class="iconBox" v-if="discountText || data.rewardActivity">
            <view class="card" v-if="discountText">{{ discountText }}</view>
            <view
              class="card2"
              v-for="item in getRewardActivityRuleItemDescriptions(data.rewardActivity).slice(0, 1)"
              :key="item"
            >
              {{ item }}
            </view>
          </view>
          <view v-if="goodsFields.price?.show" class="ss-flex ss-col-bottom font-OPPOSANS">
            <view class="sl-goods-price ss-m-r-12" :style="[{ color: goodsFields.price.color }]">
              <!-- 活动价格 -->
              <view
                class="ss-flex"
                v-if="
                  data.activityType && data.activityType === PromotionActivityTypeEnum.POINT.type
                "
              >
                <image
                  :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                  class="point-img"
                ></image>
                <text class="ss-m-r-16">
                  {{ data.point }}
                  {{
                    !data.pointPrice || data.pointPrice === 0
                      ? ''
                      : `+${priceUnit}${fen2yuan(data.pointPrice)}`
                  }}
                </text>
              </view>
              <template v-else>
                <text class="price-unit ss-font-24">{{ priceUnit }}</text>
                <text v-if="data.promotionPrice > 0 && data.promotionType !== 6">{{
                  fen2yuan(data.promotionPrice)
                }}</text>
                <text v-else>
                  {{ isArray(data.price) ? fen2yuan(data.price[0]) : fen2yuan(data.price) }}
                </text>
                <view
                  v-if="(data.promotionPrice > 0 && data.promotionType === 6) || data.memberPrice > 0"
                  class="member-price-note"
                >
                  会员价
                  {{
                    priceUnit +
                    fen2yuan(
                      data.promotionPrice > 0 && data.promotionType === 6
                        ? data.promotionPrice
                        : data.memberPrice,
                    )
                  }}
                </view>
              </template>
            </view>
            <view
              v-if="
                shouldShowMarketPrice(data, goodsFields)
              "
              class="goods-origin-price ss-m-t-16 font-OPPOSANS ss-flex"
              :style="[{ color: originPriceColor }]"
            >
              <text class="price-unit ss-font-20">{{ priceUnit }}</text>
              <view class="ss-m-l-8">{{ fen2yuan(data.marketPrice) }}</view>
            </view>
          </view>
        </view>
      </view>

      <slot name="cart">
        <view class="buy-box ss-flex ss-col-center ss-row-center">去购买</view>
      </slot>
    </view>
  </view>
</template>

<script setup>
  /**
   * 商品卡片
   *
   * @property {Array} size = [xs | sm | md | lg | sl ] 			 	- 列表数据
   * @property {String} tag                      - md及以上才有
   * @property {String} img                      - 图片
   * @property {String} background                  - 背景色
   * @property {String} topRadius                  - 上圆角
   * @property {String} bottomRadius                  - 下圆角
   * @property {String} title                    - 标题
   * @property {String} titleColor                  - 标题颜色
   * @property {Number} titleWidth = 0								- 标题宽度，默认0，单位rpx
   * @property {String} subTitle                    - 副标题
   * @property {String} subTitleColor                  - 副标题颜色
   * @property {String} subTitleBackground              - 副标题背景
   * @property {String | Number} price                - 价格
   * @property {String} priceColor                  - 价格颜色
   * @property {String | Number} originPrice              - 原价/划线价
   * @property {String} originPriceColor                - 原价颜色
   * @property {String | Number} sales                - 销售数量
   * @property {String} salesColor                  - 销售数量颜色
   *
   * @slots activity												 	- 活动插槽
   * @slots cart														- 购物车插槽，默认包含文字，背景色，文字颜色 || 图片 || 行为
   *
   * @event {Function()} click                    - 点击卡片
   *
   */
  import { computed, ref, reactive, getCurrentInstance, nextTick, onMounted } from 'vue';
  import sheep from '@/sheep';
  import { fen2yuan, getRewardActivityRuleItemDescriptions } from '@/sheep/hooks/useGoods';
  import { isArray } from '@/sheep/helper/lodash';
  import { PromotionActivityTypeEnum } from '@/sheep/helper/const';
  import { isSoldOut } from './goods-list-render.mjs';
  import {
    getGoodsImageHeight,
    getPreSaleDeliveryLabel,
    shouldShowMarketPrice,
    shouldShowGoodsSubtitle,
  } from './goods-column.mjs';

  // 数据
  let defaultImgWidth = ref(0);

  // 接收参数
  const props = defineProps({
    goodsFields: {
      type: [Array, Object],
      default() {
        return {
          // 商品价格
          price: {
            show: true,
          },
          // 库存
          stock: {
            show: true,
          },
          // 商品名称
          name: {
            show: true,
          },
          // 商品介绍
          introduction: {
            show: true,
          },
          // 市场价
          marketPrice: {
            show: true,
          },
          // 销量
          salesCount: {
            show: true,
          },
        };
      },
    },
    tagStyle: {
      type: Object,
      default: () => ({}),
    },
    data: {
      type: Object,
      default: () => ({}),
    },
    size: {
      type: String,
      default: 'sl',
    },
    background: {
      type: String,
      default: '',
    },
    topRadius: {
      type: Number,
      default: 0,
    },
    bottomRadius: {
      type: Number,
      default: 0,
    },
    titleWidth: {
      type: Number,
      default: 0,
    },
    titleColor: {
      type: String,
      default: '#333',
    },
    priceColor: {
      type: String,
      default: '',
    },
    originPriceColor: {
      type: String,
      default: '#C4C4C4',
    },
    priceUnit: {
      type: String,
      default: '￥',
    },
    subTitleColor: {
      type: String,
      default: '#999999',
    },
    subTitleBackground: {
      type: String,
      default: '',
    },
    buttonShow: {
      type: Boolean,
      default: true,
    },
    titleLines: {
      type: Number,
      default: 1,
    },
    variant: {
      type: String,
      default: '',
    },
    seckillTag: {
      type: Boolean,
      default: false,
    },
    grouponTag: {
      type: Boolean,
      default: false,
    },
    fixedImage: {
      type: Boolean,
      default: false,
    },
    imageWidth: {
      type: Number,
      default: 345,
    },
    lazyLoad: {
      type: Boolean,
      default: true,
    },
  });

  const goodsImageFormat = process.env.UNI_PLATFORM === 'mp-weixin' ? 'jpg' : 'webp';
  const imageParams = {
    xs: { width: 360, height: 360, quality: 80, format: goodsImageFormat, transformOrigin: true },
    sm: { width: 240, height: 240, quality: 80, format: goodsImageFormat, transformOrigin: true },
    md: { width: 360, height: 360, quality: 80, format: goodsImageFormat, transformOrigin: true },
    lg: { width: 360, height: 360, quality: 80, format: goodsImageFormat, transformOrigin: true },
    sl: { width: 750, height: 750, quality: 82, format: goodsImageFormat, transformOrigin: true },
  };

  const goodsImage = computed(() =>
    sheep.$url.thumb(
      props.data.image || props.data.picUrl,
      imageParams[props.size] || imageParams.sl,
    ),
  );
  const soldOut = computed(() => isSoldOut(props.data));
  const preSaleDeliveryLabel = computed(() => getPreSaleDeliveryLabel(props.data));

  const fixedImageHeight = computed(() => {
    const width = Number(props.imageWidth) > 0 ? Number(props.imageWidth) : 345;
    const height = getGoodsImageHeight(width, props.data.image_wh);
    return `${height}rpx`;
  });

  // 优惠文案
  const discountText = computed(() => {
    const promotionType = props.data.promotionType;
    if (promotionType === 4) {
      return '限时优惠';
    }
    return undefined;
  });

  // 组件样式
  const elStyles = computed(() => {
    return {
      background: props.background,
      'border-top-left-radius': props.topRadius + 'px',
      'border-top-right-radius': props.topRadius + 'px',
      'border-bottom-left-radius': props.bottomRadius + 'px',
      'border-bottom-right-radius': props.bottomRadius + 'px',
    };
  });

  // 返回事件
  const emits = defineEmits(['click', 'getHeight']);

  const onClick = () => {
    emits('click');
  };

  // 获取卡片实时高度
  const { proxy } = getCurrentInstance();
  const elId = `sheep_${Math.ceil(Math.random() * 10e5).toString(36)}`;

  function getGoodsPriceCardWH() {
    if (props.size === 'md' && !props.fixedImage) {
      const view = uni.createSelectorQuery().in(proxy);
      view.select(`#${elId}`).fields({
        size: true,
        scrollOffset: true,
      });
      view.exec((data) => {
        console.log(data, 'data');
        let totalHeight = 0;
        const goodsPriceCard = data[0];
        defaultImgWidth.value = data[0].width;

        if (props.data.image_wh && Number(props.data.image_wh.w)) {
          totalHeight =
            (goodsPriceCard.width / props.data.image_wh.w) * props.data.image_wh.h +
            goodsPriceCard.height;
        } else {
          totalHeight = goodsPriceCard.width + goodsPriceCard.height;
        }
        emits('getHeight', totalHeight);
      });
    }
  }

  onMounted(() => {
    nextTick(() => {
      getGoodsPriceCardWH();
    });
  });
</script>

<style lang="scss" scoped>
  @import '@/sheep/scss/style/_sold-out.scss';

  .xs-img-box .sold-out {
    font-size: 24rpx;
  }

  .sm-img-box .sold-out {
    font-size: 30rpx;
  }

  .tag-icon-box {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;

    .tag-icon {
      width: 72rpx;
      height: 44rpx;
    }
  }

  .seckill-tag {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    width: 68rpx;
    height: 38rpx;
    background: linear-gradient(90deg, #ff5854 0%, #ff2621 100%);
    border-radius: 10rpx 0px 10rpx 0px;
    font-size: 24rpx;
    font-weight: 500;
    color: #ffffff;
    line-height: 32rpx;
  }

  .point-img {
    width: 30rpx;
    height: 30rpx;
    margin: 0 4rpx;
  }

  .groupon-tag {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    width: 68rpx;
    height: 38rpx;
    background: linear-gradient(90deg, #fe832a 0%, #ff6600 100%);
    border-radius: 10rpx 0px 10rpx 0px;
    font-size: 24rpx;
    font-weight: 500;
    color: #ffffff;
    line-height: 32rpx;
  }

  .goods-img {
    display: block;
    width: 100%;
  }

  .xs-img-box, .sm-img-box, .md-img-box, .lg-img-box, .sl-img-box {
    position: relative;
    flex-shrink: 0;
  }

  .xs-img-box, .sm-img-box, .lg-img-box, .sl-img-box {
    .goods-img {
      height: 100%;
    }
  }

  .price-unit {
    margin-right: 4rpx;
  }

  .member-price-note {
    margin-top: 4rpx;
    color: #999999;
    font-size: 20rpx;
    line-height: 28rpx;
  }

  .activity-tag {
    font-size: 20rpx;
    color: #ff0000;
    line-height: 30rpx;
    padding: 0 10rpx;
    border: 1px solid rgba(#ff0000, 0.25);
    border-radius: 4px;
    flex-shrink: 0;
  }

  .goods-origin-price {
    font-size: 20rpx;
    color: #c4c4c4;
    line-height: 36rpx;
    text-decoration: line-through;
  }

  .pre-sale-delivery {
    width: fit-content;
    flex-shrink: 0;
    margin-left: 8rpx;
    margin-right: 0;
    padding: 1rpx 6rpx;
    border-radius: 4rpx;
    background: #fff1eb;
    color: #d94c20;
    font-size: 18rpx;
    line-height: 26rpx;
    white-space: nowrap;
  }

  .sm-price-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 38rpx;

    .sm-goods-price {
      flex-shrink: 0;
    }
  }

  .goods-title-line {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  // xs
  .xs-goods-card {
    overflow: hidden;
    // max-width: 375rpx;
    background-color: $white;
    position: relative;

    .xs-img-box {
      width: 128rpx;
      height: 128rpx;
      margin-right: 20rpx;
    }

    .xs-goods-title {
      font-size: 26rpx;
      color: #333;
      font-weight: 500;
    }

    .xs-goods-price {
      font-size: 30rpx;
      color: $red;
    }
  }

  // sm
  .sm-goods-card {
    overflow: hidden;
    // width: 223rpx;
    // width: 100%;
    background-color: $white;
    position: relative;

    .sm-img-box {
      // width: 228rpx;
      width: 100%;
      height: 208rpx;
      background-color: #f1f2f4;
    }

    .sm-goods-content {
      padding: 20rpx 16rpx;
      box-sizing: border-box;
    }

    .sm-goods-title {
      font-size: 26rpx;
      color: #333;
    }

    .sm-goods-price {
      font-size: 30rpx;
      color: $red;
    }
  }

  .sm-goods-card.goods-card--productGroup {
    border-radius: 10rpx;
    box-shadow: 0 2rpx 10rpx rgba(31, 35, 41, 0.04);

    .sm-img-box {
      height: 216rpx;
      background: #f5f6f7;
    }

    .sm-goods-content {
      min-height: 142rpx;
      padding: 16rpx 14rpx 18rpx;
    }

    .sm-goods-title {
      min-height: 72rpx;
      line-height: 36rpx;
      font-weight: 500;
      color: #26282b;
    }

    .sm-goods-price {
      line-height: 38rpx;
      font-weight: 600;
    }
  }

  // md
  .md-goods-card {
    overflow: hidden;
    width: 100%;
    position: relative;
    z-index: 1;
    background-color: $white;
    position: relative;

    .md-img-box {
      width: 100%;
      background-color: #f1f2f4;
    }

    .md-goods-title {
      font-size: 26rpx;
      color: #333;
      width: 100%;
    }

    .md-goods-subtitle {
      font-size: 24rpx;
      font-weight: 400;
      color: #999999;
    }

    .md-goods-price {
      font-size: 30rpx;
      color: $red;
      line-height: 36rpx;
    }

    &.goods-card--point {
      .md-point-action {
        margin-top: 16rpx;
        flex-wrap: nowrap;
        gap: 8rpx;
      }

      .md-point-meta {
        flex: 1;
        min-width: 0;
        flex-wrap: wrap;
        column-gap: 8rpx;
      }

      .md-point-score,
      .md-point-cash {
        display: flex;
        align-items: center;
        white-space: nowrap;
      }

      .md-point-score {
        // 与兑换按钮等高，加价金额换行时仍保持首行对齐。
        min-height: 50rpx;
      }

      .md-point-cash {
        font-size: 24rpx;
      }
    }

    .cart-box {
      flex-shrink: 0;
      width: 54rpx;
      height: 54rpx;
      background: linear-gradient(90deg, #fe8900, #ff5e00);
      border-radius: 50%;

      .cart-icon {
        width: 30rpx;
        height: 30rpx;
      }
    }
  }

  // lg
  .lg-goods-card {
    overflow: hidden;
    position: relative;
    z-index: 1;
    background-color: $white;
    height: 280rpx;

    .lg-img-box {
      width: 280rpx;
      height: 280rpx;
      margin-right: 20rpx;
    }

    .lg-goods-title {
      font-size: 28rpx;
      font-weight: 500;
      color: #333333;
      // line-height: 36rpx;
      // width: 410rpx;
    }

    .lg-goods-subtitle {
      font-size: 24rpx;
      font-weight: 400;
      color: #999999;
      // line-height: 30rpx;
      // width: 410rpx;
    }

    .lg-goods-price {
      font-size: 30rpx;
      color: $red;
      line-height: 36rpx;
    }

    .buy-box {
      position: absolute;
      bottom: 20rpx;
      right: 20rpx;
      z-index: 2;
      width: 120rpx;
      height: 50rpx;
      background: linear-gradient(90deg, #fe8900, #ff5e00);
      border-radius: 25rpx;
      font-size: 24rpx;
      color: #ffffff;
    }

    .tag-box {
      width: 100%;
    }
  }

  // sl

  .sl-goods-card {
    overflow: hidden;
    position: relative;
    z-index: 1;
    width: 100%;
    background-color: $white;

    .sl-goods-content {
      padding: 20rpx 20rpx;
      box-sizing: border-box;
    }

    .sl-img-box {
      width: 100%;
      height: 360rpx;
    }

    .sl-goods-title {
      font-size: 26rpx;
      color: #333;
      font-weight: 500;
    }

    .sl-goods-subtitle {
      font-size: 24rpx;
      font-weight: 400;
      color: #999999;
      line-height: 30rpx;
    }

    .sl-goods-price {
      font-size: 30rpx;
      color: $red;
      line-height: 36rpx;
    }

    .buy-box {
      position: absolute;
      bottom: 20rpx;
      right: 20rpx;
      z-index: 2;
      width: 148rpx;
      height: 50rpx;
      background: linear-gradient(90deg, #fe8900, #ff5e00);
      border-radius: 25rpx;
      font-size: 24rpx;
      color: #ffffff;
    }
  }

  .card {
    width: fit-content;
    height: fit-content;
    padding: 2rpx 10rpx;
    background-color: red;
    color: #ffffff;
    font-size: 24rpx;
    margin-top: 5rpx;
  }

  .card2 {
    width: fit-content;
    height: fit-content;
    padding: 2rpx 10rpx;
    background-color: rgb(255, 242, 241);
    color: #ff2621;
    font-size: 24rpx;
    margin: 5rpx 0 5rpx 5rpx;
  }

  .iconBox {
    width: 100%;
    height: fit-content;
    margin-top: 10rpx;
    display: flex;
    justify-content: flex-start;
    flex-wrap: wrap;
  }
</style>
