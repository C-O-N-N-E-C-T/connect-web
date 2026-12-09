/**
 * Admin timestamps in Turkey time. The backend stores and filters in UTC (ISO strings ending in `Z`);
 * the screens show and accept Turkey time so the administrator never converts by hand.
 *
 * Turkey has used a fixed UTC+3 offset with no daylight saving since 2016-09, so a constant offset
 * is used instead of `Intl` time-zone data: the result never depends on the browser's zone or ICU
 * build. Older timestamps (before 2016) would be off by one hour in summer; the system has none.
 */

export const TURKEY_OFFSET_MINUTES = 180;
const OFFSET_MS = TURKEY_OFFSET_MINUTES * 60_000;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

/** Shifts the instant so that its UTC getters return Turkey wall-clock parts. */
function toTurkeyWall(iso: string): Date | null {
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : new Date(ms + OFFSET_MS);
}

/** `GG.AA.YYYY SS:dd:ss` in Turkey time; null/undefined/'' -> "—"; an unparseable value is returned verbatim. */
export function formatTurkeyTime(iso: string | null | undefined): string {
  if (iso === null || iso === undefined || iso === '') return '—';
  const wall = toTurkeyWall(iso);
  if (!wall) return iso;
  return (
    `${pad(wall.getUTCDate())}.${pad(wall.getUTCMonth() + 1)}.${pad(wall.getUTCFullYear(), 4)} ` +
    `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}:${pad(wall.getUTCSeconds())}`
  );
}

/** `GG.AA.YYYY` or `GG.AA.YYYY SS:dd` (day first, Turkish order). */
const INPUT_PATTERN = /^(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}):(\d{2}))?$/;

/**
 * Converts a form value `GG.AA.YYYY SS:dd`, read as Turkey time, to a UTC ISO string ending in `Z`.
 * `start` -> the first instant of that minute, `end` -> its last MICROsecond (inclusive filter end:
 * Postgres timestamptz stores microseconds, so `:59.999Z` would miss e.g. `:59.9995`).
 * Without a time the whole day is meant: `start` -> 00:00, `end` -> 23:59.
 * Returns null for an invalid value or a date that does not exist (e.g. 30.02.2026, 24:00).
 */
export function turkeyInputToIso(value: string, edge: 'start' | 'end'): string | null {
  const match = INPUT_PATTERN.exec(value.trim());
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const hasTime = match[4] !== undefined;
  const hour = hasTime ? Number(match[4]) : edge === 'start' ? 0 : 23;
  const minute = hasTime ? Number(match[5]) : edge === 'start' ? 0 : 59;
  const wallMs = Date.UTC(year, month - 1, day, hour, minute);
  const wall = new Date(wallMs);
  if (
    Number.isNaN(wallMs) ||
    wall.getUTCFullYear() !== year ||
    wall.getUTCMonth() !== month - 1 ||
    wall.getUTCDate() !== day ||
    wall.getUTCHours() !== hour ||
    wall.getUTCMinutes() !== minute
  ) {
    return null;
  }
  const utc = new Date(wallMs - OFFSET_MS);
  const base =
    `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}` +
    `T${pad(utc.getUTCHours())}:${pad(utc.getUTCMinutes())}`;
  return edge === 'start' ? `${base}:00.000Z` : `${base}:59.999999Z`;
}

/** UTC ISO timestamp -> `GG.AA.YYYY SS:dd` in Turkey time (form value), or '' if invalid. */
export function isoToTurkeyInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const wall = toTurkeyWall(iso);
  if (!wall) return '';
  return (
    `${pad(wall.getUTCDate())}.${pad(wall.getUTCMonth() + 1)}.${pad(wall.getUTCFullYear(), 4)} ` +
    `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`
  );
}

/**
 * Typing mask for the date-time field: keeps the digits and puts the separators back
 * (`261120261330` -> `26.11.2026 13:30`). A separator is added only after the digit that follows
 * it, so backspace over a separator works naturally.
 */
export function maskTurkeyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8), digits.slice(8, 10), digits.slice(10, 12)];
  let out = parts[0];
  if (parts[1]) out += `.${parts[1]}`;
  if (parts[2]) out += `.${parts[2]}`;
  if (parts[3]) out += ` ${parts[3]}`;
  if (parts[4]) out += `:${parts[4]}`;
  return out;
}

const DAY_MS = 24 * 60 * 60_000;

/** `GG.AA.YYYY SS:dd` (form value) for an instant in milliseconds. */
function msToTurkeyInput(ms: number): string {
  return isoToTurkeyInput(new Date(ms).toISOString());
}

/** Start (00:00) of the Turkey calendar day `daysAgo` days before `nowMs`, as a form value. */
function turkeyDayStart(nowMs: number, daysAgo: number): string {
  const wall = nowMs + OFFSET_MS;
  const dayStartWall = Math.floor(wall / DAY_MS) * DAY_MS - daysAgo * DAY_MS;
  return msToTurkeyInput(dayStartWall - OFFSET_MS);
}

export type QuickRange = 'lastHour' | 'today' | 'yesterday' | 'last7Days';

export const QUICK_RANGE_LABELS: Record<QuickRange, string> = {
  lastHour: 'Son 1 saat',
  today: 'Bugün',
  yesterday: 'Dün',
  last7Days: 'Son 7 gün',
};

/** Form values (`GG.AA.YYYY SS:dd`, Turkey time) for a preset range; `to` '' means "until now". */
export function quickRangeInputs(range: QuickRange, nowMs: number): { from: string; to: string } {
  switch (range) {
    case 'lastHour':
      return { from: msToTurkeyInput(nowMs - 60 * 60_000), to: '' };
    case 'today':
      return { from: turkeyDayStart(nowMs, 0), to: '' };
    case 'yesterday':
      return { from: turkeyDayStart(nowMs, 1), to: turkeyDayStart(nowMs, 1).slice(0, 10) + ' 23:59' };
    case 'last7Days':
      return { from: turkeyDayStart(nowMs, 6), to: '' };
  }
}

/**
 * Short relative time for recent events ("az önce", "5 dk önce", "3 sa önce", "dün", "4 gün önce");
 * null when older than 7 days or in the future (then only the exact time is shown).
 */
export function relativeTurkeyTime(iso: string | null | undefined, nowMs: number): string | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return null;
  const diff = nowMs - ms;
  if (diff < -60_000) return null;
  if (diff < 60_000) return 'az önce';
  if (diff < 60 * 60_000) return `${Math.floor(diff / 60_000)} dk önce`;
  const days = Math.floor((nowMs + OFFSET_MS) / DAY_MS) - Math.floor((ms + OFFSET_MS) / DAY_MS);
  if (days === 0) return `${Math.floor(diff / (60 * 60_000))} sa önce`;
  if (days === 1) return 'dün';
  if (days < 7) return `${days} gün önce`;
  return null;
}
