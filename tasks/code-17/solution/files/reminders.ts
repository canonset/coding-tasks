export type Disambiguation = "earlier" | "later" | "reject";

const DAY = 24 * 60;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    formatters.set(timeZone, format);
  }
  return format;
}

/** The wall-clock time in the zone at an instant, both as minutes since 1970-01-01T00:00. */
function wallAt(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(new Date(instant * 60_000)).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) / 60_000;
}

const offsetAt = (instant: number, timeZone: string) => wallAt(instant, timeZone) - instant;
const iso = (instant: number) => new Date(instant * 60_000).toISOString().replace(/\.000Z$/, "Z");

function parseLocal(local: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) throw new RangeError(`Not a local date and time: ${local}`);
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute) / 60_000;
  if (new Date(wall * 60_000).toISOString().slice(0, 16) !== local) throw new RangeError(`Not a local date and time: ${local}`);
  return wall;
}

/** The instants showing this wall time, earliest first, and the zone's offsets just before and after it. */
function candidates(wall: number, timeZone: string) {
  const before = offsetAt(wall - DAY, timeZone);
  const after = offsetAt(wall + DAY, timeZone);
  const instants = [...new Set([wall - before, wall - after])].filter((t) => wallAt(t, timeZone) === wall).sort((a, b) => a - b);
  return { instants, before, after };
}

function resolve(wall: number, timeZone: string, overlap: Disambiguation, gap: Disambiguation): number {
  const { instants, before, after } = candidates(wall, timeZone);
  if (instants.length === 1) return instants[0];
  const choice = instants.length === 2 ? overlap : gap;
  if (choice === "reject") throw new RangeError(`The local time is ${instants.length === 2 ? "ambiguous" : "skipped"} in ${timeZone}`);
  if (instants.length === 2) return choice === "earlier" ? instants[0] : instants[1];
  // In a gap of length g = after - before: "earlier" shows the wall time minus g, "later" the wall time plus g.
  return choice === "earlier" ? wall - after : wall - before;
}

export function toLocal(instant: string, timeZone: string): string {
  const ms = Date.parse(instant);
  if (Number.isNaN(ms)) throw new RangeError(`Not an instant: ${instant}`);
  return new Date(wallAt(Math.floor(ms / 60_000), timeZone) * 60_000).toISOString().slice(0, 16);
}

export function toInstant(local: string, timeZone: string, disambiguation: Disambiguation): string {
  const wall = parseLocal(local);
  return iso(resolve(wall, timeZone, disambiguation, disambiguation));
}

export function nextReminders(at: string, weekdays: number[], timeZone: string, after: string, count: number): string[] {
  const start = Date.parse(after) / 60_000;
  const time = parseLocal(`1970-01-01T${at}`);
  const reminders: string[] = [];
  for (let day = Math.floor(wallAt(Math.floor(start), timeZone) / DAY); reminders.length < count; day++) {
    if (!weekdays.includes((day + 4) % 7)) continue;
    const instant = resolve(day * DAY + time, timeZone, "earlier", "later");
    if (instant > start) reminders.push(iso(instant));
  }
  return reminders;
}
