import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { initPreContext, preJson } from '@dcloudio/uni-cli-shared';
import { filterWalletLinks, isDisabledWalletLink } from '../dist/build/mp-weixin/sheep/helper/walletLink.js';

const output = new URL('../dist/build/mp-weixin/', import.meta.url);
const readBuild = (file) => readFile(new URL(file, output), 'utf8');
const app = JSON.parse(await readBuild('app.json'));
const userPages = app.subPackages.find(({ root }) => root === 'pages/user').pages;
assert.ok(!userPages.includes('wallet/money'), '微信小程序不应注册钱包页');
assert.ok(userPages.includes('wallet/score'), '积分页仍应可用');
const walletFiles = await readdir(new URL('pages/user/wallet/', output));
assert.ok(!walletFiles.some((file) => file.startsWith('money.')), '不应打包钱包页文件');
const router = await readBuild('sheep/router/index.js');
assert.doesNotMatch(router, /pages\/user\/wallet\/money/);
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
const score = { url: '/pages/user/wallet/score' };
const wallet = { url: '/pages/user/wallet/money/?from=tabbar' };
const items = Object.freeze([score, wallet, { type: 'search' }]);
assert.deepEqual(filterWalletLinks(items), [score, { type: 'search' }]);
assert.deepEqual(filterWalletLinks([wallet]), []);
assert.equal(filterWalletLinks(undefined), undefined);
for (const component of ['s-block-item', 's-custom-navbar', 's-tabbar']) {
  assert.match(await readBuild(`sheep/components/${component}/${component}.js`), /filterWalletLinks/);
}
assert.match(await readBuild('pages/index/user.js'), /isDisabledWalletLink/);

initPreContext('h5');
const pages = JSON.parse(preJson(await readFile(new URL('../pages.json', import.meta.url), 'utf8')));
const h5UserPages = pages.subPackages.find(({ root }) => root === 'pages/user').pages;
assert.ok(h5UserPages.some(({ path }) => path === 'wallet/money'), 'H5 应保留钱包页');
console.log('wallet platform checks passed');
