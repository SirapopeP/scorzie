export const ONE_TIME_DATE_KEY = 'ONCE';
export const FAMILY_TIME_ZONE = 'Asia/Bangkok';

const familyDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: FAMILY_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getLocalDateKey(date = new Date()): string {
  return familyDateFormatter.format(date);
}

function nextDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const nextYear = next.getUTCFullYear();
  const nextMonth = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nextDay = String(next.getUTCDate()).padStart(2, '0');
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function getFamilyWeekday(dateKey: string): number {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: FAMILY_TIME_ZONE,
    weekday: 'short',
  }).format(new Date(`${dateKey}T12:00:00+07:00`));
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
}

export function getFamilyDayRange(dateKey: string): { start: Date; end: Date } {
  return {
    start: new Date(`${dateKey}T00:00:00+07:00`),
    end: new Date(`${nextDateKey(dateKey)}T00:00:00+07:00`),
  };
}

export function getFamilyMonthRange(monthKey: string): { start: Date; end: Date } {
  const [year, month] = monthKey.split('-').map(Number);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonthKey = `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
  return {
    start: new Date(`${monthKey}-01T00:00:00+07:00`),
    end: new Date(`${nextMonthKey}-01T00:00:00+07:00`),
  };
}

export function getMissionDateKey(frequency: string, date = new Date(), round = 1): string {
  if (frequency === 'DAILY') return getLocalDateKey(date);
  return round <= 1 ? ONE_TIME_DATE_KEY : `${ONE_TIME_DATE_KEY}-${round}`;
}
