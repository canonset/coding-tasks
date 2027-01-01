export type Disambiguation = "earlier" | "later" | "reject";

function parts(date: Date, timeZone: string): Record<string, string> {
  const format = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  return Object.fromEntries(format.formatToParts(date).map((p) => [p.type, p.value]));
}

export function toLocal(instant: string, timeZone: string): string {
  const p = parts(new Date(instant), timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function toInstant(local: string, timeZone: string, disambiguation: Disambiguation): string {
  const guess = new Date(`${local}:00Z`);
  const shown = new Date(`${toLocal(guess.toISOString(), timeZone)}:00Z`);
  const offset = shown.getTime() - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString().replace(".000Z", "Z");
}

export function nextReminders(at: string, weekdays: number[], timeZone: string, after: string, count: number): string[] {
  const reminders: string[] = [];
  const day = new Date(after);
  day.setUTCHours(0, 0, 0, 0);
  while (reminders.length < count) {
    if (weekdays.includes(day.getUTCDay())) {
      const instant = toInstant(`${day.toISOString().slice(0, 10)}T${at}`, timeZone, "later");
      if (instant > after) reminders.push(instant);
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return reminders;
}
