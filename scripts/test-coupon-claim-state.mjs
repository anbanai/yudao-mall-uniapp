import assert from 'node:assert/strict';
import { applyOrdinaryCouponClaimResult } from '../sheep/helper/couponClaim.mjs';

const canTakeAgain = { claimed: false, canTake: true, reasonCode: 'AVAILABLE' };
applyOrdinaryCouponClaimResult(canTakeAgain, true);
assert.deepEqual(canTakeAgain, {
  claimed: false,
  canTake: true,
  reasonCode: 'AVAILABLE',
});

const limitReached = { claimed: false, canTake: true, reasonCode: 'AVAILABLE' };
applyOrdinaryCouponClaimResult(limitReached, false);
assert.deepEqual(limitReached, {
  claimed: true,
  canTake: false,
  reasonCode: 'TAKE_LIMIT_REACHED',
});

console.log('coupon claim state tests passed');
