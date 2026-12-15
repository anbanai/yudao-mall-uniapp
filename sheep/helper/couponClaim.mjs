export function applyOrdinaryCouponClaimResult(item, canTakeAgain) {
  if (canTakeAgain) {
    item.claimed = false;
    item.canTake = true;
    item.reasonCode = 'AVAILABLE';
    return;
  }
  item.claimed = true;
  item.canTake = false;
  item.reasonCode = 'TAKE_LIMIT_REACHED';
}
