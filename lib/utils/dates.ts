export function toISODateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function addDaysISO(isoDateLocal: string, days: number): string {
  const [y, m, d] = isoDateLocal.split('-').map((x) => Number(x));
  const date = new Date(y, m - 1, d);
  return toISODateLocal(addDays(date, days));
}

export function lastNDatesISO(n: number, fromDate = new Date()): string[] {
  const dates: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    dates.push(toISODateLocal(addDays(fromDate, -i)));
  }
  return dates;
}

