const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function startOfDayShifted(now: Date, daysAgo: number): Date {
  const shifted = new Date(now.getTime() + COLOMBO_OFFSET_MS - daysAgo * 24 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const d = shifted.getUTCDate();
  const startShifted = Date.UTC(y, m, d, 0, 0, 0, 0);
  return new Date(startShifted - COLOMBO_OFFSET_MS);
}

export function startOfTodayColombo(now: Date): Date {
  return startOfDayShifted(now, 0);
}

export function startOfDaysAgoColombo(now: Date, days: number): Date {
  return startOfDayShifted(now, days);
}

export function startOf7DaysAgoColombo(now: Date): Date {
  return startOfDayShifted(now, 7);
}

export function startOf30DaysAgoColombo(now: Date): Date {
  return startOfDayShifted(now, 30);
}