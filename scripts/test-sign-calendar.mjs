import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCalendar, formatSignDate, signDate } from '../pages/app/sign-calendar.mjs';
import { createSignActions } from '../pages/app/sign-actions.mjs';

test('the sign-in date rolls over at midnight GMT+8, independent of device time zone', () => {
  assert.equal(signDate(Date.parse('2026-12-31T15:59:59Z')), '2026-12-31');
  assert.equal(signDate(Date.parse('2026-12-31T16:00:00Z')), '2027-01-01');
});

function setup(api) {
  const state = { overview: { todaySignIn: false, signedDates: [] }, popup: '' };
  return { state, ...createSignActions(state, api) };
}

test('network failure unlocks retry, double tap creates one record and failed refresh keeps it', async () => {
  let calls = 0;
  const { state, onSign } = setup({
    async createSignInRecord() {
      if (++calls === 1) throw new Error('offline');
      return { code: 0, data: { point: 5, day: 2 } };
    },
    async getSignInOverview() {
      throw new Error('offline');
    },
  });
  await onSign();
  assert.equal(state.signing, false);
  assert.equal(state.overview.todaySignIn, false);
  await Promise.all([onSign(), onSign()]);
  await onSign();
  assert.equal(calls, 2);
  assert.equal(state.overview.todaySignIn, true);
  assert.equal(state.overview.continuousDay, 2);
  assert.deepEqual(state.overview.signedDates, [signDate()]);
  assert.equal(state.popup, 'success');
});

test('a record created elsewhere refreshes the calendar without claiming a second reward', async () => {
  const { state, onSign } = setup({
    createSignInRecord: async () => ({ code: 1004010000 }),
    getSignInOverview: async () => ({
      code: 0,
      data: { rule: {}, todaySignIn: true, continuousDay: 3 },
    }),
  });
  await onSign();
  assert.equal(state.overview.todaySignIn, true);
  assert.equal(state.overview.continuousDay, 3);
  assert.equal(state.popup, '');
});

test('disabled activity clears stale state and can be reloaded', async () => {
  const { state, onSign, getOverview } = setup({
    createSignInRecord: async () => ({ code: 1004009000 }),
    getSignInOverview: async () => ({ code: 0, data: { rule: { dailyPoint: 5 } } }),
  });
  await onSign();
  assert.equal(state.overview, null);
  assert.equal(state.message, '签到活动还未开始');
  await getOverview();
  assert.equal(state.overview.rule.dailyPoint, 5);
});

test('November 2026 starts on Sunday and includes the 22nd exactly once', () => {
  const days = buildCalendar('2026-11', {
    rule: { periodStart: '2026-11-01', periodEnd: '2026-11-30' },
    signedDates: ['2026-11-22'],
  });
  assert.deepEqual(
    days.map((d) => d.day),
    Array.from({ length: 30 }, (_, i) => i + 1),
  );
  assert.deepEqual(
    days.filter((d) => d.signed).map((d) => d.day),
    [22],
  );
});

test('cross-month periods distinguish unavailable dates from unsigned days', () => {
  const overview = {
    rule: { periodStart: '2024-02-28', periodEnd: '2024-03-02' },
    signedDates: ['2024-02-29', '2024-03-01'],
  };
  const feb = buildCalendar('2024-02', overview);
  assert.equal(feb[4].day, 1);
  assert.equal(feb.at(-3).outside, true);
  assert.equal(feb.at(-2).outside, false);
  assert.equal(feb.at(-1).signed, true);
  const march = buildCalendar('2024-03', overview);
  assert.equal(march[5].signed, true);
  assert.equal(march[6].outside, false);
  assert.equal(march[7].outside, true);
  assert.equal(march.length, 36);
});

test('Jackson LocalDate arrays are normalized for period labels and calendar comparisons', () => {
  assert.equal(formatSignDate([2026, 12, 15]), '2026-12-15');
  assert.equal(formatSignDate('2026-12-15'), '2026-12-15');
  assert.equal(formatSignDate([2024, 2, 30]), '');

  const days = buildCalendar('2024-02', {
    rule: { periodStart: [2024, 2, 28], periodEnd: [2024, 3, 2] },
    signedDates: [
      [2024, 2, 29],
      [2024, 3, 1],
    ],
  });
  assert.equal(days.find((day) => day.key === '2024-02-27').outside, true);
  assert.equal(days.find((day) => day.key === '2024-02-28').outside, false);
  assert.equal(days.find((day) => day.key === '2024-02-29').signed, true);
  assert.doesNotThrow(() =>
    buildCalendar('2024-02', {
      rule: { periodStart: [2024, 2, 1], periodEnd: [2024, 2, 29] },
      signedDates: null,
    }),
  );
});
