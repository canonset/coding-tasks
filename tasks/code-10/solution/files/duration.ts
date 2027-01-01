const UNITS: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
const PART = /^(\d+)(ms|s|m|h|d)/;

export function parseDuration(text: string): number {
  let rest = text.replace(/\s+/g, "");
  if (!rest) throw new RangeError(`Invalid duration: "${text}"`);
  let total = 0;
  while (rest) {
    const match = PART.exec(rest);
    if (!match) throw new RangeError(`Invalid duration: "${text}"`);
    total += Number(match[1]) * UNITS[match[2]];
    rest = rest.slice(match[0].length);
  }
  return total;
}
