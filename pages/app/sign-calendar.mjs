import dayjs from 'dayjs';

// The sign-in service uses a fixed GMT+8 day boundary, not the device time zone.
export function signDate(now = Date.now()) {
  return new Date(now + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function formatDateParts(year, month, day) {
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth[month - 1]
  ) {
    return '';
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(
    2,
    '0',
  )}`;
}

export function formatSignDate(value) {
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!match) return '';
    return formatDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
  }
  if (Array.isArray(value) && value.length >= 3) {
    const [year, month, day] = value.map(Number);
    return formatDateParts(year, month, day);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return formatDateParts(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  return '';
}

export function buildCalendar(month, { rule, signedDates = [] }) {
  const first = dayjs(month).startOf('month');
  const signed = new Set(
    (Array.isArray(signedDates) ? signedDates : []).map(formatSignDate).filter(Boolean),
  );
  const periodStart = formatSignDate(rule?.periodStart);
  const periodEnd = formatSignDate(rule?.periodEnd);
  const days = Array.from({ length: first.day() }, (_, i) => ({ key: `blank-${i}` }));
  for (let day = 1; day <= first.daysInMonth(); day++) {
    const date = first.date(day).format('YYYY-MM-DD');
    const outside = (periodStart && date < periodStart) || (periodEnd && date > periodEnd);
    days.push({ key: date, day, outside, signed: !outside && signed.has(date) });
  }
  return days;
}
