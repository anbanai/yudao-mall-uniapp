import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const userPage = await readFile(resolve(scriptDir, '../pages/index/user.vue'), 'utf8');
const userAvatar = await readFile(resolve(scriptDir, '../sheep/hooks/useUserAvatar.js'), 'utf8');
const benefitsPage = await readFile(resolve(scriptDir, '../pages/user/benefits/index.vue'), 'utf8');
const benefitApi = await readFile(resolve(scriptDir, '../sheep/api/member/benefit.js'), 'utf8');

assert.equal(
  userPage.includes('/pages/user/benefits/index'),
  true,
  '用户中心应显示会员权益中心入口',
);
assert.match(
  userPage,
  /class="member-promo-title">\{\{ isFormalLogin \? '会员权益中心' : '注册会员 尊享权益' \}\}/,
  '正式登录用户的会员入口标题应与查看权益的操作一致',
);
assert.match(
  userPage,
  /class="member-promo-description">\{\{\s*isFormalLogin \? '会员专属福利与权益' : '限时专属新人礼 \| 新人专属积分 \| 15项会员权益'\s*\}\}/,
  '正式登录用户的会员入口不应继续显示新人专属文案',
);
assert.match(
  userPage,
  /限时专属新人礼 \| 新人专属积分 \| 15项会员权益/,
  '会员卡权益文案应与参考图一致',
);
assert.match(userPage, /else showAuthModal\(\)/, '游客点击注册会员卡应打开登录授权弹窗');
assert.match(
  userPage,
  /title: '退款\/售后',[\s\S]{0,100}path: '\/pages\/order\/aftersale\/list'/,
  '退款售后入口应打开售后列表',
);
assert.equal(
  (userPage.match(/<image[^>]*class="shortcut-icon"/g) || []).length,
  3,
  '快捷入口都应使用图片素材',
);
assert.match(userPage, /memberNavbarStyle/, '个人中心自定义导航栏应提供标题');
assert.match(userPage, /:bgStyle="template\.page"/, '个人中心应使用统一的页面背景图');
assert.doesNotMatch(userPage, /profileBackground|registerBanner/, '个人中心不应再单独配置局部背景图');
assert.match(
  userAvatar,
  /\/static\/img\/shop\/default_avatar\.png/,
  '个人中心应沿用用户资料页原有的默认头像',
);
assert.match(userPage, /aria-label="签到" @tap="openCheckin"/, '签到按钮应响应点击');
assert.match(
  userPage,
  /function openCheckin\(\) \{\s*sheep\.\$router\.go\('\/pages\/app\/sign'\);\s*\}/,
  '签到应经过路由守卫，以便游客登录后继续前往签到页',
);
assert.equal(
  userPage.includes('>会员权益中心</button>'),
  false,
  '会员权益中心入口应使用可访问的自定义入口',
);
assert.equal(
  benefitsPage.includes('<s-layout title="会员中心"'),
  true,
  '会员权益中心页面应保留，便于后续恢复',
);
assert.match(
  benefitsPage,
  /\.page\s*\{[^}]*background-image:\s*url\([^)]*paper\.jpg/s,
  '权益页背景应只使用素材中的纸纹区域',
);
assert.doesNotMatch(
  benefitsPage,
  /\.member-card\s*>\s*\*/,
  '会员卡样式不能使用微信小程序 WXSS 不支持的通配子选择器',
);
assert.match(
  benefitsPage,
  /\.member-rank\s*\{[^}]*position:\s*absolute/s,
  '等级徽章不能撑高会员卡内容区',
);
assert.match(
  benefitsPage,
  /\.avatar\s*\{[^}]*width:\s*56rpx;[^}]*height:\s*56rpx/s,
  '头像尺寸应与设计稿的会员资料区比例一致',
);
assert.match(
  benefitsPage,
  /\.member-benefit-summary\s*\{[^}]*margin-top:\s*10rpx/s,
  '权益数量应按设计稿紧跟会员资料区',
);
assert.match(
  benefitsPage,
  /\.member-stats\s*\{[^}]*margin-top:\s*32rpx/s,
  '积分信息应与权益数量保持设计稿中的垂直间隔',
);
assert.match(
  benefitsPage,
  /class="benefit-icon-frame" :class="\{ 'has-icon': item\.icon \}"/,
  '上传的权益图标应使用自身边框，避免重复套框',
);
assert.match(
  benefitsPage,
  /\.benefit-icon-frame\.has-icon\s*\{[^}]*border:\s*0/s,
  '上传图标的容器不应重复绘制边框',
);
assert.match(
  benefitsPage,
  /\.benefit-icon-image\s*\{[^}]*width:\s*88rpx;[^}]*height:\s*88rpx/s,
  '上传图标应在设计尺寸的图标框内留出边距',
);
assert.match(
  benefitsPage,
  /\.asset-recovery\s*\{[^}]*margin:\s*20rpx 20rpx 16rpx/s,
  '恢复按钮应与设计稿的左右内缩对齐',
);
assert.match(
  benefitsPage,
  /\.recovery-message\s*\{[^}]*background:\s*transparent/s,
  '恢复状态应沿用设计稿的轻量文字样式',
);
assert.match(
  benefitsPage,
  /\.asset-recovery \.contact-button\s*\{[^}]*color:\s*#65482f/s,
  '联系客服按钮文字不能与白色背景融在一起',
);
assert.match(benefitsPage, /<image v-if="displayAvatar"[^>]*>[\s\S]*?<view v-else class="avatar avatar-placeholder">茶<\/view>/, '未设置头像时显示茶');
assert.match(benefitsPage, /<image v-if="item\.icon"[^>]*>[\s\S]*?<text v-else class="benefit-icon-fallback">茶<\/text>/, '未设置权益图标时显示茶');
assert.match(benefitsPage, /visibleBenefits = computed\(\(\) => state\.overview\?\.benefits/, '权益页应使用后端返回的当前等级权益');
assert.match(benefitsPage, /activeBenefitCount/, '会员卡应展示已点亮的权益数量');
assert.match(benefitsPage, /class="member-level">\{\{ state\.overview\.levelName \}\}<\/text>/, '会员卡应直接展示后台返回的当前等级名称');
assert.match(benefitsPage, /popupEnabled === true/, '仅启用弹框且配置图片的权益可点击');
assert.match(benefitsPage, /@tap="openBenefitPopup\(item\)"/, '权益卡片点击应调用弹框处理');
assert.doesNotMatch(benefitsPage, /领取记录|function claim\(/, '页面不能展示未实现的领取流程');
assert.doesNotMatch(benefitApi, /getRecords|claim:/, '客户端不能调用未实现的领取接口');

console.log('user benefits entry check passed');
