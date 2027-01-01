type Plain = Record<string, unknown>;

const BLOCKED = new Set(["__proto__", "constructor", "prototype"]);

function isPlain(value: unknown): value is Plain {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}

export function deepMerge(target: Plain, source: Plain): Plain {
  const out: Plain = {};
  for (const key of Object.keys(target)) {
    if (!BLOCKED.has(key)) out[key] = target[key];
  }
  for (const key of Object.keys(source)) {
    if (BLOCKED.has(key)) continue;
    const value = source[key];
    if (isPlain(value)) out[key] = deepMerge(isPlain(out[key]) ? out[key] : {}, value);
    else if (Array.isArray(value)) out[key] = [...value];
    else out[key] = value;
  }
  return out;
}
