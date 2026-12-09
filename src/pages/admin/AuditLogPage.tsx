/**
 * OSP-72: audit log (GET /admin/audit-logs) with filters and paging in the URL. The URL and the
 * backend use UTC; the screen shows and accepts Turkey time. `from` and `to` are inclusive, `to` up
 * to the end of the chosen minute. Actor and target are picked by name / e-mail (user directory);
 * database names (action enum, column names) are never shown.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAdminApi } from '../../admin/AdminApiContext';
import { adminErrorMessage } from '../../admin/adminErrors';
import {
  draftFromFilters,
  EMPTY_DRAFT,
  hasActiveFilters,
  readAuditSearch,
  validateDraft,
  writeAuditSearch,
  type AuditFilterDraft,
  type DraftErrors,
} from '../../admin/auditFilters';
import { ACTION_TYPE_GROUPS, ACTION_TYPE_LABELS } from '../../admin/labels';
import { ActionTag, RoleTag } from '../../admin/Tags';
import { shortId, userDisplayName, useUserDirectory } from '../../admin/userDirectory';
import { UserPicker } from '../../admin/UserPicker';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { PAGE_SIZE, pageRequest, splitPage } from '../../admin/pagination';
import { Pagination } from '../../components/Pagination';
import {
  formatTurkeyTime,
  maskTurkeyInput,
  QUICK_RANGE_LABELS,
  quickRangeInputs,
  type QuickRange,
} from '../../lib/turkeyTime';
import { friendlyDeviceName } from '../../admin/deviceName';
import { useDeviceNames } from '../../admin/useDeviceNames';
import { RelativeTime } from '../../components/RelativeTime';
import { useDocumentTitle } from '../../components/useDocumentTitle';
import type { AdminUser, AuditLogEntry, AuditLogFilters } from '../../services/adminApi';

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string | null }
  | { status: 'ready'; rows: AuditLogEntry[]; hasNext: boolean };

type DraftField = keyof AuditFilterDraft;
const FIELD_ORDER: DraftField[] = ['action_type', 'actor_user_id', 'target_record_id', 'from', 'to'];
const FIELD_LABELS: Record<DraftField, string> = {
  action_type: 'İşlem türü',
  actor_user_id: 'İşlemi yapan',
  target_record_id: 'Etkilenen kişi veya kayıt',
  from: 'Başlangıç',
  to: 'Bitiş',
};
const FIELD_HINTS: Partial<Record<DraftField, string>> = {
  actor_user_id: 'Ad, soyad veya e-posta yazıp listeden seçin.',
  target_record_id: 'Kullanıcı seçin ya da kazazede kaydı kimliğini yapıştırın.',
  from: 'GG.AA.YYYY SS:dd. Saat yazılmazsa 00:00 alınır.',
  to: 'GG.AA.YYYY SS:dd. Saat yazılmazsa 23:59 alınır.',
};

/** Name (and e-mail) of a known user; a short id otherwise, the full id in the tooltip. */
function PersonCell({ id, user }: { id: string | null; user: AdminUser | undefined }) {
  if (!id) return <>—</>;
  if (!user) {
    return (
      <code className="id-chip" title={id}>
        {shortId(id)}
      </code>
    );
  }
  // The whole chip is the link: not a blue underlined text, but it shows it can be opened (hover,
  // border, arrow) and says so in the tooltip.
  return (
    <Link
      to={`/admin/users/${encodeURIComponent(user.id)}`}
      state={{ user }}
      className="person-link"
      title="Kullanıcı sayfasını aç"
    >
      <ProfileAvatar size="xs" />
      <span className="person-link-text">
        <span className="person-link-name">{userDisplayName(user)}</span>
        {user.full_name && user.email && <span className="cell-sub">{user.email}</span>}
      </span>
    </Link>
  );
}

/** Readable device name when the actor's devices are known; a short id otherwise. */
function DeviceCell({ id, name }: { id: string | null; name: string | null | undefined }) {
  if (!id) return <>—</>;
  const friendly = friendlyDeviceName(name);
  if (!friendly) {
    return (
      <code className="id-chip" title={id}>
        {shortId(id)}
      </code>
    );
  }
  return (
    <span className="device-name" title={`${name} (${id})`}>
      {friendly}
    </span>
  );
}

export function AuditLogPage() {
  const api = useAdminApi();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawSearch = searchParams.toString();
  const parsed = useMemo(() => readAuditSearch(new URLSearchParams(rawSearch)), [rawSearch]);
  const { filters, page, changed } = parsed;
  const canonicalKey = parsed.canonical.toString();
  const [draft, setDraft] = useState<AuditFilterDraft>(() => draftFromFilters(filters));
  const [draftErrors, setDraftErrors] = useState<DraftErrors>({});
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const seq = useRef(0);
  const refs = useRef<Partial<Record<DraftField, HTMLInputElement | HTMLSelectElement | null>>>({});
  const directory = useUserDirectory(api);
  const usersById = useMemo(() => new Map(directory.users.map((user) => [user.id.toLowerCase(), user])), [directory.users]);
  const findUser = (id: string | null) => (id ? usersById.get(id.toLowerCase()) : undefined);
  const rows = load.status === 'ready' ? load.rows : [];
  const deviceName = useDeviceNames(
    api,
    rows.map((log) => log.actor_user_id),
  );
  useDocumentTitle('Denetim kayıtları', 'Yönetici Paneli');

  useEffect(() => {
    if (changed) setSearchParams(parsed.canonical, { replace: true });
  }, [changed, parsed, setSearchParams]);

  // The form shows what the URL filters by (back / forward, links from the user page).
  useEffect(() => {
    setDraft(draftFromFilters(readAuditSearch(new URLSearchParams(canonicalKey)).filters));
    setDraftErrors({});
  }, [canonicalKey]);

  useEffect(() => {
    const current = ++seq.current;
    const { filters: active, page: activePage } = readAuditSearch(new URLSearchParams(canonicalKey));
    setLoad({ status: 'loading' });
    void api.listAuditLogs(active, pageRequest(activePage)).then((result) => {
      if (current !== seq.current) return;
      if (result.ok) setLoad({ status: 'ready', ...splitPage(result.data.logs) });
      else setLoad({ status: 'error', message: adminErrorMessage(result.error, 'load') });
    });
  }, [api, canonicalKey, reloadKey]);

  function navigate(next: URLSearchParams) {
    if (next.toString() === canonicalKey) setReloadKey((key) => key + 1);
    else setSearchParams(next);
  }

  /**
   * Applies a draft right away (select change, user picked, quick range). Invalid fields (e.g. a
   * half-typed date) are shown and nothing is requested; the Filtrele button remains for the dates.
   */
  function apply(next: AuditFilterDraft) {
    const result = validateDraft(next);
    if (!result.ok) {
      setDraftErrors(result.errors);
      return;
    }
    setDraftErrors({});
    navigate(writeAuditSearch(result.filters, 1));
  }

  function removeFilter(key: keyof AuditLogFilters) {
    const rest = { ...filters };
    delete rest[key];
    navigate(writeAuditSearch(rest, 1));
  }

  function applyQuickRange(range: QuickRange) {
    const next = { ...draft, ...quickRangeInputs(range, Date.now()) };
    setDraft(next);
    apply(next);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = validateDraft(draft);
    if (!result.ok) {
      setDraftErrors(result.errors);
      const first = FIELD_ORDER.find((field) => result.errors[field]);
      if (first) refs.current[first]?.focus();
      return;
    }
    setDraftErrors({});
    navigate(writeAuditSearch(result.filters, 1));
  }

  function handleClear() {
    setDraft(EMPTY_DRAFT);
    setDraftErrors({});
    navigate(new URLSearchParams());
  }

  const setField = (name: DraftField, value: string) => setDraft((current) => ({ ...current, [name]: value }));

  function describedBy(name: DraftField) {
    const ids = [FIELD_HINTS[name] ? `audit-${name}-hint` : null, draftErrors[name] ? `audit-${name}-error` : null];
    return ids.filter(Boolean).join(' ') || undefined;
  }

  function inputProps(name: DraftField) {
    return {
      id: `audit-${name}`,
      name,
      value: draft[name],
      'aria-invalid': draftErrors[name] ? true : undefined,
      'aria-describedby': describedBy(name),
      onChange: (event: { target: { value: string } }) => setField(name, event.target.value),
    };
  }

  function pickerProps(name: 'actor_user_id' | 'target_record_id') {
    return {
      id: `audit-${name}`,
      name,
      value: draft[name],
      users: directory.users,
      invalid: Boolean(draftErrors[name]),
      describedBy: describedBy(name),
      inputRef: (el: HTMLInputElement | null) => void (refs.current[name] = el),
      onChange: (value: string) => {
        setField(name, value);
        // Emptying the field removes that filter at once.
        if (value === '' && filters[name]) apply({ ...draft, [name]: '' });
      },
      onCommit: (value: string) => apply({ ...draft, [name]: value }),
    };
  }

  /** Day-first date-time field; the browser's datetime-local would follow the browser language (mm/dd/yyyy). */
  function dateInput(name: 'from' | 'to', placeholder: string) {
    return (
      <input
        ref={(el) => void (refs.current[name] = el)}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={16}
        placeholder={placeholder}
        {...inputProps(name)}
        onChange={(event) => setField(name, maskTurkeyInput(event.target.value))}
      />
    );
  }

  function fieldBlock(name: DraftField, control: ReactNode) {
    return (
      <div className="filter-field">
        <label htmlFor={`audit-${name}`}>{FIELD_LABELS[name]}</label>
        {control}
        {FIELD_HINTS[name] && (
          <p id={`audit-${name}-hint`} className="field-hint">
            {FIELD_HINTS[name]}
          </p>
        )}
        {draftErrors[name] && (
          <p id={`audit-${name}-error`} className="field-error">
            {draftErrors[name]}
          </p>
        )}
      </div>
    );
  }

  const filtered = hasActiveFilters(filters);
  const personLabel = (id: string) => {
    const user = findUser(id);
    return user ? userDisplayName(user) : shortId(id);
  };
  const dateLabel = (iso: string) => formatTurkeyTime(iso).slice(0, 16);
  const activeChips: { key: keyof AuditLogFilters; label: string }[] = [
    filters.action_type && { key: 'action_type' as const, label: `İşlem: ${ACTION_TYPE_LABELS[filters.action_type]}` },
    filters.actor_user_id && { key: 'actor_user_id' as const, label: `İşlemi yapan: ${personLabel(filters.actor_user_id)}` },
    filters.target_record_id && { key: 'target_record_id' as const, label: `Etkilenen: ${personLabel(filters.target_record_id)}` },
    filters.from && { key: 'from' as const, label: `Başlangıç: ${dateLabel(filters.from)}` },
    filters.to && { key: 'to' as const, label: `Bitiş: ${dateLabel(filters.to)}` },
  ].filter((chip): chip is { key: keyof AuditLogFilters; label: string } => Boolean(chip));
  // "Etkilenen" is empty for most events (login, logout): the column is shown only when used.
  const showTarget = rows.some((log) => log.target_record_id);

  return (
    <>
      <div className="page-heading">
        <h2>Denetim kayıtları</h2>
        <p className="page-subtitle">Saatler Türkiye saatiyle (UTC+3) gösterilir ve girilir.</p>
      </div>
      <form aria-label="Denetim kaydı filtreleri" className="filter-form" noValidate onSubmit={handleSubmit}>
        {fieldBlock(
          'action_type',
          <select
            ref={(el) => void (refs.current.action_type = el)}
            {...inputProps('action_type')}
            onChange={(event) => {
              const next = { ...draft, action_type: event.target.value as AuditFilterDraft['action_type'] };
              setDraft(next);
              apply(next);
            }}
          >
            <option value="">Tümü</option>
            {ACTION_TYPE_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.types.map((type) => (
                  <option key={type} value={type}>
                    {ACTION_TYPE_LABELS[type]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>,
        )}
        {fieldBlock('actor_user_id', <UserPicker {...pickerProps('actor_user_id')} placeholder="Ör. Ayşe veya ayse@…" />)}
        {fieldBlock('target_record_id', <UserPicker {...pickerProps('target_record_id')} placeholder="Ad, e-posta veya kayıt kimliği" />)}
        {fieldBlock('from', dateInput('from', '26.11.2026 09:00'))}
        {fieldBlock('to', dateInput('to', '26.11.2026 18:00'))}
        <div className="quick-ranges" role="group" aria-label="Hazır zaman aralıkları">
          <span className="quick-ranges-label" aria-hidden="true">
            Hızlı seçim:
          </span>
          {(Object.keys(QUICK_RANGE_LABELS) as QuickRange[]).map((range) => (
            <button key={range} type="button" className="chip-button" onClick={() => applyQuickRange(range)}>
              {QUICK_RANGE_LABELS[range]}
            </button>
          ))}
        </div>
        <div className="filter-actions">
          {directory.status === 'error' && (
            <p className="filter-note" role="status">
              Kullanıcı listesi yüklenemedi; kişiler kimlikleriyle gösterilir.
            </p>
          )}
          {directory.status === 'ready' && directory.truncated && (
            <p className="filter-note" role="status">
              Kullanıcı listesinin yalnızca bir kısmı yüklendi.
            </p>
          )}
          <button type="button" className="button-secondary" onClick={handleClear}>
            Temizle
          </button>
          <button type="submit" className="button-primary">
            Filtrele
          </button>
        </div>
      </form>

      {activeChips.length > 0 && (
        <div className="active-filters" role="group" aria-label="Etkin filtreler">
          <span className="active-filters-label">Etkin filtreler:</span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="filter-chip"
              aria-label={`Filtreyi kaldır: ${chip.label}`}
              onClick={() => removeFilter(chip.key)}
            >
              {chip.label}
              <span aria-hidden="true" className="filter-chip-x">
                ×
              </span>
            </button>
          ))}
        </div>
      )}

      {load.status === 'loading' && <p role="status" className="loading">Yükleniyor…</p>}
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
            <div className="empty-state">
              <p>{page > 1 ? 'Bu sayfada kayıt yok.' : filtered ? 'Filtrelere uyan kayıt bulunamadı.' : 'Kayıt bulunamadı.'}</p>
              {filtered && (
                <button type="button" className="button-secondary" onClick={handleClear}>
                  Filtreleri temizle
                </button>
              )}
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table audit-table">
                <caption className="visually-hidden">Denetim kayıtları</caption>
                <thead>
                  <tr>
                    <th scope="col">Zaman (TR saati)</th>
                    <th scope="col">İşlem</th>
                    <th scope="col">İşlemi yapan</th>
                    <th scope="col">Rol</th>
                    {showTarget && <th scope="col">Etkilenen</th>}
                    <th scope="col">Cihaz</th>
                  </tr>
                </thead>
                <tbody>
                  {load.rows.map((log) => (
                    <tr key={log.id}>
                      {/* data-label: column name shown on narrow screens, where rows become cards. */}
                      <td className="cell-nowrap" data-label="Zaman">
                        <time dateTime={log.created_at}>{formatTurkeyTime(log.created_at)}</time>
                        <RelativeTime iso={log.created_at} />
                      </td>
                      <td data-label="İşlem">
                        <ActionTag actionType={log.action_type} />
                      </td>
                      <td data-label="İşlemi yapan">
                        <PersonCell id={log.actor_user_id} user={findUser(log.actor_user_id)} />
                      </td>
                      <td data-label="Rol">
                        <RoleTag role={log.actor_role} />
                      </td>
                      {showTarget && (
                        <td data-label="Etkilenen">
                          <PersonCell id={log.target_record_id} user={findUser(log.target_record_id)} />
                        </td>
                      )}
                      <td data-label="Cihaz">
                        <DeviceCell id={log.device_id} name={deviceName(log.device_id)} />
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
                  ? `Kayıt ${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + load.rows.length} · sayfa başına ${PAGE_SIZE}`
                  : undefined
              }
              onChange={(next) => setSearchParams(writeAuditSearch(filters, next))}
            />
          )}
        </>
      )}
    </>
  );
}
