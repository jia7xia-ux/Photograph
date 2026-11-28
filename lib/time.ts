export const TIME_ZONE = "Asia/Singapore";

function parts(date: Date) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return o;
}

/** Today's date in Singapore as YYYY-MM-DD. */
export function sgToday(now: Date = new Date()): string {
  const p = parts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Current Singapore time as HH:MM. */
export function sgNowTime(now: Date = new Date()): string {
  const p = parts(now);
  return `${p.hour}:${p.minute}`;
}

/** "10:30:00" or "10:30" -> "10:30" */
export function normaliseSlot(slot: string): string {
  return slot.slice(0, 5);
}

export function isSlotInPast(date: string, slot: string, now: Date = new Date()): boolean {
  const today = sgToday(now);
  if (date < today) return true;
  if (date > today) return false;
  return normaliseSlot(slot) <= sgNowTime(now);
}

export function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Calendar cells for a month, Sunday first. null = padding cell. */
export function monthGrid(year: number, month1: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month1 - 1, 1));
  const days = new Date(Date.UTC(year, month1, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first.getUTCDay()).fill(null);
  for (let d = 1; d <= days; d++) {
    cells.push(`${year}-${String(month1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-SG", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeSG(iso: string): string {
  return new Date(iso).toLocaleString("en-SG", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "2026-11-26T14:05" typed in Singapore time -> ISO timestamp (UTC). */
export function sgLocalToIso(local: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error("Invalid date-time");
  return new Date(`${local}:00+08:00`).toISOString();
}
