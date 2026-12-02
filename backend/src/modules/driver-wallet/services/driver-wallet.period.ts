const IST_TIMEZONE = 'Asia/Kolkata';
const monthKeyFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: IST_TIMEZONE, year: 'numeric', month: '2-digit',
});
const monthLabelFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: IST_TIMEZONE, month: 'long',
});

// get IST YYYY-MM for a timestamp
export function istMonthOf(date: Date): string {
  const parts = monthKeyFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  return `${year}-${month}`;
}

// get UTC bounds for an IST YYYY-MM month
export function istMonthRange(month: string): { from: Date; to: Date } {
  const [year, monthNum] = month.split('-').map(Number);
  return {
    from: new Date(Date.UTC(year, monthNum - 1, 1, -5, -30)),
    to: new Date(Date.UTC(year, monthNum, 1, -5, -30)),
  };
}

// get current IST month key and UTC bounds
export function currentIstMonthRange(now: Date): { month: string; from: Date; to: Date } {
  const month = istMonthOf(now);
  return { month, ...istMonthRange(month) };
}

// list IST YYYY-MM months whose start timestamp falls within [from, to)
export function istMonthsStartingInRange(range: { from: Date; to: Date }): string[] {
  const startMonth = istMonthOf(range.from);
  let [year, month] = startMonth.split('-').map(Number);
  const months: string[] = [];

  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const start = istMonthRange(key).from;
    if (start >= range.to) break;
    if (start >= range.from) months.push(key);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

// format salary row title like "November salary"
export function formatSalaryTitle(month: string): string {
  const { from } = istMonthRange(month);
  const label = monthLabelFormatter.format(from);
  return `${label} salary`;
}
