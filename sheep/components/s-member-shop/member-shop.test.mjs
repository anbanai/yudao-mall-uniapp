import assert from 'node:assert/strict';
import test from 'node:test';

import { buildMemberShopQuery } from './member-shop.mjs';

test('member shop query always requests eligible products and clamps page size', () => {
  assert.deepEqual(buildMemberShopQuery({ pageSize: 200 }), {
    pageNo: 1,
    pageSize: 50,
    memberShop: true,
  });
});

test('member shop query maps supported sorting options to the app API', () => {
  assert.deepEqual(buildMemberShopQuery({ pageSize: 8, sortType: 'priceAsc' }), {
    pageNo: 1,
    pageSize: 8,
    memberShop: true,
    sortField: 'price',
    sortAsc: true,
  });
});

test('member shop query falls back to its page size for malformed values', () => {
  assert.equal(buildMemberShopQuery({ pageSize: 'invalid' }).pageSize, 12);
});
