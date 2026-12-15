import dayjs from 'dayjs';

// The sign-in service uses a fixed GMT+8 day boundary, not the device time zone.
export function signDate(now = Date.now()) {
  return new Date(now + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function buildCalendar(month, { rule, signedDates }) {
  const first = dayjs(month).startOf('month');
  const signed = new Set(signedDates);
  const days = Array.from({ length: first.day() }, (_, i) => ({ key: `blank-${i}` }));
  for (let day = 1; day <= first.daysInMonth(); day++) {
    const date = first.date(day).format('YYYY-MM-DD');
    const outside = date < rule.periodStart || date > rule.periodEnd;
    days.push({ key: date, day, outside, signed: !outside && signed.has(date) });
  }
  return days;
}
