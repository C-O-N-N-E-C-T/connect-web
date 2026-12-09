/**
 * OSP-72: user list (GET /admin/users) with paging and the create-user dialog.
 * Search (`?q`, `?role`, `?status`): the backend has no search, so while a filter is set the whole
 * user directory is loaded once and filtered and paged in the browser (admin/userDirectory).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { useAdminApi } from '../../admin/AdminApiContext';
import { adminErrorMessage } from '../../admin/adminErrors';
import { RoleTag } from '../../admin/Tags';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { PAGE_SIZE, pageRequest, readPage, splitPage } from '../../admin/pagination';
import { matchesUser, useUserDirectory } from '../../admin/userDirectory';
import { ROLE_LABELS } from '../../admin/labels';
import { AccountStatus } from '../../admin/StatusPill';
import { Pagination } from '../../components/Pagination';
import { Notice } from '../../components/Notice';
import { useDocumentTitle } from '../../components/useDocumentTitle';
import { formatTurkeyTime } from '../../lib/turkeyTime';
import type { AdminUser, CreateUserResponse } from '../../services/adminApi';
import { CreateUserDialog } from './CreateUserDialog';

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string | null }
  | { status: 'ready'; rows: AdminUser[]; hasNext: boolean; total?: number };

const STATUS_OPTIONS = { active: 'Etkin', inactive: 'Devre dışı' } as const;
type StatusFilter = keyof typeof STATUS_OPTIONS;

interface UserSearch {
  q: string;
  role: string;
  status: '' | StatusFilter;
}

function readUserSearch(params: URLSearchParams): UserSearch {
  const role = params.get('role') ?? '';
  const status = params.get('status') ?? '';
  return {
    q: params.get('q') ?? '',
    role: Object.prototype.hasOwnProperty.call(ROLE_LABELS, role) ? role : '',
    status: status === 'active' || status === 'inactive' ? status : '',
  };
}

/** Canonical query: q, role, status, page (page omitted when 1). */
function writeUserSearch(search: UserSearch, page: number): URLSearchParams {
  const params = new URLSearchParams();
  if (search.q !== '') params.set('q', search.q);
  if (search.role) params.set('role', search.role);
  if (search.status) params.set('status', search.status);
  if (page > 1) params.set('page', String(page));
  return params;
}

function matchesSearch(user: AdminUser, search: UserSearch): boolean {
  return (
    matchesUser(user, search.q) &&
    (!search.role || user.role === search.role) &&
    (!search.status || user.is_active === (search.status === 'active'))
  );
}

export function UsersPage() {
  const api = useAdminApi();
  const { session } = useAuth();
  const currentUserId = session?.user?.id;
  useDocumentTitle('Kullanıcılar', 'Yönetici Paneli');
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { page } = readPage(searchParams);
  const search = readUserSearch(searchParams);
  const filtering = search.q.trim() !== '' || search.role !== '' || search.status !== '';
  const canonicalQuery = writeUserSearch(search, page).toString();
  const [serverLoad, setLoad] = useState<Load>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const directory = useUserDirectory(api, { enabled: filtering, reloadKey });
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);
  const seq = useRef(0);

  useEffect(() => {
    if (canonicalQuery !== searchParams.toString()) setSearchParams(new URLSearchParams(canonicalQuery), { replace: true });
  }, [canonicalQuery, searchParams, setSearchParams]);

  useEffect(() => {
    if (filtering) return; // the directory serves the search
    const current = ++seq.current;
    setLoad({ status: 'loading' });
    void api.listUsers(pageRequest(page)).then((result) => {
      if (current !== seq.current) return; // a newer request owns the screen
      if (result.ok) setLoad({ status: 'ready', ...splitPage(result.data.users) });
      else setLoad({ status: 'error', message: adminErrorMessage(result.error, 'load') });
    });
  }, [api, page, reloadKey, filtering]);

  const filteredUsers = useMemo(
    () => (filtering ? directory.users.filter((user) => matchesSearch(user, search)) : []),
    // `search` is rebuilt every render; its three values are the real dependencies.
    [filtering, directory.users, search.q, search.role, search.status],
  );

  const load: Load = !filtering
    ? serverLoad
    : directory.status === 'loading'
      ? { status: 'loading' }
      : directory.status === 'error'
        ? { status: 'error', message: 'Kullanıcı listesi yüklenemedi.' }
        : {
            status: 'ready',
            rows: filteredUsers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
            hasNext: filteredUsers.length > page * PAGE_SIZE,
            total: filteredUsers.length,
          };

  function goTo(next: number) {
    setNotice(null);
    setSearchParams(writeUserSearch(search, next));
  }

  /** A search change starts again at page 1; `replace` keeps typing out of the history. */
  function setSearch(change: Partial<UserSearch>) {
    setSearchParams(writeUserSearch({ ...search, ...change }, 1), { replace: true });
  }

  function handleCreated(user: CreateUserResponse['user']) {
    setCreating(false);
    setNotice(`Hesap oluşturuldu: ${user.email}`);
    // The new account is the newest, so it is on page 1.
    if (page === 1 || filtering) setReloadKey((key) => key + 1);
    if (page !== 1) setSearchParams(writeUserSearch(search, 1));
  }

  return (
    <>
      <div className="admin-toolbar">
        <h2>Kullanıcılar</h2>
        <button
          type="button"
          className="button-primary"
          onClick={() => {
            setNotice(null);
            setCreating(true);
          }}
        >
          Yeni kullanıcı
        </button>
      </div>
      <form role="search" aria-label="Kullanıcı ara" className="filter-form user-search" onSubmit={(event) => event.preventDefault()}>
        <div className="filter-field user-search-text">
          <label htmlFor="users-q">Ara</label>
          <input
            id="users-q"
            type="search"
            autoComplete="off"
            placeholder="Ad, soyad veya e-posta"
            value={search.q}
            onChange={(event) => setSearch({ q: event.target.value })}
          />
        </div>
        <div className="filter-field">
          <label htmlFor="users-role">Rol</label>
          <select id="users-role" value={search.role} onChange={(event) => setSearch({ role: event.target.value })}>
            <option value="">Tümü</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-field">
          <label htmlFor="users-status">Durum</label>
          <select
            id="users-status"
            value={search.status}
            onChange={(event) => setSearch({ status: event.target.value as UserSearch['status'] })}
          >
            <option value="">Tümü</option>
            {Object.entries(STATUS_OPTIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {filtering && (
          <div className="filter-actions">
            <button type="button" className="button-secondary" onClick={() => setSearchParams(new URLSearchParams())}>
              Aramayı temizle
            </button>
          </div>
        )}
      </form>
      {notice && <Notice text={notice} onClose={closeNotice} />}
      {load.status === 'loading' && (
        <p role="status" className="loading">
          Yükleniyor…
        </p>
      )}
      {load.status === 'error' && load.message !== null && (
        <>
          <div role="alert" className="banner-error">
            {load.message}
          </div>
          <p>
            <button type="button" className="button-secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Tekrar dene
            </button>
          </p>
        </>
      )}
      {load.status === 'ready' && (
        <>
          {load.rows.length === 0 ? (
            <p className="empty-state">
              {page > 1 ? 'Bu sayfada kayıt yok.' : filtering ? 'Aramaya uyan kullanıcı yok.' : 'Henüz kullanıcı yok.'}
            </p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <caption className="visually-hidden">Kullanıcı listesi</caption>
                <thead>
                  <tr>
                    <th scope="col">Ad Soyad</th>
                    <th scope="col">E-posta</th>
                    <th scope="col">Rol</th>
                    <th scope="col">Durum</th>
                    <th scope="col">Oluşturulma (TR saati)</th>
                    <th scope="col">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {load.rows.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <span className="person-cell">
                          <ProfileAvatar size="xs" />
                          <span>
                            {user.full_name ?? '—'}
                            {user.id === currentUserId ? ' (siz)' : ''}
                          </span>
                        </span>
                      </td>
                      <td>{user.email ?? '—'}</td>
                      <td>
                        <RoleTag role={user.role} />
                      </td>
                      <td>
                        <AccountStatus active={user.is_active} />
                      </td>
                      <td>
                        <time dateTime={user.created_at}>{formatTurkeyTime(user.created_at)}</time>
                      </td>
                      <td>
                        <Link
                          to={`/admin/users/${encodeURIComponent(user.id)}`}
                          state={{ user, fromSearch: location.search }}
                          className="button-link button-link-sm"
                        >
                          Cihazlar ve hesap
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(load.rows.length > 0 || page > 1) && (
            <Pagination
              page={page}
              hasNext={load.hasNext}
              summary={
                load.rows.length > 0
                  ? `Kayıt ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + load.rows.length}` +
                    (load.total !== undefined ? ` / ${load.total} sonuç` : ` · sayfa başına ${PAGE_SIZE}`)
                  : undefined
              }
              onChange={goTo}
            />
          )}
        </>
      )}
      {creating && <CreateUserDialog onClose={() => setCreating(false)} onCreated={handleCreated} />}
    </>
  );
}
