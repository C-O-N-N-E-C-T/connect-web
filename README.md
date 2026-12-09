# connect-web

Web-based coordination dashboard for **CONNECT**, an offline-first earthquake search-and-rescue system.
Coordinators and administrators sign in here to review consolidated field data.

> Field rescuers use the Android app and never sign in to this dashboard.

## Stack

- React 19 + TypeScript
- Vite (dev server and build)
- React Router
- Supabase JS client (authentication)
- Vitest + Testing Library (tests)

## Prerequisites

- Node.js 24 or newer (the backend pins 26 in `connect-backend/.nvmrc`)
- npm
- A running `connect-backend` (see its README) for the API, and access to the project's Supabase project

## Getting started

```bash
npm install
cp .env.example .env     # then fill in the values (see below)
npm run dev              # http://localhost:5173
```

`npm run dev` must use port **5173**. The backend's `CORS_ORIGIN` allows only `http://localhost:5173` locally.

### Local ports

| Service | URL | Notes |
| --- | --- | --- |
| Web dashboard (this repo) | `http://localhost:5173` | Fixed port, required by backend CORS |
| Backend API (`connect-backend`) | `http://localhost:3000` | Set by `PORT` in the backend `.env` |

Start the backend first. Login calls `POST /api/v1/auth/session` on the backend in the default `real` mode, so the backend must be running for sign-in to complete.

The session check uses `GET /api/v1/auth/me`, which is added by the backend branch `OSP-70`. That branch must be merged/deployed for the check to work. Without it the endpoint answers 404, which the app treats as a plain error (no sign-out), so the dashboard still works but revocations are only noticed through other API calls.

## Environment variables

Create `.env` from `.env.example`. Vite only exposes variables prefixed with `VITE_`.

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL. Same value as `SUPABASE_URL` in the backend `.env`. |
| `VITE_SUPABASE_ANON_KEY` | Supabase **anon** key. Same as `SUPABASE_ANON_KEY` in the backend `.env`. |
| `VITE_API_BASE_URL` | Backend base URL. Local: `http://localhost:3000`. |
| `VITE_AUTH_SESSION_MODE` | `mock` or `real`. See "Auth session mode" below. |

Rules:

- **Never** put `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or any seed password in this repo or in `.env`. Anything prefixed `VITE_` is bundled into the JavaScript that every browser downloads.
- `.env` is git-ignored. Do not commit it, and do not paste it into issues, PRs, or chat.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server on port 5173. |
| `npm run build` | Type-checks, then produces a production build in `dist/`. |
| `npm run typecheck` | Type-checks only. |
| `npm test` | Runs the test suite once. |
| `npm run preview` | Serves the production build locally. |

## Docker (OSP-95)

The production image builds the app with Vite and serves `dist/` with unprivileged nginx (port 8080, uid 101). See `Dockerfile` and `nginx/default.conf`.

**Full stack (web + backend + local Supabase):** run `docker compose` from `connect-backend`, which builds this repository from `../connect-web`. See the "Docker (local, OSP-95)" section of the connect-backend README.

**Standalone build:**

```bash
docker build -t connect-web:local \
  --build-arg VITE_SUPABASE_URL=http://127.0.0.1:54321 \
  --build-arg VITE_SUPABASE_ANON_KEY='<local anon key>' \
  --build-arg VITE_API_BASE_URL=http://localhost:3000 .
docker run --rm -p 5173:8080 connect-web:local
```

- `VITE_*` values are public and baked into the JavaScript at build time. Rebuild the image for each environment.
- Never pass `SUPABASE_SERVICE_ROLE_KEY` or any other secret as a build argument.
- The URLs are opened by the browser on the host, so use `localhost` / `127.0.0.1`, not `host.docker.internal`.
- Publish on host port **5173**. The backend's `CORS_ORIGIN` and Supabase's auth `site_url` expect that origin.
- nginx falls back to `index.html` for client-side routes (`/login`, `/admin/...`). A missing file under `/assets/` returns 404. `GET /healthz` returns `ok`.
- **Content-Security-Policy** (`nginx/security-headers.conf`): only same-origin scripts, styles and fonts; `connect-src` is `'self'` plus the origins of `VITE_SUPABASE_URL` and `VITE_API_BASE_URL`, written into the image at build time. A value that is not a plain `http(s)://host[:port][/path]` URL stops the build. If the app ever loads a third-party resource or uses Supabase Realtime (`wss:`), extend the policy there.
- gzip responses carry `Vary: Accept-Encoding`. CI (`docker` job) builds the image and smoke-tests these headers, the SPA fallback and `/healthz`.
- `.dockerignore` keeps `.env*` files out of the build, because Vite would otherwise read them.

## Auth session mode

Login uses Supabase directly (`signInWithPassword`). After a successful login the app also registers the browser session with the backend (`POST /api/v1/auth/session`, OSP-60).

- `VITE_AUTH_SESSION_MODE=real` (default in `.env.example`): calls the backend. The contract is documented in `connect-backend/docs/osp-60-auth-session.md`. Success returns 200 with `{ user_id, role, device_id }`. Errors use `{ error_code, message }`: `ACCOUNT_DISABLED` and `DEVICE_REVOKED` return 403, `RATE_LIMITED` returns 429.
- `VITE_AUTH_SESSION_MODE=mock`: skips the backend calls and treats registration as successful. `GET /api/v1/auth/me` and `POST /api/v1/auth/logout` are skipped too. Use only for offline UI work without the backend.

Restart `npm run dev` after changing `.env`. Vite reads environment variables only at startup.

## Accounts and roles

Web accounts are pre-provisioned. There is no self sign-up.

| Role | Web access |
| --- | --- |
| `coordinator` | Main coordination dashboard (`/dashboard`) |
| `administrator` | Administration area (`/admin`) |
| `rescuer` | **Not allowed.** Login is rejected and the session is signed out. |

The role comes from the `user_role` claim in the access token, which the Supabase Custom Access Token Hook sets from `public.user_profiles.role`. Accounts without a profile row, or with `is_active = false`, are treated as not allowed.

The route guard only hides screens. Authorization is enforced by the backend on every API call.

To create test accounts, see the backend README (`npm run seed`) or the Supabase setup notes in `connect-backend/docs/supabase-settings.md`.

## Login behaviour

| Situation | Message shown |
| --- | --- |
| Wrong email or password (HTTP 4xx from Supabase) | "E-posta veya şifre hatalı." |
| No connection to Supabase | "Bağlantı kurulamadı…" |
| Rescuer account | "Saha kurtarıcı hesapları web panelinden giriş yapamaz." |
| `ACCOUNT_DISABLED`, `DEVICE_REVOKED`, `RATE_LIMITED` from the backend | Specific message per code |

After a forced sign-out (see "API client" below) the login page shows why the session ended. The reason is passed in `sessionStorage` (`connect.signout_reason`), shown once and then cleared.

| Reason | Message |
| --- | --- |
| `DEVICE_REVOKED` | "Bu cihazın erişimi iptal edildi." |
| `ACCOUNT_DISABLED` | "Hesabınız devre dışı bırakıldı. Yöneticinize başvurun." |
| `SESSION_NOT_BOUND` | "Oturum cihaza bağlanamadı. Tekrar giriş yapın." |
| `ROLE_NOT_ALLOWED` | "Saha kurtarıcı hesapları web panelinden giriş yapamaz." |
| `SESSION_EXPIRED` | "Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın." |

The login form validates the email format and that the password is not empty before submitting. The password field has a show/hide toggle.

## Session handling (OSP-70)

### AuthProvider

`src/auth/AuthProvider.tsx` holds the session and role for the whole app. Components read them with `useAuth()` (`status`: `loading` | `signedIn` | `signedOut`, `session`, `role`, `connectionProblem`, `logout()`, `revalidate()`).

- On start it reads the stored Supabase session (`getSession()`), so the session and role survive a page reload. It then subscribes to `onAuthStateChange` (sign-in, token refresh, sign-out in another tab). The callback only updates state; it never awaits a Supabase call (known supabase-js deadlock).
- **Supabase unreachable at start (R4).** If the stored token has to be refreshed while Supabase cannot be reached (offline, 5xx), supabase-js keeps the session but cannot return it. The app does not treat this as "signed out": it stays in `loading` with "Sunucuya ulaşılamıyor. Yeniden deneniyor…" (no panel, no `/login`), and reads the session again after 2, 5 and 10 s, then every 30 s. A `TOKEN_REFRESHED` from supabase-js also ends the wait. Because of the SDK's 60 s refresh-failure cooldown (see below), the wait can last about a minute after the network returns. The same rule applies to the back/forward-cache re-check: a transient failure keeps the current state.
- The role starts as the JWT `user_role` claim. `GET /api/v1/auth/me` then returns the role from the database, and **the server role wins**. A non-web role (`rescuer`) is signed out with `ROLE_NOT_ALLOWED`.
- `GET /api/v1/auth/me` runs once on start (when there is a session), every 15 s while signed in and the tab is visible (OSP-71), when the tab becomes visible again (`visibilitychange`) or the window gets focus (`focus`), and once after a sign-in: after a `SIGNED_IN` (or a `TOKEN_REFRESHED` that ends the startup wait, R4) outside `/login`, and when the user moves from `/login` to a panel. The 15 s timer stops while the tab is hidden; on return the visibility check runs at once and the period restarts. Every check restarts the period. A check already in flight is reused (never two at once), and a visibility, focus or post-sign-in check is skipped if the last check for the same session started less than 10 s ago. It is not called on `/login` (start, timer, visibility, focus) because a sign-in may be in progress there (R12), nor in `mock` mode, nor while a logout is pending. An answer is applied only to the session and user that asked (R2).
- The panel renders with the JWT role right away. It does not wait for `/auth/me`, and corrects the role (or signs out) when the answer arrives.
- Why `/auth/me` and not an existing endpoint: the coordinator panel makes no backend calls yet (and the admin panel only on its own screens), so a revoked device would otherwise only be noticed later. `GET /api/v1/victims` writes an audit row on every call (OSP-65) and downloads sensitive data, so it is not used as a ping.
- `RequireRole` uses `useAuth()`. It shows "Yükleniyor…" while the status is `loading`, and still re-checks the session when a page is restored from the back/forward cache.

### API client

Backend calls go through `apiClient.request(path, options)` (`src/services/apiClient.ts`, wired in `src/auth/authRuntime.ts`). It adds `Authorization: Bearer <access_token>`, accepts only paths that start with a single `/` and contain no `\` (so the token is only sent to `VITE_API_BASE_URL`), has one time budget per request (15 s by default) that covers reading the session, the request, any refresh or re-bind, and the retries (when it runs out the result is `TIMEOUT`, without sign-out), and returns a typed result (`{ ok: true, data }` or `{ ok: false, error: { kind, status?, errorCode?, reason? } }`). It never throws for HTTP or network errors.

| Response | What the client does |
| --- | --- |
| 401 | One shared session refresh, then a retry. Supabase rejects the refresh token (4xx, `session_not_found`) or there is no session to refresh: forced sign-out (`SESSION_EXPIRED`). The refresh fails for a transient reason (network, 5xx, 429, timeout): typed error, **no sign-out**. |
| 403 `DEVICE_REVOKED` / `ACCOUNT_DISABLED` | Forced sign-out with that reason. |
| 403 `SESSION_NOT_BOUND` | One shared `POST /api/v1/auth/session` (re-bind) for the same session, then a retry. Re-bind refused with `DEVICE_REVOKED` / `ACCOUNT_DISABLED`: forced sign-out with that reason. Re-bind answered 401: forced sign-out (`SESSION_EXPIRED`). Any other re-bind failure (network, 429, 5xx, timeout, other error): typed error, **no sign-out**. |
| 403 `ROLE_FORBIDDEN` | Typed error `ROLE_FORBIDDEN`, no sign-out. Show `ROLE_FORBIDDEN_MESSAGE` ("Bu işlem için yetkiniz yok."). |
| 429, 5xx, network error, timeout, other | Typed error, no sign-out. |

- **Each recovery kind at most once per request (R9).** A request gets at most one refresh and at most one re-bind, so at most two retries, and no loop. Example: 401, refresh, retry, `SESSION_NOT_BOUND`, re-bind, retry, success. A second 401 is definitive (`SESSION_EXPIRED`), and so is a second `SESSION_NOT_BOUND` (`SESSION_NOT_BOUND`).
- **Sign-out only on a definitive rejection (D4a).** A transient failure while refreshing or re-binding returns a typed error (`NETWORK_ERROR`, `SERVER_ERROR`, `RATE_LIMITED` or `TIMEOUT`) without a retry. Example: the crisis centre's internet drops for 2 s exactly when the token is refreshed, and the coordinator stays signed in.
- **SDK refresh-failure cooldown (R3).** supabase-js caches every failed refresh, transient ones included, for 60 s per refresh token. During that window `refreshSession()`, and `getSession()` with an expiring token, return the cached failure without a network call. After a short outage, requests may therefore keep failing (`NETWORK_ERROR`, `SERVER_ERROR` or `TIMEOUT`) for up to 60 s even though the network is back. Nobody is signed out. This is library behaviour, and the app adds no cache of its own.
- **Bound to the session that sent the request (R2).** Each request remembers its session (the JWT `session_id`). If that session was ended in this tab (logout or forced sign-out), or another session is current (someone else signed in), the client does not refresh, re-bind or sign out, and the result is `SESSION_CHANGED`. A late response can therefore never sign out the next user or replace the login banner. If the session vanished without this tab ending it (supabase-js dropped it), D4a's "no session to refresh" applies: forced sign-out with `SESSION_EXPIRED`.
- **Multi-tab (R7).** After a failed refresh the client reads the session again. If another tab has already rotated it (`refresh_token_already_used`, or a refresh discarded because storage changed), the newer token of the same session is used.
- Concurrent 401s of the same session share one refresh, and concurrent `SESSION_NOT_BOUND` responses share one re-bind. A re-bind attempt is limited to 10 s and aborted at that point (R8). A refresh waits at most 10 s for supabase-js, and after a failure up to 10 s more to read the session again (R7), so one refresh can take about 20 s; the request's own time budget (15 s by default) still limits how long the caller waits. A hung attempt therefore cannot block later requests: the next request starts a new re-bind. For a refresh it calls the SDK again, but supabase-js may still be waiting on its own refresh request.
- A transient failure while reading the session (supabase-js could not refresh an expiring token) returns `NETWORK_ERROR`, `SERVER_ERROR`, `RATE_LIMITED` or `TIMEOUT`, not `UNAUTHENTICATED` (R10). `UNAUTHENTICATED` means there is no session.
- A **forced sign-out** stores the reason for `/login`, signs out with `scope: 'local'`, and navigates to `/login`. Concurrent forced sign-outs produce one navigation and one message. It never calls `/auth/logout`, because the backend has already rejected the token.
- `recovery: false` turns off refresh, re-bind, retry and forced sign-out. Logout uses it. All of these are also off for every request of the session whose logout is pending.

### Logout

The "Çıkış yap" button (`AppLayout`) runs this flow:

1. The button is disabled and shows "Çıkış yapılıyor…". Extra clicks are ignored.
2. `localStorage['connect.logout_pending'] = <session_id>` is written **before** any network call. The value identifies the session being logged out.
3. `POST /api/v1/auth/logout` runs with a 5 s timeout and recovery turned off. The flow continues whatever the outcome (network error, 5xx, 401, 403, 429, timeout).
4. `supabase.auth.signOut({ scope: 'local' })`, limited to 3 s (see below).
5. The flag is removed and the app navigates to `/login`.

If the browser is closed or reloaded during step 3, the flag survives. On the next start, `AuthProvider` finishes the logout before showing anything: it tries `/auth/logout` once more with a 3 s timeout, signs out locally (again limited to 3 s), removes the flag and goes to `/login`. No protected screen is rendered meanwhile.

The flag only ever applies to the session it names (R6). A new sign-in (a different `session_id`) clears it at once, so the new user is shown normally and a later reload does not log them out. The flag and the UI state only ever concern the session they name (the one exception is supabase-js's own abandoned `signOut`, see "Known limits"). At startup, a flag naming an older session than the one stored is discarded.

Every sign-out in the web app uses `scope: 'local'`. With the default `global` scope, a network or 5xx failure keeps the local session, so the user silently stays signed in. `global` would also end the user's sessions on other devices.

`signOut({ scope: 'local' })` is not network-free. When the stored token expires within 90 s, supabase-js first refreshes it, retrying with no fetch timeout, and only then removes the session. It then waits for Supabase `POST /logout`, also with no timeout. Every sign-out (the logout button, an interrupted logout at startup, a forced sign-out) therefore waits at most 3 s. If `signOut` has not finished by then, or the same session is still stored afterwards, the app removes the persisted Supabase session itself (`sb-<project>-auth-token`, set explicitly in `src/lib/supabase.ts` to the supabase-js default) and the app treats the user as signed out. The app's own removal only touches the session that was stored when the sign-out started. The `signOut` call that was given up after 3 s keeps running in supabase-js, though, and can still sign out a session stored later (see "Known limits"). The worst-case logout is therefore about 5 s (`/auth/logout`) plus 3 s.

### Known limits

- The `connect.logout_pending` flag is **not** a security control. Someone who controls the browser can block `/auth/logout`, delete the flag or copy the token, but they only keep their own session, which they could also do by not pressing logout. Enforcement happens on the server: the OSP-61 guard checks every request (`DEVICE_REVOKED` / `ACCOUNT_DISABLED`), access tokens expire (~1 h), and refresh tokens can be revoked.
- **Abandoned `signOut` can end the next user's session (R20, accepted, no code change).** If `signOut` does not finish within 3 s (stored token within about 90 s of expiry and a flaky network), the app removes the session itself and shows `/login`, but supabase-js keeps going. When it finishes, it signs out and revokes whatever session is stored then, for example the next user's, in this or another tab. No data is exposed; the next user has to sign in again. It needs the token near expiry, a flaky connection at logout and a new sign-in before the old call settles (up to about 25 s with fast-failing requests, longer if the socket hangs until the browser's TCP timeout). A fix is to stop calling the SDK `signOut` on that path and remove the session, broadcast the sign-out and revoke it with `admin.signOut(token, 'local')` ourselves.
- **Other tabs after the 3 s fallback (R21, fixed in OSP-72).** The app's own removal of the session is not broadcast by supabase-js, so `AuthProvider` listens to `storage` events for the Supabase auth key (`authStorageKey` dependency, `SUPABASE_AUTH_STORAGE_KEY` in the app). When another tab removes the session (or clears the storage), this tab marks the session as ended and signs out in its UI only, and the route guard shows `/login`. It does not call `/auth/logout` or the supabase-js `signOut` again, so nothing is revoked twice and a session stored meanwhile is never touched (R20). A token refresh of the same session is ignored. If a different session is stored instead (a sign-in in another tab), the old session's content is hidden at once, the new session is read and applied, and `/admin` waits for `GET /auth/me` to confirm the new role again. As a fallback, a `/auth/me` check (periodic, focus, visibility) that finds no stored session (`UNAUTHENTICATED`) also signs out locally. Remaining limits: browsers deliver `storage` events only between tabs that share the same `localStorage`; with blocked storage supabase-js keeps the session in memory per tab, so there is nothing to sync.
- The `LOGOUT` audit row is written only when the client reaches `/auth/logout`, so it can be suppressed.
- If `/auth/logout` did not succeed, a copied access token stays usable at the backend until it expires.
- A revoked device is noticed on the next backend call: on start, within 15 s while the tab is visible (periodic `/auth/me`), when the tab becomes visible again or the window gets focus, after a sign-in, or on any later API call. A hidden tab makes no checks, so it is signed out only when it is shown again.
- `/api/v1/auth/*` is rate-limited to 10 requests per minute per IP, but the backend exempts `GET /api/v1/auth/me` (team decision, backend branch `OSP-70`), so the periodic, visibility and focus checks do not use up the login/logout budget of users behind the same NAT. Rebind (`POST /auth/session`) and logout still count. A 429 is a typed error and does not sign the user out.

## Administration (OSP-72)

The administrator panel (`/admin/*`, behind `RequireRole action="admin" requireConfirmedRole`, OSP-71) uses the OSP-66 admin API (`connect-backend` `src/routes/admin.ts`, `docs/osp-66-admin-api.md`). The page title stays "Yönetici Paneli" on every sub-route.

| Route | Screen | Endpoints |
| --- | --- | --- |
| `/admin` | redirects to `/admin/users` (replace) | |
| `/admin/users?page=N` | user list, "Yeni kullanıcı" dialog | `GET /api/v1/admin/users`, `POST /api/v1/admin/users` |
| `/admin/users/:userId` | devices and account actions | `GET /api/v1/admin/users/:id/devices`, `POST …/devices/:deviceId/revoke`, `POST …/revoke-all`, `POST …/reactivate` |
| `/admin/audit-logs?…` | audit log with filters | `GET /api/v1/admin/audit-logs` |
| any other `/admin/…` | redirects to `/admin/users` (replace) | |

- **Actions (Turkish UI, Jira wording).** "Yalnızca bu cihazı iptal et" = Revoke This Device Only; "Hesabı devre dışı bırak ve tüm oturumları kapat" = Disable Account & Revoke All Sessions; "Hesabı yeniden etkinleştir" = Reactivate Account. Each has its own confirmation dialog (`role="alertdialog"`, focus on "Vazgeç", different title, text and button label). The global revoke also needs an acknowledgement checkbox before its button is enabled. A backdrop click never closes a dialog; Escape does, except while the request runs. After a successful action focus moves to the section heading (the button that opened the dialog is replaced). On the administrator's own account, the device this browser uses (`connect.device_id`) is marked "(bu cihaz)" and its revoke dialog warns that the current session ends at once. A device revoke answered 404 keeps the error in the dialog and reloads the device list.
- **Self-protection.** The global revoke button is disabled on the administrator's own account ("Kendi hesabınızı devre dışı bırakamazsınız."); the backend's 409 shows the same message.
- **Create user.** Only `rescuer` and `coordinator` accounts can be created: the role select offers only these (`CreatableRole`), `createAdminApi().createUser` throws before any request for another role, and the backend answers 403 for `administrator`. The form checks name (1–100), e-mail and the temporary password (10–72) before sending; a duplicate e-mail (409) is shown on the e-mail field, a 500 is explained as a possible password-rule failure.
- **Paging.** 25 rows per page. The backend returns no total, so the app requests `limit=26` and shows a "Sonraki" button only when the 26th row exists. The page is in the URL (`?page=N`, omitted for page 1); an invalid value is removed with a replace navigation.
- **Audit filters.** `action_type`, `actor_user_id`, `target_record_id` (UUID), `from`, `to` live in the URL and are written only when "Filtrele" is pressed (page reset to 1). "Başlangıç (UTC)" / "Bitiş (UTC)" are `datetime-local` inputs read as **UTC**; `from` is inclusive from the start of the minute, `to` inclusive to its last microsecond (`…:59.999999Z`; Postgres stores microseconds). Invalid URL params (unknown action type, non-UUID ids, times not ISO with `Z` or dates that do not exist such as `2026-02-30` or `T24:00`, `to` before `from`) are dropped.
- **Timestamps** are always shown as `YYYY-MM-DD HH:mm:ss UTC`.
- **Errors.** Admin pages call `useAdminApi()` (injected through `AdminApiProvider`, real instance `adminApi` in `src/auth/authRuntime.ts`) and only map the typed result to text (`src/admin/adminErrors.ts`). 401 refresh, `SESSION_NOT_BOUND` re-bind and the forced sign-out on `DEVICE_REVOKED` / `ACCOUNT_DISABLED` stay in the API client; `SIGNED_OUT` and `SESSION_CHANGED` show nothing.
- **User summary.** The user page takes the name and status from the list row it was opened from. Opened directly (bookmark, reload), it scans the user list (100 per request, at most 1000 users) because the backend has no single-user endpoint.
- **Mock mode.** `VITE_AUTH_SESSION_MODE=mock` does not mock the admin API; the screens need the backend. In mock mode the session is never bound to a device, so admin calls would fail with `SESSION_NOT_BOUND` and sign the user out. The panel therefore makes no admin call and shows a hint to set `VITE_AUTH_SESSION_MODE=real` and restart `npm run dev`.

## Project structure

```
Dockerfile                 OSP-95 production image (Vite build -> unprivileged nginx)
.dockerignore              allowlist; keeps .env* out of the build
nginx/default.conf         SPA fallback, asset caching, /healthz
src/
  App.tsx                  routes
  main.tsx                 entry point, imports styles.css
  styles.css               all styles (single stylesheet)
  auth/
    AuthProvider.tsx       session + role state, useAuth(), /auth/me check, interrupted-logout recovery
    authRuntime.ts         app wiring: Supabase, API client, forced sign-out
    forcedSignOut.ts       forced sign-out (reason for /login, local sign-out, navigation)
    endedSessions.ts       sessions this tab ended on purpose (late responses are ignored)
    refreshResult.ts       classifies supabase-js refresh / getSession errors (definitive vs transient)
    logout.ts              logout flow with the pending flag
    login.ts               login flow (dependency-injected, unit tested)
    RequireRole.tsx        route guard by role
    storedSession.ts       identity of a persisted supabase-js session value (R21 cross-tab sign-out)
  admin/                   OSP-72 admin helpers
    AdminApiContext.tsx    AdminApiProvider / useAdminApi()
    adminErrors.ts         ApiError -> Turkish message per action
    auditFilters.ts        audit filters <-> URL and form draft
    pagination.ts          25 per page, limit 26 for "has next"
    labels.ts              role and action-type labels
    StatusPill.tsx         account status badge
  components/
    AppLayout.tsx          shared shell for panel pages (includes disclaimer; `wide` for admin tables)
    Dialog.tsx, ConfirmDialog.tsx   accessible modal and confirmation (OSP-72)
    Pagination.tsx         previous / next pager (OSP-72)
    SupplementaryDisclaimer.tsx   required safety notice (NFR-SAFE-03)
    SeismographBackground.tsx     decorative login background
    BrandMark.tsx, icons.tsx
  lib/
    supabase.ts            Supabase client (anon key only) and its session storage key
    jwt.ts                 reads claims from the token (no signature check, UI only)
    storage.ts             Web Storage access that never throws (storage may be blocked)
    deadline.ts            promise deadline helper
    roles.ts               web roles and routing
    formatUtc.ts           UTC timestamp formatting and datetime-local conversion (OSP-72)
  pages/
    LoginPage.tsx
    CoordinatorDashboard.tsx   placeholder
    AdminPage.tsx              administrator panel shell and sub-routes (OSP-72)
    admin/                     UsersPage, CreateUserDialog, UserDevicesPage, AuditLogPage
  services/
    apiClient.ts           backend API client with unified 401/403 handling
    adminApi.ts            typed OSP-66 admin API client (OSP-72)
    authSessionClient.ts   backend session registration (mock or real)
    deviceId.ts            per-browser device id in localStorage
```

## Testing

```bash
npm test
```

Tests cover the login flow and error mapping, role routing, JWT claim reading, the session client, the API client error table, forced sign-out, the AuthProvider (reload, `/auth/me`, interrupted logout), the logout flow, the revocation scenario (AC-19), the cross-tab sign-out (R21), the login and panel screens, and the administrator screens (admin API client, error mapping, paging, audit filters, dialogs, user list, create user, devices and account actions, audit log). Admin page tests use a fake `AdminApi` (`src/test/adminTestUtils.tsx`). Tests use a fixed test environment defined in `vite.config.ts`, so they do not need a real `.env`.

## Continuous Integration (OSP-94)

`.github/workflows/ci.yml` runs on every pull request to `main`, on every push to `main`, and on manual dispatch. It uses no repository secrets.

| Job | Steps |
| --- | --- |
| `check` | `npm ci` → `npm run typecheck` → `npm test` → `npm run build` |

- Tests use the fixed test environment in `vite.config.ts`, so they need no `.env`.
- `vite.config.ts` stops a build when `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` or `VITE_API_BASE_URL` is missing, so the build step sets obvious public placeholder values (`https://ci-placeholder.supabase.co`, ...). The CI build output is not deployed or uploaded. Real values only ever live in the local `.env` or the hosting provider.

## Releases and Versioning

- Versions follow [Semantic Versioning](https://semver.org/). Tags are annotated, use the form `vMAJOR.MINOR.PATCH`, and point at a commit on `main` that passed CI.
- `package.json` `version` matches the latest tag. Every tag gets a GitHub Release and an entry in [CHANGELOG.md](CHANGELOG.md).
- `v0.4.0` is the first tag. It is shared by `connect-backend`, `connect-web` and `connect-mobile` (Jira OSP-94 / VCTL-2). Earlier work was not tagged.

## Conventions

- **Language:** UI text is Turkish. Code, comments, and this README are English.
- **Accessibility:** The SOW requires WCAG for the web dashboard. Keep visible labels on inputs, associate error messages with fields, keep contrast at AA or better, and keep keyboard focus visible.
- **Required disclaimer:** `SupplementaryDisclaimer` must appear on every login and panel view (NFR-SAFE-03 / AC-29). Use `AppLayout` for panel pages so it is never left out.
- **Medical fields:** Self-reported blood type and medical fields must carry the label "self-reported, unverified — do not use for transfusion without cross-matching" (NFR-SAFE-03). Apply this to any screen that shows them.

## Current status

- Login, role-based routing, and the rescuer rejection are implemented.
- Backend session registration uses the OSP-60 endpoint (`real` mode by default).
- Session handling (AuthProvider, API client, logout with `/auth/logout`) is implemented (OSP-70). `GET /api/v1/auth/me` needs the backend `OSP-70` branch.
- The administrator panel (users, create user, device revoke, account disable / reactivate, audit log) is implemented (OSP-72) on the OSP-66 admin API.
- The coordinator panel is a placeholder. Map and records come in later tickets.
