// Minimal 5-field cron matcher (UTC). Supports: *, N, A-B, A-B/S, */S, N/S and comma lists.
// Fields: minute hour day-of-month month day-of-week (0-7, 7 = Sunday).

export type ParsedCron = {
  minute: Set<number>;
  hour: Set<number>;
  dom: Set<number>;
  month: Set<number>;
  dow: Set<number>;
  domStar: boolean;
  dowStar: boolean;
};

function parseField(expr: string, min: number, max: number): Set<number> | null {
  const out = new Set<number>();
  for (const part of expr.split(",")) {
    if (!part) return null;
    const [rangeRaw, stepRaw, extra] = part.split("/");
    if (extra !== undefined) return null;
    let step = 1;
    if (stepRaw !== undefined) {
      if (!/^\d+$/.test(stepRaw)) return null;
      step = Number(stepRaw);
      if (step < 1) return null;
    }
    let lo: number;
    let hi: number;
    if (rangeRaw === "*") {
      lo = min;
      hi = max;
    } else if (/^\d+$/.test(rangeRaw)) {
      lo = Number(rangeRaw);
      hi = stepRaw !== undefined ? max : lo;
    } else if (/^\d+-\d+$/.test(rangeRaw)) {
      const [a, b] = rangeRaw.split("-").map(Number);
      lo = a;
      hi = b;
    } else {
      return null;
    }
    if (lo < min || hi > max || lo > hi) return null;
    for (let v = lo; v <= hi; v += step) out.add(v);
  }
  return out.size > 0 ? out : null;
}

export function parseCron(expr: string): ParsedCron | null {
  if (typeof expr !== "string") return null;
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const minute = parseField(parts[0], 0, 59);
  const hour = parseField(parts[1], 0, 23);
  const dom = parseField(parts[2], 1, 31);
  const month = parseField(parts[3], 1, 12);
  const dowRaw = parseField(parts[4], 0, 7);
  if (!minute || !hour || !dom || !month || !dowRaw) return null;
  const dow = new Set<number>([...dowRaw].map((d) => (d === 7 ? 0 : d)));
  return { minute, hour, dom, month, dow, domStar: parts[2] === "*", dowStar: parts[4] === "*" };
}

export function isValidCron(expr: string): boolean {
  return parseCron(expr) !== null;
}

function matchesMinute(c: ParsedCron, d: Date): boolean {
  if (!c.minute.has(d.getUTCMinutes()) || !c.hour.has(d.getUTCHours()) || !c.month.has(d.getUTCMonth() + 1)) return false;
  const domOk = c.dom.has(d.getUTCDate());
  const dowOk = c.dow.has(d.getUTCDay());
  // Standard cron: if both day fields are restricted, either may match; otherwise both must.
  if (!c.domStar && !c.dowStar) return domOk || dowOk;
  return domOk && dowOk;
}

/** Returns the latest scheduled minute inside (now - windowMinutes, now], or null. */
export function cronFiredInWindow(c: ParsedCron, now: Date, windowMinutes: number): Date | null {
  const base = Math.floor(now.getTime() / 60000) * 60000;
  const span = Math.max(1, Math.min(Math.floor(windowMinutes), 24 * 60));
  for (let i = 0; i < span; i += 1) {
    const t = new Date(base - i * 60000);
    if (matchesMinute(c, t)) return t;
  }
  return null;
}