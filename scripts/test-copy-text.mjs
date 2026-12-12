import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const helperSource = await readFile(new URL('../sheep/helper/index.js', import.meta.url), 'utf8');
const detailSource = await readFile(new URL('../pages/order/detail.vue', import.meta.url), 'utf8');
const expressLogSource = await readFile(new URL('../pages/order/express/log.vue', import.meta.url), 'utf8');
const listSource = await readFile(new URL('../pages/order/list.vue', import.meta.url), 'utf8');
const copyTextStart = helperSource.indexOf('function copyTextFallback');
const copyTextEnd = helperSource.indexOf('\n\nexport default', copyTextStart);
const copyTextSource = helperSource
  .slice(copyTextStart, copyTextEnd)
  .replace('export function', 'function');
const nativeCopyTextSource = copyTextSource
  .replace(/\/\/ #ifdef H5[\s\S]*?\/\/ #endif\s*/, '')
  .replace(/\/\/ #ifndef H5/g, '');

const clipboardCalls = [];
const toastCalls = [];
const successLogs = [];
const errorLogs = [];
const copyText = new Function('uni', 'toast', 'console', `${nativeCopyTextSource}\nreturn copyText;`)(
  {
    setClipboardData(options) {
      clipboardCalls.push(options);
      options.success({ errMsg: 'setClipboardData:ok' });
    },
  },
  (message) => toastCalls.push(message),
  {
    log(...args) {
      successLogs.push(args);
    },
    error(...args) {
      errorLogs.push(args);
    },
  },
);

copyText(202609110001);
copyText(null);

assert.equal(clipboardCalls.length, 1);
assert.equal(clipboardCalls[0].data, '202609110001');
assert.deepEqual(toastCalls, ['复制成功!', '复制失败!']);
assert.deepEqual(successLogs, [
  ['[copyText] setClipboardData success:', { errMsg: 'setClipboardData:ok' }],
]);
assert.deepEqual(errorLogs, []);

for (const orderNo of ['o202612071457001', 'E202612091457001']) {
  copyText(orderNo);
  assert.equal(clipboardCalls.at(-1).data, orderNo);
}

const h5ClipboardCalls = [];
const h5ToastCalls = [];
const h5CopyTextSource = copyTextSource
  .replace(/\/\/ #ifndef H5[\s\S]*?\/\/ #endif\s*/, '')
  .replace(/\/\/ #ifdef H5/g, '');
const h5CopyText = new Function(
  'uni',
  'toast',
  'document',
  'console',
  `${h5CopyTextSource}\nreturn copyText;`,
)(
  {
    setClipboardData(options) {
      h5ClipboardCalls.push(options);
      options.success();
    },
  },
  (message) => h5ToastCalls.push(message),
  {
    createElement() {
      return { style: {}, select() {} };
    },
    body: { appendChild() {} },
    execCommand() {
      return true;
    },
  },
  console,
);

h5CopyText('h5-order-no');

assert.equal(h5ClipboardCalls.length, 1);
assert.equal(h5ClipboardCalls[0].data, 'h5-order-no');
assert.deepEqual(h5ToastCalls, ['复制成功!']);

const miniProgramClipboardCalls = [];
const miniProgramCopyText = new Function(
  'uni',
  'wx',
  'toast',
  'console',
  `${copyTextSource}\nreturn copyText;`,
)(
  {
    setClipboardData(options) {
      miniProgramClipboardCalls.push(options);
      options.fail({ errMsg: 'setClipboardData:fail system denied' });
    },
  },
  {
    setClipboardData() {
      throw new Error('copyText must call uni.setClipboardData');
    },
  },
  (message) => toastCalls.push(message),
  {
    log(...args) {
      successLogs.push(args);
    },
    error(...args) {
      errorLogs.push(args);
    },
  },
);

miniProgramCopyText('wechat-order-no', '请长按订单号选择复制');
assert.equal(miniProgramClipboardCalls.length, 1);
assert.equal(miniProgramClipboardCalls[0].data, 'wechat-order-no');
assert.deepEqual(errorLogs, [
  [
    '[copyText] setClipboardData fail:',
    { errMsg: 'setClipboardData:fail system denied' },
  ],
]);
assert.equal(toastCalls.at(-1), '请长按订单号选择复制');

const fallbackClipboardCalls = [];
const fallbackCopyText = new Function(
  'uni',
  'toast',
  'document',
  'console',
  `${copyTextSource}\nreturn copyText;`,
)(
  {
    setClipboardData(options) {
      fallbackClipboardCalls.push(options);
      options.fail({ errMsg: 'setClipboardData:fail unavailable' });
    },
  },
  (message) => toastCalls.push(message),
  {
    createElement() {
      return {
        style: {},
        select() {},
        value: '',
      };
    },
    body: {
      appendChild() {},
      removeChild() {},
    },
    execCommand(command) {
      assert.equal(command, 'copy');
      return true;
    },
  },
  console,
);

fallbackCopyText('fallback-order-no', '请长按订单号选择复制');
assert.equal(fallbackClipboardCalls.length, 1);
assert.equal(toastCalls.at(-1), '复制成功!');

assert.match(listSource, /<text user-select>.*order\.no/);
assert.match(detailSource, /user-select>\{\{ state\.orderInfo\.no \}\}/);
assert.match(listSource, /@tap\.stop="sheep\.\$helper\.copyText\(order\.no, '请长按订单号选择复制'\)"/);
assert.match(detailSource, /copyText\(state\.orderInfo\.no, '请长按订单号选择复制'\)/);
assert.match(
  detailSource,
  /<button\b[^>]*@tap\.stop="sheep\.\$helper\.copyText\(subOrder\.logisticsNo, '请长按物流单号选择复制'\)"[^>]*>\s*复制\s*<\/button>/,
);
assert.match(
  expressLogSource,
  /@tap="sheep\.\$helper\.copyText\(shipment\.logisticsNo, '请长按物流单号选择复制'\)"/,
);
assert.doesNotMatch(detailSource, /orderId:\s*0/);
assert.doesNotMatch(helperSource, /export function getOrderNo/);

console.log('copy text normalization and H5 API checks passed');
