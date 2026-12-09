/**
 * Admin user directory for the audit-log screen: the actor / target pickers search it by name or
 * e-mail, and the table shows names instead of ids. The backend has no search endpoint, so the list
 * is read page by page (GET /admin/users, at most 100 per page) and searched in the browser.
 */
import { useEffect, useState } from 'react';
import type { AdminApi, AdminUser } from '../services/adminApi';

/** Backend maximum for `limit`. */
export const DIRECTORY_PAGE_SIZE = 100;
/** Stop after this many pages (2000 users); the picker says the list may be incomplete. */
export const DIRECTORY_MAX_PAGES = 20;

export type UserDirectory =
  | { status: 'loading'; users: AdminUser[]; truncated: false }
  | { status: 'error'; users: AdminUser[]; truncated: false }
  | { status: 'ready'; users: AdminUser[]; truncated: boolean };

export async function loadUserDirectory(api: Pick<AdminApi, 'listUsers'>): Promise<UserDirectory> {
  const users: AdminUser[] = [];
  for (let pageIndex = 0; pageIndex < DIRECTORY_MAX_PAGES; pageIndex++) {
    const result = await api.listUsers({ limit: DIRECTORY_PAGE_SIZE, offset: pageIndex * DIRECTORY_PAGE_SIZE });
    if (!result.ok) return { status: 'error', users: [], truncated: false };
    users.push(...result.data.users);
    if (result.data.users.length < DIRECTORY_PAGE_SIZE) return { status: 'ready', users: sortUsers(users), truncated: false };
  }
  return { status: 'ready', users: sortUsers(users), truncated: true };
}

/**
 * Loads the directory while `enabled` (the users page only needs it during a search); a new
 * `reloadKey` loads it again (e.g. after a user was created).
 */
export function useUserDirectory(
  api: Pick<AdminApi, 'listUsers'>,
  { enabled = true, reloadKey = 0 }: { enabled?: boolean; reloadKey?: number } = {},
): UserDirectory {
  const [directory, setDirectory] = useState<UserDirectory>({ status: 'loading', users: [], truncated: false });
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setDirectory({ status: 'loading', users: [], truncated: false });
    void loadUserDirectory(api).then((next) => {
      if (!cancelled) setDirectory(next);
    });
    return () => {
      cancelled = true;
    };
  }, [api, enabled, reloadKey]);
  return directory;
}

function sortUsers(users: AdminUser[]): AdminUser[] {
  return [...users].sort((a, b) => userDisplayName(a).localeCompare(userDisplayName(b), 'tr'));
}

/** Name, else e-mail, else the short id. */
export function userDisplayName(user: AdminUser): string {
  return user.full_name?.trim() || user.email?.trim() || shortId(user.id);
}

/** `Ayşe Yılmaz · ayse@example.com` (the picker's input text once a user is chosen). */
export function userPickerText(user: AdminUser): string {
  const name = user.full_name?.trim();
  const email = user.email?.trim();
  return name && email ? `${name} · ${email}` : userDisplayName(user);
}

/** First 8 characters of a UUID (`1111111…`); the full id goes in a `title`. */
export function shortId(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}…` : id;
}

const fold = (text: string) => text.toLocaleLowerCase('tr');

/** Every word of the query must appear in the name or e-mail (Turkish case rules: İ/i, I/ı). */
export function matchesUser(user: AdminUser, query: string): boolean {
  const haystack = fold(`${user.full_name ?? ''} ${user.email ?? ''}`);
  const words = fold(query)
    .split(/[\s·]+/)
    .filter((word) => word !== '');
  return words.every((word) => haystack.includes(word));
}
