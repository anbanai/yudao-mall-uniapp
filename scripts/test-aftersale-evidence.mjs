import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const source = readFileSync(new URL('../sheep/components/s-uploader/choose-and-upload-file.js', import.meta.url), 'utf8');
const getUploader = new Function('FileApi', 'uni', source
  .replace(/^import .*;$/gm, '')
  .replace('import.meta.env.SHOPRO_UPLOAD_TYPE', "'server'")
  .replace(/^export .*;$/gm, '') + '\nreturn chooseAndUploadFile;');

test('failed evidence uploads cannot emit an empty URL as a successful image', async () => {
  const choose = getUploader({ uploadFile: async () => ({ code: 400, msg: '图片格式错误' }) }, {
    chooseImage(options) {
      options.success({ tempFiles: [{ path: '/a.jpg', size: 500 }] });
    },
  });
  const files = await choose({ type: 'image', scene: 'product' });
  assert.equal(files[0].errMsg, '图片格式错误');
  assert.equal(files[0].url, undefined);
});

test('retains successful files when another file in the batch fails', async () => {
  const choose = getUploader({ uploadFile: async (path) => {
    if (path === '/a.jpg') throw new Error('网络连接失败');
    return { code: 0, data: 'https://example.org/b.jpg' };
  } }, {
    chooseImage(options) {
      options.success({ tempFiles: [{ path: '/a.jpg' }, { path: '/b.jpg' }] });
    },
  });
  const files = await choose({ type: 'image', scene: 'product' });
  assert.equal(files[0].errMsg, '网络连接失败');
  assert.equal(files[1].url, 'https://example.org/b.jpg');
});
