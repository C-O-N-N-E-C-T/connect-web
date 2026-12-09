# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- OSP-95: production `Dockerfile` (Vite build on Node 26 Alpine, then unprivileged nginx with SPA fallback and `/healthz`), allowlist `.dockerignore` and `nginx/default.conf`. Run together with the backend through connect-backend's `docker-compose.yml`.
- OSP-95: Content-Security-Policy header with `connect-src` built from the `VITE_*` Supabase and API origins, `gzip_vary on`, and a CI `docker` job that builds the image and smoke-tests nginx.

## [0.4.0] - 2026-12-05

First tagged release (Jira OSP-94, VCTL-2). The same version is tagged in connect-backend and connect-mobile.

### Added
- OSP-94: GitHub Actions CI on every PR to `main`: typecheck, unit/component tests and production build.
- OSP-69: Web Coordination Dashboard login page and shared `SupplementaryDisclaimer` component; auth session mode defaults to `real`.
- OSP-70: session handling (AuthProvider, backend API client, `/auth/me` check, logout via `/auth/logout`).
- OSP-71: role-based route guards (coordinator vs administrator) and periodic session check.
- OSP-72: administrator UI (users, devices, revoke, audit log) and cross-tab sign-out (R21).

### Changed
- The production build fails when the Supabase or API env vars are missing or blank.
- `package.json` version 0.1.0 → 0.4.0.

[0.4.0]: https://github.com/C-O-N-N-E-C-T/connect-web/releases/tag/v0.4.0
