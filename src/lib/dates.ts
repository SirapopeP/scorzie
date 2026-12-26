export const ONE_TIME_DATE_KEY = 'ONCE';

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMissionDateKey(frequency: string, date = new Date(), round = 1): string {
  if (frequency === 'DAILY') return getLocalDateKey(date);
  return round <= 1 ? ONE_TIME_DATE_KEY : `${ONE_TIME_DATE_KEY}-${round}`;
}
