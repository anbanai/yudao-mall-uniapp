import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { initPreContext, preJs, preJson } from '@dcloudio/uni-cli-shared';
import { filterWalletLinks as filterSourceLinks } from '../sheep/helper/walletLink.mjs';
import { filterWalletLinks, isDisabledWalletLink } from '../dist/build/mp-weixin/sheep/helper/walletLink.js';

const output = new URL('../dist/build/mp-weixin/', import.meta.url);
const readBuild = (file) => readFile(new URL(file, output), 'utf8');
const app = JSON.parse(await readBuild('app.json'));
const userPages = app.subPackages.find(({ root }) => root === 'pages/user').pages;
const commissionPages = app.subPackages.find(({ root }) => root === 'pages/commission').pages;
assert.ok(commissionPages.includes('order'), '分销订单仍应可用');
const commissionFiles = await readdir(new URL('pages/commission/', output));
for (const page of ['wallet', 'withdraw']) {
  assert.ok(!commissionPages.includes(page), `不应注册分销页面 ${page}`);
  assert.ok(!commissionFiles.some((file) => file.startsWith(`${page}.`)), `不应打包 ${page}`);
}
for (const file of await readdir(output, { recursive: true })) {
  if (!file.endsWith('.js')) continue;
  assert.doesNotMatch(await readBuild(file), /\/trade\/brokerage-withdraw\//, `提现接口残留在 ${file}`);
}
assert.doesNotMatch(await readBuild('pages/commission/components/account-info.wxml'), /查看明细/);
assert.doesNotMatch(await readBuild('pages/commission/components/commission-menu.js'), /佣金明细/);
assert.ok(!userPages.includes('wallet/money'), '微信小程序不应注册钱包页');
assert.ok(userPages.includes('wallet/score'), '积分页仍应可用');
const walletFiles = await readdir(new URL('pages/user/wallet/', output));
assert.ok(!walletFiles.some((file) => file.startsWith('money.')), '不应打包钱包页文件');
const router = await readBuild('sheep/router/index.js');
assert.doesNotMatch(router, /pages\/user\/wallet\/money/);
assert.doesNotMatch(router, /pages\/commission\/(wallet|withdraw)/);
assert.match(router, /pages\/user\/wallet\/score/);
const card = await readBuild('sheep/components/s-wallet-card/s-wallet-card.wxml');
assert.doesNotMatch(card, /账户余额|我的钱包/);
assert.match(card, /积分/);
assert.match(card, /优惠券/);

assert.ok(isDisabledWalletLink('/pages/user/wallet/money?from=menu'));
assert.ok(isDisabledWalletLink({ url: 'pages/user/wallet/money' }));
assert.ok(!isDisabledWalletLink('/pages/user/wallet/score'));
assert.ok(!isDisabledWalletLink('/pages/user/wallet/money-log'));
assert.ok(!isDisabledWalletLink(undefined));
assert.ok(isDisabledWalletLink('pages/commission/wallet/?type=2'));
assert.ok(isDisabledWalletLink({ url: '/pages/commission/withdraw#tab' }));
assert.ok(!isDisabledWalletLink('/pages/commission/wallet-log'));
assert.ok(!isDisabledWalletLink('/pages/commission/commission-ranking'));
const score = { url: '/pages/user/wallet/score' };
const wallet = { url: '/pages/user/wallet/money/?from=tabbar' };
const items = Object.freeze([score, wallet, { type: 'search' }]);
assert.deepEqual(filterWalletLinks(items), [score, { type: 'search' }]);
assert.deepEqual(filterWalletLinks([wallet]), []);
assert.deepEqual(filterWalletLinks([score, { url: '/pages/commission/wallet' }]), [score]);
assert.equal(filterWalletLinks(undefined), undefined);
for (const component of ['s-block-item', 's-custom-navbar', 's-tabbar']) {
  assert.match(await readBuild(`sheep/components/${component}/${component}.js`), /filterWalletLinks/);
}
assert.match(await readBuild('pages/index/user.js'), /isDisabledWalletLink/);

initPreContext('h5');
process.env.UNI_PLATFORM = 'h5';
assert.deepEqual(
  filterSourceLinks([wallet, { url: 'pages/commission/wallet' }, { url: '/pages/commission/withdraw' }]),
  [wallet],
  'H5 应只隐藏佣金和提现入口，保留余额入口',
);
const navbar = await readFile(
  new URL('../sheep/components/s-custom-navbar/s-custom-navbar.vue', import.meta.url),
  'utf8',
);
assert.match(preJs(navbar), /filterWalletLinks\(props\.data\.otherCells/, 'H5 顶部导航应过滤停用入口');
const pages = JSON.parse(preJson(await readFile(new URL('../pages.json', import.meta.url), 'utf8')));
const h5UserPages = pages.subPackages.find(({ root }) => root === 'pages/user').pages;
assert.ok(h5UserPages.some(({ path }) => path === 'wallet/money'), 'H5 应保留钱包页');
const h5Commission = pages.subPackages.find(({ root }) => root === 'pages/commission');
assert.ok(!h5Commission.pages.some(({ path }) => ['wallet', 'withdraw'].includes(path)));
console.log('wallet platform checks passed');
