import { describe, expect, it, vi } from 'vitest';
import { adminUser } from '../test/adminTestUtils';
import type { AdminApi, AdminUser } from '../services/adminApi';
import { DIRECTORY_MAX_PAGES, DIRECTORY_PAGE_SIZE, loadUserDirectory, matchesUser, shortId, userPickerText } from './userDirectory';

const users = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    adminUser({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, full_name: `Kişi ${String(i).padStart(4, '0')}` }),
  );

function apiOver(all: AdminUser[]) {
  return {
    listUsers: vi.fn<AdminApi['listUsers']>(async (page) => ({
      ok: true,
      status: 200,
      data: { users: all.slice(page.offset, page.offset + page.limit), limit: page.limit, offset: page.offset },
    })),
  };
}

describe('loadUserDirectory', () => {
  it('reads every page (backend max 100) and sorts by name in Turkish order', async () => {
    const all = [...users(150), adminUser({ id: 'z', full_name: 'Çağla' }), adminUser({ id: 'y', full_name: 'Cem' })];
    const api = apiOver(all);
    const result = await loadUserDirectory(api);
    expect(api.listUsers.mock.calls.map(([page]) => page)).toEqual([
      { limit: 100, offset: 0 },
      { limit: 100, offset: 100 },
    ]);
    expect(result.status).toBe('ready');
    expect(result.users).toHaveLength(152);
    const names = result.users.map((user) => user.full_name);
    expect(names.indexOf('Cem')).toBeLessThan(names.indexOf('Çağla'));
  });

  it('stops after the page limit and reports a truncated list', async () => {
    const api = apiOver(users(DIRECTORY_PAGE_SIZE * DIRECTORY_MAX_PAGES + 1));
    const result = await loadUserDirectory(api);
    expect(api.listUsers).toHaveBeenCalledTimes(DIRECTORY_MAX_PAGES);
    expect(result).toMatchObject({ status: 'ready', truncated: true });
  });

  it('reports an error when a page fails', async () => {
    const api = { listUsers: vi.fn<AdminApi['listUsers']>(async () => ({ ok: false, error: { kind: 'NETWORK' } }) as never) };
    expect(await loadUserDirectory(api)).toEqual({ status: 'error', users: [], truncated: false });
  });
});

describe('matching and display', () => {
  const user = adminUser({ full_name: 'İlker Işık', email: 'ilker@example.com' });

  it('matches every word in the name or e-mail with Turkish case rules', () => {
    expect(matchesUser(user, 'ilker')).toBe(true);
    expect(matchesUser(user, 'IŞIK')).toBe(true);
    expect(matchesUser(user, 'ışık example')).toBe(true);
    expect(matchesUser(user, 'ilker ayşe')).toBe(false);
    expect(matchesUser(user, '')).toBe(true);
  });

  it('matches the picker text of the chosen user (editing it keeps the user findable)', () => {
    expect(matchesUser(user, userPickerText(user))).toBe(true);
  });

  it('shortens ids', () => {
    expect(shortId('11111111-1111-4111-8111-111111111111')).toBe('11111111…');
    expect(shortId('abc')).toBe('abc');
  });
});
