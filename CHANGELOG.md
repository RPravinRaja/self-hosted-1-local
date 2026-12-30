# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-31

### Added

- Initial public MIT-licensed release of the `self-hosted/1-local` Svelte 5 + Tailwind CSS v4 + Vite 8 + `vite-plugin-pwa` starter template served with Docker and Caddy 2.
- Multi-stage `Dockerfile` (`oven/bun:1.5.0-alpine` builder + `caddy:2-alpine` runner), hardened `docker-compose.yml` (`cap_drop: ALL`, `NET_BIND_SERVICE`, `no-new-privileges:true`), and `infra/caddy/Caddyfile` with auto-HTTPS, loopback `/healthz`, and isolated `DEMOS_DOMAIN` origin.
- Strict CSP (`style-src 'self'`, `worker-src 'self'`, `manifest-src 'self'`, zero COOP/COEP, isolated `/*.svg` sandbox), 1-year HSTS (`max-age=31536000`), and CORP headers in `infra/caddy/Caddyfile`.
- Neutral, text-based responsive shell (`SideNav`, `OverflowPillBar`, `CommandPalette`, `ConfirmDialog`, `ShortcutsDialog`, `Toaster`, `PwaStatusBadge`), 11-token theme customizer with APCA/WCAG contrast checks, and print styles.
- Local-first `localStorage` workspace scratchpad, scroll-position memory (50-entry LRU), and allowlisted 6-key JSON export/import/reset with atomic validation and rollback (`backup.ts`).
- Interactive template initializer (`scripts/init-template.ts`) with name, slug, domain, email, license copyright, Caddy/Compose/Dockerfile values, and sidebar monogram updates.
- Unit tests (Vitest), Playwright E2E specs, Biome, `svelte-check`, Knip, `markdownlint-cli2`, Git hooks, Dependabot, and GitHub Actions CI/CD workflows (including GHCR container publishing).
