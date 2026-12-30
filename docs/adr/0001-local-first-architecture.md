# 0001: Local-First Self-Hosted Static PWA Architecture

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

This repository (`self-hosted/1-local`, Tree 1 of 4) serves as a reusable blueprint for lightweight web apps that require offline reliability, instant startup, full infrastructure ownership, and strict privacy guarantees without running a backend database.

## Decision

1. **Static Delivery via Caddy & Docker:** Build a Svelte 5 Single Page Application with Bun/Vite and serve static output from a multi-stage `caddy:2-alpine` container (`try_files {path} /index.html`), isolating `sandbox-demos/` on its own origin (`DEMOS_DOMAIN`).
2. **Local-Only Persistence:** Store all user preferences, custom design tokens, quick-navigation layouts, scroll offsets, and workspace notes exclusively in `localStorage` under an explicit 6-key allowlist managed by `src/client/shared/storage/backup.ts` with atomic JSON export, validation, and restore.
3. **Strict Content Security Policy:** Configure headers in `infra/caddy/Caddyfile` with `style-src 'self'` (zero `'unsafe-inline'`), `worker-src 'self'`, `manifest-src 'self'`, no COOP/COEP headers, and `/*.svg` isolated under `default-src 'none'; sandbox`. Avoid `{@html}`, `innerHTML`, `eval`, or runtime `<style>` injection in favor of CSSOM.
4. **Minimal Motion:** Keep resting UI free of idle animations, using minimal reduced-motion-safe shell transitions in `src/client/app.css`.
5. **Privacy-First Diagnostics & Analytics:** Store diagnostic errors strictly in an in-memory 50-event ring buffer, disable diagnostics and optional cookie-free analytics automatically when Global Privacy Control or Do Not Track is enabled.
6. **Modern Baseline:** Target Chrome 123+, Edge 123+, Firefox 121+, and Safari 17.5+ (enforced in `vite.config.ts`) so CSS `light-dark()`, `color-mix()`, and `:has()` work natively with zero polyfill overhead.

## Consequences

- **Positive:** Portable container deployment on any VPS with automatic HTTPS via Caddy, instant offline-ready PWA startup, minimal attack surface, and a clean upgrade path to `self-hosted/2-local-sqlite` when relational local storage or encryption is needed.
- **Trade-offs:** Browser `localStorage` is subject to per-origin quotas (~5 MB) and device-local clearing, mitigated through live storage usage warnings and portable JSON backup export/import in Settings.
