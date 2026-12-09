import { describe, expect, it } from 'vitest';
import { friendlyDeviceName } from './deviceName';

describe('friendlyDeviceName', () => {
  it.each([
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 'Chrome · Windows'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0', 'Edge · Windows'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15', 'Safari · macOS'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox · Linux'],
    ['Mozilla/5.0 (Linux; Android 14; SM-A515F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', 'Chrome · Android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', 'Safari · iOS'],
    ['okhttp/4.12.0', 'CONNECT mobil'],
    ['Mozilla/5.0', 'Tarayıcı'],
  ])('%s -> %s', (raw, name) => {
    expect(friendlyDeviceName(raw)).toBe(name);
  });

  it('keeps a real device name as it is', () => {
    expect(friendlyDeviceName('Saha telefonu')).toBe('Saha telefonu');
    expect(friendlyDeviceName('Samsung SM-A515F')).toBe('Samsung SM-A515F');
  });

  it('returns null for no name', () => {
    expect(friendlyDeviceName(null)).toBeNull();
    expect(friendlyDeviceName('  ')).toBeNull();
  });
});
