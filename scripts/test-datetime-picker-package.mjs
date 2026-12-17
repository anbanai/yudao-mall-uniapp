import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(projectRoot, 'dist/build/mp-weixin');

async function exists(path) {
  try {
    await access(resolve(outputRoot, path));
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

assert.equal(
  await exists('uni_modules/uni-datetime-picker'),
  false,
  'uni-datetime-picker should not be emitted into the main package',
);

assert.ok(await exists('pages/user/components/uni-datetime-picker/uni-datetime-picker.js'));
assert.ok(
  !(await exists('pages/commission/components/uni-datetime-picker')),
  'disabled commission wallet should not pull in the date picker',
);

console.log('datetime picker subpackage checks passed');
