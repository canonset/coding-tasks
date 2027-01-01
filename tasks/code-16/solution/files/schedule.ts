export interface Installment {
  dueDate: string;
  amountCents: number;
}

const DAY_MS = 86_400_000;

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parseDate(text: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${text}`);
  const [year, month, day] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) throw new RangeError(`Not a calendar date: ${text}`);
  return { year, month, day };
}

const toDay = (date: CalendarDate) => Date.UTC(date.year, date.month - 1, date.day) / DAY_MS;

function fromDay(day: number): CalendarDate {
  const date = new Date(day * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

const format = (date: CalendarDate) => `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;

function adjust(date: CalendarDate, holidays: Set<string>): string {
  const isBusinessDay = (day: number) => {
    const weekday = new Date(day * DAY_MS).getUTCDay();
    return weekday !== 0 && weekday !== 6 && !holidays.has(format(fromDay(day)));
  };
  const day = toDay(date);
  if (isBusinessDay(day)) return format(date);
  let next = day + 1;
  while (!isBusinessDay(next)) next++;
  const following = fromDay(next);
  if (following.year === date.year && following.month === date.month) return format(following);
  let previous = day - 1;
  while (!isBusinessDay(previous)) previous--;
  return format(fromDay(previous));
}

export function installments(totalCents: number, count: number, firstDue: string, holidays: string[]): Installment[] {
  const first = parseDate(firstDue);
  const closed = new Set(holidays.map((holiday) => format(parseDate(holiday))));
  const monthEnd = first.day === daysInMonth(first.year, first.month);
  const base = Math.floor(totalCents / count);
  const extra = totalCents % count;
  return Array.from({ length: count }, (_, i) => {
    const index = first.month - 1 + i;
    const year = first.year + Math.floor(index / 12);
    const month = (index % 12) + 1;
    const length = daysInMonth(year, month);
    const day = monthEnd ? length : Math.min(first.day, length);
    return { dueDate: adjust({ year, month, day }, closed), amountCents: base + (i < extra ? 1 : 0) };
  });
}
