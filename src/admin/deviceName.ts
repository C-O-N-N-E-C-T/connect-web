/**
 * Readable device names. The web panel registers its device with the browser's User-Agent as the
 * name ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 …"), which is database text,
 * not something to show. A User-Agent is turned into "Chrome · Windows"; any other name (e.g. a
 * phone model sent by the mobile app) is shown as it is. The raw value stays available as a tooltip.
 */

const BROWSERS: ReadonlyArray<[RegExp, string]> = [
  [/\bEdg(?:e|A|iOS)?\//, 'Edge'],
  [/\b(?:OPR|Opera)\//, 'Opera'],
  [/\bSamsungBrowser\//, 'Samsung Internet'],
  [/\b(?:Firefox|FxiOS)\//, 'Firefox'],
  [/\b(?:Chrome|CriOS|Chromium)\//, 'Chrome'],
  [/\bVersion\/[\d.]+.*\bSafari\//, 'Safari'],
  [/\bokhttp\//i, 'CONNECT mobil'],
  [/\bDalvik\//, 'Android uygulaması'],
];

const SYSTEMS: ReadonlyArray<[RegExp, string]> = [
  [/\bWindows NT\b/, 'Windows'],
  [/\bAndroid\b/, 'Android'],
  [/\b(?:iPhone|iPad|iPod)\b/, 'iOS'],
  [/\bMac OS X\b|\bMacintosh\b/, 'macOS'],
  [/\bCrOS\b/, 'ChromeOS'],
  [/\bLinux\b/, 'Linux'],
];

const USER_AGENT = /^(?:Mozilla|Dalvik|okhttp)\//i;

function first(table: ReadonlyArray<[RegExp, string]>, text: string): string | null {
  return table.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** "Chrome · Windows" for a User-Agent, the name itself otherwise, null for no name. */
export function friendlyDeviceName(raw: string | null | undefined): string | null {
  const name = raw?.trim();
  if (!name) return null;
  if (!USER_AGENT.test(name)) return name;
  const parts = [first(BROWSERS, name), first(SYSTEMS, name)].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : 'Tarayıcı';
}
