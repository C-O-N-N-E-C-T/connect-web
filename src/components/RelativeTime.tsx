import { useEffect, useState } from 'react';
import { relativeTurkeyTime } from '../lib/turkeyTime';

/** Refresh interval of relative times ("5 dk önce"). */
const TICK_MS = 60_000;

/**
 * Muted "5 dk önce" line under an exact time (only for the last 7 days). The exact time stays the
 * primary value: audit times must be precise; the relative one only speeds up reading.
 */
export function RelativeTime({ iso }: { iso: string | null | undefined }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  const text = relativeTurkeyTime(iso, now);
  return text ? <span className="cell-sub">{text}</span> : null;
}
