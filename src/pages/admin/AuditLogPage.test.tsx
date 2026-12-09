import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { adminDevice, adminUser, auditLog, currentLocation, DEVICE_ID, makeAdminApi, renderAdmin, USER_ID, ADMIN_ID } from '../../test/adminTestUtils';
import type { AuditLogEntry } from '../../services/adminApi';

// OSP-72: audit log with filters and paging in the URL; Turkey time, names instead of ids.

const ADMIN = adminUser({ id: ADMIN_ID, full_name: 'Deniz Kaya', email: 'deniz@example.com', role: 'administrator' });
const AYSE = adminUser();

function withUsers(api = makeAdminApi(), users = [ADMIN, AYSE]) {
  api.listUsers.mockImplementation(async (page) => ({
    ok: true,
    status: 200,
    data: { users: users.slice(page.offset, page.offset + page.limit), limit: page.limit, offset: page.offset },
  }));
  return api;
}

function withLogs(logs: AuditLogEntry[]) {
  const api = withUsers();
  api.listAuditLogs.mockImplementation(async (_filters, page) => ({
    ok: true,
    status: 200,
    data: { logs: logs.slice(page.offset, page.offset + page.limit), limit: page.limit, offset: page.offset },
  }));
  return api;
}

const manyLogs = (count: number) =>
  Array.from({ length: count }, (_, i) => auditLog({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}` }));

describe('AuditLogPage', () => {
  it('renders Turkey time, Turkish action labels and names; nulls as "—", unknown action verbatim', async () => {
    const UNKNOWN = '99999999-9999-4999-8999-999999999999';
    const api = withLogs([
      auditLog(),
      auditLog({ id: 'x2', actor_user_id: null, actor_role: null, device_id: null, target_record_id: null, action_type: 'FOO' }),
      auditLog({ id: 'x3', action_type: 'VICTIM_VIEW', target_record_id: UNKNOWN }),
    ]);
    renderAdmin('/admin/audit-logs', { api });
    const table = await screen.findByRole('table', { name: 'Denetim kayıtları' });
    await within(table).findAllByText('Deniz Kaya');
    const rows = within(table).getAllByRole('row');
    expect(within(rows[0]).getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Zaman (TR saati)',
      'İşlem',
      'İşlemi yapan',
      'Rol',
      'Etkilenen',
      'Cihaz',
    ]);
    expect(within(rows[1]).getAllByRole('cell').map((td) => td.textContent)).toEqual([
      '26.11.2026 12:05:03',
      'Giriş',
      'Deniz Kayadeniz@example.com',
      'Yönetici',
      'Ayşe Yılmazayse@example.com',
      '22222222…',
    ]);
    expect(within(rows[2]).getAllByRole('cell').map((td) => td.textContent)).toEqual([
      '26.11.2026 12:05:03',
      'FOO',
      '—',
      '—',
      '—',
      '—',
    ]);
    // A record that is not a user (victim record): short id, full id in the tooltip.
    expect(within(rows[3]).getByText('99999999…')).toHaveAttribute('title', UNKNOWN);
    // The person is a chip link (not a blue text link) that opens the user page.
    const person = within(rows[1]).getByRole('link', { name: /Ayşe Yılmaz/ });
    expect(person).toHaveAttribute('href', `/admin/users/${USER_ID}`);
    expect(person).toHaveClass('person-link');
    expect(person).toHaveAttribute('title', 'Kullanıcı sayfasını aç');
    // No database names anywhere in the table.
    expect(table).not.toHaveTextContent(/LOGIN|VICTIM_VIEW|device_id|target_record_id|UTC/);
    expect(api.listAuditLogs).toHaveBeenCalledWith({}, { limit: 26, offset: 0 });
  });

  it('gives every role and login / logout their own colour', async () => {
    const api = withLogs([
      auditLog({ id: 'a', action_type: 'LOGIN', actor_role: 'administrator' }),
      auditLog({ id: 'b', action_type: 'LOGOUT', actor_role: 'coordinator' }),
      auditLog({ id: 'c', action_type: 'LOGIN_REJECTED', actor_role: 'rescuer' }),
    ]);
    renderAdmin('/admin/audit-logs', { api });
    const table = await screen.findByRole('table');
    const roles = ['Yönetici', 'Koordinatör', 'Kurtarıcı'].map((text) => within(table).getByText(text).className);
    expect(new Set(roles).size).toBe(3);
    const actions = ['Giriş', 'Çıkış', 'Reddedilen giriş'].map((text) => within(table).getByText(text).className);
    expect(new Set(actions).size).toBe(3);
  });

  it('shows roles and actions as tags', async () => {
    renderAdmin('/admin/audit-logs', { api: withLogs([auditLog(), auditLog({ id: 'x2', action_type: 'DEVICE_REVOKED', actor_role: 'rescuer' })]) });
    const table = await screen.findByRole('table');
    expect(within(table).getByText('Giriş')).toHaveClass('tag', 'tag-success');
    expect(within(table).getByText('Cihaz iptal edildi')).toHaveClass('tag', 'tag-orange');
    expect(within(table).getByText('Yönetici')).toHaveClass('tag', 'tag-violet');
    expect(within(table).getByText('Kurtarıcı')).toHaveClass('tag', 'tag-alert');
  });

  it('always shows the pager with the record range, even on a single page', async () => {
    renderAdmin('/admin/audit-logs', { api: withLogs(manyLogs(3)) });
    const pager = await screen.findByRole('navigation', { name: 'Sayfalama' });
    expect(pager).toHaveTextContent('Sayfa 1');
    expect(pager).toHaveTextContent('Kayıt 1–3 · sayfa başına 25');
    expect(within(pager).getByRole('button', { name: 'Önceki' })).toBeDisabled();
    expect(within(pager).getByRole('button', { name: 'Sonraki' })).toBeDisabled();
  });

  it('takes the date day first and fills the separators while typing; a date alone means the whole day', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs');
    await screen.findByText('Kayıt bulunamadı.');
    await user.type(screen.getByLabelText('Başlangıç'), '26112026');
    await user.type(screen.getByLabelText('Bitiş'), '261120261330');
    expect(screen.getByLabelText('Başlangıç')).toHaveValue('26.11.2026');
    expect(screen.getByLabelText('Bitiş')).toHaveValue('26.11.2026 13:30');
    await user.click(screen.getByRole('button', { name: 'Filtrele' }));
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith(
        { from: '2026-11-25T21:00:00.000Z', to: '2026-11-26T10:30:59.999999Z' },
        { limit: 26, offset: 0 },
      ),
    );
  });

  it('lists only Turkish action labels in the select, no enum names', async () => {
    renderAdmin('/admin/audit-logs');
    await screen.findByText('Kayıt bulunamadı.');
    const options = within(screen.getByLabelText('İşlem türü')).getAllByRole('option');
    expect(options[0]).toHaveTextContent('Tümü');
    for (const option of options) expect(option.textContent).not.toMatch(/[A-Z]{2,}|_/);
    expect(options.map((option) => option.textContent)).toContain('Giriş');
    // Grouped (optgroup) so the long list is easy to scan.
    const groups = screen.getByLabelText('İşlem türü').querySelectorAll('optgroup');
    expect([...groups].map((group) => group.label)).toEqual(['Oturum', 'Hesap ve cihaz yönetimi', 'Kazazede kayıtları', 'Sistem']);
    expect(within(groups[0] as HTMLElement).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Giriş',
      'Çıkış',
      'Reddedilen giriş',
    ]);
  });

  it('prefills the form from the URL and requests with those filters', async () => {
    const { api } = renderAdmin(
      `/admin/audit-logs?action_type=DEVICE_REVOKED&actor_user_id=${ADMIN_ID}&from=2026-11-26T10:00:00.000Z&to=2026-11-26T10:30:59.999Z&page=2`,
      { api: withUsers() },
    );
    await screen.findByText('Bu sayfada kayıt yok.');
    expect(api.listAuditLogs).toHaveBeenCalledWith(
      { action_type: 'DEVICE_REVOKED', actor_user_id: ADMIN_ID, from: '2026-11-26T10:00:00.000Z', to: '2026-11-26T10:30:59.999Z' },
      { limit: 26, offset: 25 },
    );
    expect(screen.getByLabelText('İşlem türü')).toHaveValue('DEVICE_REVOKED');
    // Until the user list loads the id is shown; then the name.
    await waitFor(() => expect(screen.getByLabelText('İşlemi yapan')).toHaveValue('Deniz Kaya · deniz@example.com'));
    expect(screen.getByLabelText('Başlangıç')).toHaveValue('26.11.2026 13:00');
    expect(screen.getByLabelText('Bitiş')).toHaveValue('26.11.2026 13:30');
  });

  it('picks the actor by name and filters by that user id', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs', { api: withUsers() });
    await screen.findByText('Kayıt bulunamadı.');
    await user.type(screen.getByLabelText('İşlemi yapan'), 'deniz');
    await user.click(await screen.findByRole('option', { name: /Deniz Kaya/ }));
    expect(screen.getByLabelText('İşlemi yapan')).toHaveValue('Deniz Kaya · deniz@example.com');
    await user.click(screen.getByRole('button', { name: 'Filtrele' }));
    expect(currentLocation(screen)).toBe(`/admin/audit-logs?actor_user_id=${ADMIN_ID}`);
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith({ actor_user_id: ADMIN_ID }, { limit: 26, offset: 0 }),
    );
  });

  it('picks with the keyboard; Turkish case rules match (İ/i)', async () => {
    const api = withUsers(makeAdminApi(), [ADMIN, AYSE, adminUser({ id: ADMIN_ID.replace(/a/g, 'b'), full_name: 'İlker Işık', email: 'ilker@example.com' })]);
    const { user } = renderAdmin('/admin/audit-logs', { api });
    await screen.findByText('Kayıt bulunamadı.');
    const input = screen.getByLabelText('Etkilenen kişi veya kayıt');
    await user.type(input, 'ilker ışık');
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(input).toHaveValue('İlker Işık · ilker@example.com');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('writes the filters to the URL on submit (page reset) and requests offset 0', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs?page=3');
    await screen.findByText('Bu sayfada kayıt yok.');
    await user.selectOptions(screen.getByLabelText('İşlem türü'), 'LOGIN');
    // A pasted id (e.g. a victim record) is used as is.
    await user.click(screen.getByLabelText('Etkilenen kişi veya kayıt'));
    await user.paste(USER_ID);
    await user.click(screen.getByRole('button', { name: 'Filtrele' }));
    expect(currentLocation(screen)).toBe(`/admin/audit-logs?action_type=LOGIN&target_record_id=${USER_ID}`);
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith(
        { action_type: 'LOGIN', target_record_id: USER_ID },
        { limit: 26, offset: 0 },
      ),
    );
    expect(await screen.findByText('Filtrelere uyan kayıt bulunamadı.')).toBeInTheDocument();
  });

  it('shows field errors and makes no request for a name not picked or an end before the start', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs');
    await screen.findByText('Kayıt bulunamadı.');
    await user.type(screen.getByLabelText('İşlemi yapan'), 'abc');
    await user.type(screen.getByLabelText('Başlangıç'), '26.11.2026 10:30');
    await user.type(screen.getByLabelText('Bitiş'), '26.11.2026 10:00');
    await user.click(screen.getByRole('button', { name: 'Filtrele' }));
    expect(screen.getByLabelText('İşlemi yapan')).toHaveAccessibleDescription(
      'Ad, soyad veya e-posta yazıp listeden seçin. Listeden bir kullanıcı seçin ya da geçerli bir kayıt kimliği yapıştırın.',
    );
    expect(screen.getByLabelText('İşlemi yapan')).toHaveFocus();
    expect(screen.getByLabelText('Bitiş')).toHaveAccessibleDescription(
      'GG.AA.YYYY SS:dd. Saat yazılmazsa 23:59 alınır. Bitiş zamanı başlangıçtan önce olamaz.',
    );
    expect(api.listAuditLogs).toHaveBeenCalledOnce();
    expect(currentLocation(screen)).toBe('/admin/audit-logs');
  });

  it('sends Turkey time as UTC, the end inclusive to the end of the minute', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs');
    await screen.findByText('Kayıt bulunamadı.');
    await user.type(screen.getByLabelText('Bitiş'), '26.11.2026 13:30');
    await user.click(screen.getByRole('button', { name: 'Filtrele' }));
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith({ to: '2026-11-26T10:30:59.999999Z' }, { limit: 26, offset: 0 }),
    );
  });

  it('clears the filters with Temizle', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs?action_type=LOGIN');
    await screen.findByText('Filtrelere uyan kayıt bulunamadı.');
    await user.click(screen.getByRole('button', { name: 'Temizle' }));
    expect(currentLocation(screen)).toBe('/admin/audit-logs');
    expect(screen.getByLabelText('İşlem türü')).toHaveValue('');
    await waitFor(() => expect(api.listAuditLogs).toHaveBeenLastCalledWith({}, { limit: 26, offset: 0 }));
  });

  it('keeps the filters when paging', async () => {
    const api = withLogs(manyLogs(30));
    const { user } = renderAdmin('/admin/audit-logs?action_type=LOGIN', { api });
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Sonraki' }));
    expect(currentLocation(screen)).toBe('/admin/audit-logs?action_type=LOGIN&page=2');
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith({ action_type: 'LOGIN' }, { limit: 26, offset: 25 }),
    );
  });

  it('removes an invalid action_type from the URL and requests without it', async () => {
    const { api } = renderAdmin(`/admin/audit-logs?action_type=BAD&target_record_id=${USER_ID}`);
    await waitFor(() => expect(currentLocation(screen)).toBe(`/admin/audit-logs?target_record_id=${USER_ID}`));
    expect(api.listAuditLogs).toHaveBeenCalledOnce();
    expect(api.listAuditLogs).toHaveBeenCalledWith({ target_record_id: USER_ID }, { limit: 26, offset: 0 });
  });

  it('shows an error alert with retry', async () => {
    const api = makeAdminApi();
    api.listAuditLogs.mockResolvedValueOnce({ ok: false, error: { kind: 'ROLE_FORBIDDEN', status: 403 } });
    const { user } = renderAdmin('/admin/audit-logs', { api });
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu işlem için yetkiniz yok.');
    await user.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(await screen.findByText('Kayıt bulunamadı.')).toBeInTheDocument();
  });

  it('applies an action type and a picked user at once, without Filtrele', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs', { api: withUsers() });
    await screen.findByText('Kayıt bulunamadı.');
    await user.selectOptions(screen.getByLabelText('İşlem türü'), 'LOGOUT');
    expect(currentLocation(screen)).toBe('/admin/audit-logs?action_type=LOGOUT');
    await user.type(screen.getByLabelText('İşlemi yapan'), 'deniz');
    await user.click(await screen.findByRole('option', { name: /Deniz Kaya/ }));
    expect(currentLocation(screen)).toBe(`/admin/audit-logs?action_type=LOGOUT&actor_user_id=${ADMIN_ID}`);
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith({ action_type: 'LOGOUT', actor_user_id: ADMIN_ID }, { limit: 26, offset: 0 }),
    );
  });

  it('shows the active filters as chips; × removes only that filter', async () => {
    const { user } = renderAdmin(
      `/admin/audit-logs?action_type=LOGIN&actor_user_id=${ADMIN_ID}&from=2026-11-26T10:00:00.000Z`,
      { api: withUsers() },
    );
    const group = await screen.findByRole('group', { name: 'Etkin filtreler' });
    await within(group).findByRole('button', { name: 'Filtreyi kaldır: İşlemi yapan: Deniz Kaya' });
    expect(within(group).getAllByRole('button').map((chip) => chip.getAttribute('aria-label'))).toEqual([
      'Filtreyi kaldır: İşlem: Giriş',
      'Filtreyi kaldır: İşlemi yapan: Deniz Kaya',
      'Filtreyi kaldır: Başlangıç: 26.11.2026 13:00',
    ]);
    await user.click(within(group).getByRole('button', { name: 'Filtreyi kaldır: İşlem: Giriş' }));
    expect(currentLocation(screen)).toBe(`/admin/audit-logs?actor_user_id=${ADMIN_ID}&from=2026-11-26T10%3A00%3A00.000Z`);
  });

  it('quick range "Bugün" filters from 00:00 Turkey time today', async () => {
    const { user, api } = renderAdmin('/admin/audit-logs');
    await screen.findByText('Kayıt bulunamadı.');
    await user.click(within(screen.getByRole('group', { name: 'Hazır zaman aralıkları' })).getByRole('button', { name: 'Bugün' }));
    const now = Date.now();
    const turkeyMidnight = Math.floor((now + 3 * 3600_000) / 86_400_000) * 86_400_000 - 3 * 3600_000;
    await waitFor(() =>
      expect(api.listAuditLogs).toHaveBeenLastCalledWith({ from: new Date(turkeyMidnight).toISOString() }, { limit: 26, offset: 0 }),
    );
    expect((screen.getByLabelText('Başlangıç') as HTMLInputElement).value).toMatch(/^\d{2}\.\d{2}\.\d{4} 00:00$/);
  });

  it('offers "Filtreleri temizle" on an empty filtered result', async () => {
    const { user } = renderAdmin('/admin/audit-logs?action_type=LOGIN');
    await screen.findByText('Filtrelere uyan kayıt bulunamadı.');
    await user.click(screen.getByRole('button', { name: 'Filtreleri temizle' }));
    expect(currentLocation(screen)).toBe('/admin/audit-logs');
  });

  it('hides the "Etkilenen" column when no row has a target', async () => {
    renderAdmin('/admin/audit-logs', { api: withLogs([auditLog({ target_record_id: null })]) });
    const table = await screen.findByRole('table');
    expect(within(table).queryByRole('columnheader', { name: 'Etkilenen' })).not.toBeInTheDocument();
    expect(within(table).getAllByRole('columnheader')).toHaveLength(5);
  });

  it("shows the actor's registered device as a readable name (one device request per actor)", async () => {
    const api = withLogs([auditLog(), auditLog({ id: 'x2' })]);
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
    api.listDevices.mockResolvedValue({ ok: true, status: 200, data: { devices: [adminDevice({ device_id: DEVICE_ID, device_name: ua })] } });
    renderAdmin('/admin/audit-logs', { api });
    const table = await screen.findByRole('table');
    expect(await within(table).findAllByText('Chrome · Windows')).toHaveLength(2);
    expect(api.listDevices).toHaveBeenCalledOnce();
    expect(api.listDevices).toHaveBeenCalledWith(ADMIN_ID);
  });

  it('sets the browser tab title', async () => {
    renderAdmin('/admin/audit-logs');
    await screen.findByText('Kayıt bulunamadı.');
    expect(document.title).toBe('Denetim kayıtları · Yönetici Paneli · CONNECT');
  });
});
