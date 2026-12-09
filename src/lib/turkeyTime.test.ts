import { describe, expect, it } from 'vitest';
import {
  formatTurkeyTime,
  isoToTurkeyInput,
  maskTurkeyInput,
  quickRangeInputs,
  relativeTurkeyTime,
  turkeyInputToIso,
} from './turkeyTime';

// Admin timestamps are shown and entered in Turkey time (UTC+3); the backend gets UTC `Z` strings.
describe('formatTurkeyTime', () => {
  it('formats a UTC timestamp in Turkey time', () => {
    expect(formatTurkeyTime('2026-11-26T09:05:03.123Z')).toBe('26.11.2026 12:05:03');
  });

  it('accepts offset timestamps', () => {
    expect(formatTurkeyTime('2026-11-26T12:05:03+03:00')).toBe('26.11.2026 12:05:03');
  });

  it('rolls over to the next day after 21:00 UTC', () => {
    expect(formatTurkeyTime('2026-12-31T21:30:00Z')).toBe('01.01.2027 00:30:00');
  });

  it('never rounds up to the next second', () => {
    expect(formatTurkeyTime('2026-12-31T20:59:59.999Z')).toBe('31.12.2026 23:59:59');
  });

  it('shows "—" for an empty value', () => {
    expect(formatTurkeyTime(null)).toBe('—');
    expect(formatTurkeyTime(undefined)).toBe('—');
    expect(formatTurkeyTime('')).toBe('—');
  });

  it('returns an unparseable value verbatim', () => {
    expect(formatTurkeyTime('garbage')).toBe('garbage');
  });
});

describe('turkeyInputToIso', () => {
  it('start: Turkey time minus three hours, first instant of the minute', () => {
    expect(turkeyInputToIso('26.11.2026 13:30', 'start')).toBe('2026-11-26T10:30:00.000Z');
  });

  it('end: last microsecond of the minute (inclusive filter end)', () => {
    expect(turkeyInputToIso('26.11.2026 13:30', 'end')).toBe('2026-11-26T10:30:59.999999Z');
  });

  it('moves to the previous UTC day before 03:00 Turkey time', () => {
    expect(turkeyInputToIso('01.01.2027 01:15', 'start')).toBe('2026-12-31T22:15:00.000Z');
  });

  it('without a time means the whole day: start 00:00, end 23:59', () => {
    expect(turkeyInputToIso('26.11.2026', 'start')).toBe('2026-11-25T21:00:00.000Z');
    expect(turkeyInputToIso('26.11.2026', 'end')).toBe('2026-11-26T20:59:59.999999Z');
  });

  it('rejects the year-first (ISO / datetime-local) order', () => {
    expect(turkeyInputToIso('2026-11-26T13:30', 'start')).toBeNull();
  });

  it.each(['', 'nope', '30.02.2026 10:00', '29.02.2026 00:00', '31.04.2026 10:00', '01.01.2026 24:00', '01.01.2026 10:60'])(
    'rejects %j',
    (value) => {
      expect(turkeyInputToIso(value, 'start')).toBeNull();
    },
  );
});

describe('isoToTurkeyInput', () => {
  it('round-trips with turkeyInputToIso', () => {
    for (const input of ['02.01.2026 03:04', '01.01.2027 01:15', '31.12.2026 23:59']) {
      expect(isoToTurkeyInput(turkeyInputToIso(input, 'start'))).toBe(input);
      expect(isoToTurkeyInput(turkeyInputToIso(input, 'end'))).toBe(input);
    }
  });

  it('returns "" for an invalid or empty value', () => {
    expect(isoToTurkeyInput('nope')).toBe('');
    expect(isoToTurkeyInput(null)).toBe('');
  });
});

describe('maskTurkeyInput', () => {
  it.each([
    ['2', '2'],
    ['26', '26'],
    ['261', '26.1'],
    ['26112026', '26.11.2026'],
    ['261120261', '26.11.2026 1'],
    ['261120261330', '26.11.2026 13:30'],
    ['26.11.2026 13:30', '26.11.2026 13:30'],
    ['26/11/2026 13.30', '26.11.2026 13:30'],
    ['26.', '26'],
    ['2611202613301', '26.11.2026 13:30'],
  ])('%j -> %j', (raw, masked) => {
    expect(maskTurkeyInput(raw)).toBe(masked);
  });
});

describe('quickRangeInputs (Turkey calendar days)', () => {
  // 09.12.2026 01:30 in Turkey = 08.12.2026 22:30 UTC: the Turkey day is already the 9th.
  const now = Date.parse('2026-12-08T22:30:00Z');

  it('last hour', () => {
    expect(quickRangeInputs('lastHour', now)).toEqual({ from: '09.12.2026 00:30', to: '' });
  });

  it('today starts at 00:00 Turkey time, not UTC', () => {
    expect(quickRangeInputs('today', now)).toEqual({ from: '09.12.2026 00:00', to: '' });
  });

  it('yesterday is the whole previous day', () => {
    expect(quickRangeInputs('yesterday', now)).toEqual({ from: '08.12.2026 00:00', to: '08.12.2026 23:59' });
  });

  it('last 7 days includes today', () => {
    expect(quickRangeInputs('last7Days', now)).toEqual({ from: '03.12.2026 00:00', to: '' });
  });
});

describe('relativeTurkeyTime', () => {
  const now = Date.parse('2026-12-09T18:00:00Z'); // 21:00 in Turkey

  it.each([
    ['2026-12-09T17:59:30Z', 'az önce'],
    ['2026-12-09T17:55:00Z', '5 dk önce'],
    ['2026-12-09T14:00:00Z', '4 sa önce'],
    ['2026-12-08T20:00:00Z', 'dün'],
    ['2026-12-05T10:00:00Z', '4 gün önce'],
  ])('%s -> %s', (iso, text) => {
    expect(relativeTurkeyTime(iso, now)).toBe(text);
  });

  it('uses Turkey days: 22:30 on the previous Turkey day is "dün" at 00:30', () => {
    expect(relativeTurkeyTime('2026-12-08T19:30:00Z', Date.parse('2026-12-08T21:30:00Z'))).toBe('dün');
  });

  it('returns null for old, future or invalid values', () => {
    expect(relativeTurkeyTime('2026-11-26T09:05:03Z', now)).toBeNull();
    expect(relativeTurkeyTime('2026-12-10T18:00:00Z', now)).toBeNull();
    expect(relativeTurkeyTime('nope', now)).toBeNull();
    expect(relativeTurkeyTime(null, now)).toBeNull();
  });
});
