import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('DIY renderer registers the member shop component', async () => {
  const source = await read('../sheep/components/s-block-item/s-block-item.vue');
  assert.match(source, /type === 'MemberShop'/);
  assert.match(source, /<s-member-shop/);
});

test('member shop component requests only eligible products and links to the full list', async () => {
  const source = await read('../sheep/components/s-member-shop/s-member-shop.vue');
  assert.match(source, /buildMemberShopQuery\(props\.data\)/);
  assert.match(source, /\/pages\/goods\/list/);
  assert.match(source, /s-goods-shelves/);
  const query = await read('../sheep/components/s-member-shop/member-shop.mjs');
  assert.match(query, /memberShop:\s*true/);
});
