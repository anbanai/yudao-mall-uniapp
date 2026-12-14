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
  .replaceAll('export function', 'function');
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

const orderNo = 'o202612071844411';
const orderCopyCalls = [];
const orderCopyDialogs = [];
let denyClipboard = false;
const copyOrderNo = new Function('uni', 'toast', 'console', `${nativeCopyTextSource}\nreturn copyOrderNo;`)(
  {
    setClipboardData(options) {
      orderCopyCalls.push(options.data);
      if (denyClipboard) options.fail({ errMsg: 'setClipboardData:fail system denied' });
      else options.success();
    },
    showModal(options) {
      orderCopyDialogs.push(options);
    },
  },
  (message) => toastCalls.push(message),
  { log() {}, error() {} },
);

copyOrderNo(orderNo);
assert.deepEqual(orderCopyCalls, [orderNo]);
assert.equal(toastCalls.at(-1), '复制成功!');
assert.equal(orderCopyDialogs.length, 0);
denyClipboard = true;
copyOrderNo(orderNo);
assert.deepEqual(orderCopyCalls, [orderNo, orderNo]);
assert.equal(orderCopyDialogs.length, 1);
assert.equal(orderCopyDialogs[0].editable, true);
assert.equal(orderCopyDialogs[0].content, orderNo, 'clipboard refusal must leave the exact order number available');

assert.match(listSource, /@longpress\.stop="sheep\.\$helper\.copyOrderNo\(order\.no\)"/);
assert.match(listSource, /@tap\.stop="sheep\.\$helper\.copyOrderNo\(order\.no\)"/);
assert.equal(detailSource.split('{{ state.orderInfo.no }}').length - 1, 1);
assert.match(detailSource, /<text\b[^>]*@tap\.stop="onCopy"[^>]*>\{\{ state\.orderInfo\.no \}\}/);
assert.match(detailSource, /<button\b[^>]*@tap\.stop="onCopy"[^>]*>\s*复制\s*<\/button>/);
const onCopySource = detailSource.match(/const onCopy = \(\) => \{[\s\S]*?\n  \};/)[0];
const orderInfo = { no: 'E20261214000123', id: 101 };
const onCopy = new Function('sheep', 'state', `${onCopySource}\nreturn onCopy;`)(
  { $helper: { copyText, copyOrderNo } },
  { orderInfo },
);
const beforeCopy = clipboardCalls.length;
onCopy();
assert.equal(clipboardCalls.length, beforeCopy + 1);
assert.equal(clipboardCalls.at(-1).data, orderInfo.no);
assert.equal(toastCalls.at(-1), '复制成功!');
clipboardCalls.at(-1).fail({ errMsg: 'setClipboardData:fail system denied' });
assert.equal(toastCalls.at(-1), '复制失败，请重试');
assert.equal(orderCopyDialogs.length, 1, 'detail should never open another dialog');
orderInfo.no = '';
onCopy();
assert.equal(clipboardCalls.length, beforeCopy + 1);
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
