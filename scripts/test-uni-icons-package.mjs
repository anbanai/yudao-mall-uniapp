import assert from 'node:assert/strict';
import { access, readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(projectRoot, 'dist/build/mp-weixin');
const iconsOutput = resolve(outputRoot, 'uni_modules/uni-icons/components/uni-icons');

await assert.rejects(
  access(resolve(iconsOutput, 'icons.js')),
  { code: 'ENOENT' },
  'APP-NVUE icon metadata should not be emitted into MP-WEIXIN',
);

const { size: wxssSize } = await stat(resolve(iconsOutput, 'uni-icons.wxss'));
assert.ok(
  wxssSize <= 20 * 1024,
  `MP-WEIXIN uni-icons styles should be at most 20 KB, received ${(
    wxssSize / 1024
  ).toFixed(1)} KB`,
);

const styles = await readFile(resolve(iconsOutput, 'uni-icons.wxss'), 'utf8');
const fontData = styles.match(/url\(data:font\/ttf;base64,([^)]*)\)/);
assert.ok(fontData, 'MP-WEIXIN must embed the icon font');
const font = Buffer.from(fontData[1], 'base64');
let cmap;
for (let index = 0; index < font.readUInt16BE(4); index++) {
  const table = 12 + index * 16;
  if (font.toString('ascii', table, table + 4) === 'cmap') cmap = font.readUInt32BE(table + 8);
}
assert.ok(cmap, 'icon font must include a character map');
let format4;
for (let index = 0; index < font.readUInt16BE(cmap + 2); index++) {
  const offset = cmap + font.readUInt32BE(cmap + 8 + index * 8);
  if (font.readUInt16BE(offset) === 4) format4 = offset;
}
assert.ok(format4, 'icon font must include its BMP character map');
const segmentCount = font.readUInt16BE(format4 + 6) / 2;
const glyphs = new Set();
for (let index = 0; index < segmentCount; index++) {
  const end = font.readUInt16BE(format4 + 14 + index * 2);
  const start = font.readUInt16BE(format4 + 16 + segmentCount * 2 + index * 2);
  const delta = font.readInt16BE(format4 + 16 + segmentCount * 4 + index * 2);
  const rangePosition = format4 + 16 + segmentCount * 6 + index * 2;
  const rangeOffset = font.readUInt16BE(rangePosition);
  for (let code = start; code <= end; code++) {
    let glyph = rangeOffset ? font.readUInt16BE(rangePosition + rangeOffset + (code - start) * 2) : code;
    if (!rangeOffset || glyph) glyph = (glyph + delta) & 0xffff;
    if (glyph) glyphs.add(code);
  }
}
for (const icon of ['compose', 'shop', 'upload', 'checkbox', 'heart', 'heart-filled', 'headphones']) {
  const code = styles.match(new RegExp(`\\.uniui-${icon}:before\\s*\\{\\s*content:\\s*"\\\\([\\da-f]+)"`));
  assert.ok(code, `missing icon style for ${icon}`);
  assert.ok(glyphs.has(parseInt(code[1], 16)), `MP-WEIXIN icon font is missing ${icon}`);
}

console.log('uni-icons mini program package checks passed');
