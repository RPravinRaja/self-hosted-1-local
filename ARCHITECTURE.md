# Architecture

Local-first Svelte 5 Progressive Web App built with Bun/Vite and served from a hardened multi-stage Docker + Caddy 2 container (`try_files {path} /index.html`). All user data stays on-device in `localStorage` with zero backend database, zero tracking cookies, and strict Content Security Policy (CSP) compliance.

---

## Directory Structure

```text
infra/caddy/
└── Caddyfile                         # Auto-HTTPS, strict CSP/HSTS (no COOP/COEP), SPA fallback, demos.* & /healthz
sandbox-demos/
└── example-app/index.html            # Served on isolated DEMOS_DOMAIN origin
src/client/
├── main.ts                           # Client bootstrap, global error hooks & startup order
├── App.svelte                        # Root shell, skip link, route announcer, shortcuts, modals & toaster
├── router.ts                         # Zero-dependency History API SPA router
├── app.css                           # Tailwind v4 config, 23 design tokens, focus-ring base & @media print
├── vite-env.d.ts                     # Vite & virtual:pwa-register ambient types
├── features/                         # Feature-specific modules (future expansion)
├── pages/
│   ├── Landing.svelte                # /          — Minimal neutral starter landing view
│   ├── Workspace.svelte              # /workspace — Debounced local-first notes scratchpad with copy & confirm-clear
│   ├── Settings.svelte               # /settings  — Bento grid (URL-synced `?section=`): theme, colors, quick nav, backup, install & GPC
│   ├── Privacy.svelte                # /privacy
│   ├── Terms.svelte                  # /terms
│   ├── Refunds.svelte                # /refunds
│   ├── Licenses.svelte               # /licenses
│   ├── Support.svelte                # /support
│   └── NotFound.svelte               # Fallback 404 view
└── shared/
    ├── telemetry.ts                  # 50-event in-memory diagnostics ring buffer (GPC/DNT-aware)
    ├── storage/
    │   └── backup.ts                 # Allowlisted 6-key JSON export, migration, atomic validation, restore & wipe
    ├── components/
    │   ├── SideNav.svelte            # Desktop pinned rail / dynamic sidebar & mobile focus-trapped drawer
    │   ├── OverflowPillBar.svelte    # Single-line auto-collapsing pill bar with expandable overflow
    │   ├── QuickNavCustomizer.svelte # Pin, reorder, and toggle top-bar shortcuts & theme switcher
    │   ├── ThemeToggle.svelte        # System / Light / Dark segmented control
    │   ├── ColorCustomizer.svelte    # 2-tier 11-token color editor, presets, copy JSON & contrast checks
    │   ├── CommandPalette.svelte     # Native `<dialog>` combobox launcher (`Ctrl+K` / `⌘K`) with shortcut hints
    │   ├── ConfirmDialog.svelte      # Native `<dialog>` confirmation modal replacing `window.confirm()`
    │   ├── ShortcutsDialog.svelte    # Native `<dialog>` keyboard shortcuts reference (`?`)
    │   ├── Toaster.svelte            # Floating `aria-live` toast queue with action button support
    │   └── PwaStatusBadge.svelte     # Compact offline connectivity indicator pill
    └── ui/
        ├── platform.ts               # SSR-safe Apple vs. non-Apple modifier key label helpers
        ├── theme-init.ts             # Runtime theme-mode controller & cross-tab sync
        ├── color-tokens.ts           # Token definitions, contrast math & CSSOM overrides
        ├── quick-nav.ts              # Top-bar shortcut catalog, persistence & pub/sub
        ├── scroll-memory.ts          # Per-route / section scroll offset memory (50-entry LRU)
        ├── toast.ts                  # Zero-dependency pub/sub toast notification store
        ├── clipboard.ts              # Async Clipboard API helper with toast feedback
        └── pwa-install.ts            # Workbox SW update polling, offline-ready & `beforeinstallprompt` lifecycle
```

---

## Boot Execution Order

```text
0. public/theme-boot.js (blocking <head> script)
     └─ Applies .light/.dark, color-scheme, active canvas background-color via CSSOM,
        saved CSS custom properties, and <meta name="theme-color"> before first paint.
1. main.ts -> window error / unhandledrejection hooks
     └─ Captures uncaught runtime & async errors into in-memory telemetry (GPC/DNT-aware).
2. main.ts -> initTheme()
     └─ Hydrates theme state, hands inline canvas/color-scheme back to app.css once loaded,
        and attaches OS prefers-color-scheme & cross-tab storage listeners.
3. main.ts -> mount(App, { target: #app })
     └─ Renders shell, SideNav, auto-hiding header pill, CommandPalette, ShortcutsDialog,
        Toaster, and subscribes App.svelte to router.ts (popstate + navigate()).
4. main.ts -> initPwaAutoUpdate() & initWebAnalytics()
     └─ Registers Workbox service worker, binds beforeinstallprompt/appinstalled/offlineReady
        listeners, and optionally loads cookie-free analytics after mount when configured.
```

---

## State & Dependency Flow

Core controllers live in plain TypeScript modules (`*.ts`) using lightweight `Set`-based pub/sub rather than Svelte runes, keeping them framework-agnostic and SSR-safe:

| Module            | Pub/Sub Hook                                                            | Subscribers                                                                | Sync Scope                                        |
| :---------------- | :---------------------------------------------------------------------- | :------------------------------------------------------------------------- | :------------------------------------------------ |
| `router.ts`       | `subscribeRoute`                                                        | `App.svelte`                                                               | Same-tab (`navigate`, `popstate`)                 |
| `theme-init.ts`   | `subscribeTheme`                                                        | `ThemeToggle.svelte`, `Settings.svelte`                                    | Same-tab + cross-tab (`storage`) + OS media query |
| `color-tokens.ts` | `subscribeColors`                                                       | `ColorCustomizer.svelte`, `Settings.svelte`                                | Same-tab + cross-tab (via `theme-init.ts`)        |
| `quick-nav.ts`    | `subscribeQuickNav`, `subscribeTopTheme`                                | `App.svelte`, `QuickNavCustomizer.svelte`, `Settings.svelte`               | Same-tab + cross-tab (`storage`)                  |
| `toast.ts`        | `subscribeToasts`                                                       | `Toaster.svelte`                                                           | Same-tab (max 3 visible, auto-dismiss + actions)  |
| `pwa-install.ts`  | `subscribePwaUpdate`, `subscribePwaOfflineReady`, `subscribePwaInstall` | `App.svelte`, `SideNav.svelte`, `Settings.svelte`, `CommandPalette.svelte` | SW update polling, offline-ready & PWA install    |

`scroll-memory.ts` maintains an in-memory `Map` for zero-latency route switches, debounces `localStorage` writes during active scrolling (`150ms`), flushes immediately on route swap, `pagehide`, and `visibilitychange`, and exposes `syncPageScrollMemory()` for backup restore/wipe. `Workspace.svelte` follows the same debounced write (`250ms`) + flush-on-hide/unmount pattern.

### Module Dependency Rules

- **One-way theme dependency:** `theme-init.ts` imports `color-tokens.ts`. Never import `theme-init.ts` inside `color-tokens.ts` (prevents circular imports).
- **Single-source backup sync:** `backup.ts` validates all present allowlisted keys atomically before mutating `localStorage`, prunes default values, and calls `applyTheme(getStoredTheme())`, `syncQuickNav()`, and `syncPageScrollMemory()`, updating all mounted subscribers in the same tab without a page reload.
- **Deduplicated UI feedback:** Offline status renders in `PwaStatusBadge.svelte`; waiting Service Worker updates surface once as a persistent `Toaster` notification with a **Reload** action; offline readiness and backup export/import/reset outcomes report via `Toaster`.

---

## Keyboard Shortcuts & Accessibility

| Shortcut        | Action                                                                        |
| :-------------- | :---------------------------------------------------------------------------- |
| `Ctrl+K` / `⌘K` | Toggle `CommandPalette` (also accessible via header & SideNav search buttons) |
| `?`             | Toggle `ShortcutsDialog` (ignored while focused in text inputs)               |
| `Alt+1` / `⌥+1` | Navigate to Home (`/`) using physical `Digit1` key code                       |
| `Alt+2` / `⌥+2` | Navigate to Workspace (`/workspace`) using physical `Digit2` key code         |
| `Alt+3` / `⌥+3` | Navigate to Settings (`/settings`) using physical `Digit3` key code           |
| `Esc`           | Close active `<dialog>`, mobile `SideNav`, or expanded header pill            |

- **Landmark & Route Accessibility:** Includes a keyboard-only **Skip to main content** link targeting `#main-content` and a visually hidden `aria-live="polite"` announcer that speaks updated page titles on SPA route transitions.
- **Focus Management & Recovery:** Native `<dialog>` modals (`CommandPalette`, `ConfirmDialog`, `ShortcutsDialog`) handle modal focus trapping, `Escape` dismissal, and drag-safe backdrop clicks; global shortcuts pause while another modal dialog is open; destructive `ConfirmDialog` instances default focus to **Cancel**. Mobile `SideNav` traps `Tab` focus while open, restores focus to the trigger element on close, and closes automatically when `CommandPalette` or `ShortcutsDialog` opens below `1024px`. Route rendering is wrapped in a `pathname`-keyed `<svelte:boundary>` so navigating away clears a failed page automatically.
- **Consistent Focus Rings:** `app.css` sets base `outline-color: var(--ring)` so `transition-colors` never flashes white or dark outlines during rapid `Tab` navigation. Overflow containers (`SideNav`, `OverflowPillBar`, header pill, `ThemeToggle`, preset pills) use inset `-outline-offset-2` to prevent clipping, and hidden file inputs use `has-focus-visible:`.

---

## Design Tokens, Print & Sync Invariants

`src/client/app.css` defines **23 CSS custom properties** driven by **11 user-editable `#rrggbb` tokens** (`light-dark()`):

- **Neutrals:** `--canvas`, `--surface`, `--ink`, `--ink-muted`, `--border` (`--surface-2` is derived via `color-mix()`).
- **Brand Accent:** `--accent`, `--accent-ink` (`--accent-soft` is derived via `color-mix()`).
- **Semantic Status:** `--success`, `--warning`, `--danger`, `--info` (`*-soft` derived in CSS; `*-ink` auto-calculated via APCA perceptual contrast in `color-tokens.ts`).
- **Structural:** `--ring` (`var(--accent)`), `--scrim` (flat translucent backdrop; avoids GPU-heavy blur).
- **Print Stylesheet:** An unlayered `@media print` block hides `aside`, `header`, `footer`, `[data-toaster]`, and `[data-print-hide]` controls while forcing high-contrast light output for clean note and legal document printing.

> **Sync Invariant:** Whenever any of the 11 default light/dark hexes or the `0.3291` APCA crossover changes, update all synced locations together (enforced automatically by `tests/unit/sync-invariant.test.ts`):
>
> 1. `src/client/app.css`
> 2. `src/client/shared/ui/color-tokens.ts`
> 3. `public/theme-boot.js` (canvas defaults, token list, storage keys & APCA crossover)
> 4. `index.html` (`<meta name="theme-color">` canvas defaults)

---

## Local Storage & Backup Schema

All persisted keys are strictly allowlisted in `src/client/shared/storage/backup.ts` (`BACKUP_STORAGE_KEYS`):

| Key                     | Format                                                           | Limits / Behavior                                                        |
| :---------------------- | :--------------------------------------------------------------- | :----------------------------------------------------------------------- |
| `theme-mode`            | `'light' \| 'dark'`                                              | Key removed when set to `'system'`                                       |
| `theme-colors`          | JSON `{ light?: Record<Token, Hex>, dark?: Record<Token, Hex> }` | Exact `#rrggbb` only; defaults pruned; key removed when empty            |
| `app-workspace-notes`   | Plain UTF-8 text                                                 | Max `200,000` characters; debounced `250ms`; key removed when empty      |
| `quick-nav-items`       | JSON `QuickNavId[]`                                              | Validated against `QUICK_NAV_CATALOG`; key removed when matching default |
| `quick-nav-show-theme`  | `'0' \| '1'`                                                     | Key removed when matching default (`true`)                               |
| `page-scroll-positions` | JSON `Record<string, number>`                                    | Positive finite integers, max `50` LRU entries; key removed when empty   |

### Backup Envelope (`schemaVersion: 1`)

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-28T00:00:00.000Z",
  "data": {
    "theme-mode": "system",
    "theme-colors": "{\"dark\":{\"accent\":\"#38bdf8\"}}",
    "app-workspace-notes": "...",
    "quick-nav-items": "[\"landing\",\"workspace\",\"settings\",\"support\"]",
    "quick-nav-show-theme": "0",
    "page-scroll-positions": "{\"/settings#all\":320}"
  }
}
```

- **Schema Migration Hook:** `migrateBackupPayload()` validates `schemaVersion` and provides a single upgrade path for future schema revisions.
- **Atomic Full-Snapshot Restore:** Present keys are validated before any write occurs, existing allowlisted keys are backed up in memory and rolled back if `localStorage.setItem()` fails (e.g., quota exhaustion), and omitted allowlisted keys are cleared back to defaults so older snapshots never leave stale overrides behind.
- **Validation Caps:** Enforces a 2 MB UTF-8 byte ceiling (`TextEncoder` + `File.size`), `Object.hasOwn` prototype-pollution guards, and strict per-key sanitization before touching `localStorage`.

---

## Security, Privacy & Container Hardening

- **Strict CSP & Headers (`infra/caddy/Caddyfile`):** Zero `{@html}`, `innerHTML`, `eval`, or runtime `<style>` injection. Dynamic styles use CSSOM (`element.style.setProperty`). Enforces HSTS (`max-age=31536000`), `Cross-Origin-Resource-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`, no COOP/COEP headers, and isolated `default-src 'none'; sandbox` on `/*.svg`.
- **Isolated Demo Origin:** `DEMOS_DOMAIN` serves `/srv/demos` with its own CSP (`form-action 'none'`), preventing access to main-origin storage or cookies.
- **Container Hardening:** `docker-compose.yml` drops all Linux capabilities except `NET_BIND_SERVICE`, sets `no-new-privileges:true`, binds `/healthz` strictly to `127.0.0.1:8080`, and persists TLS state in named Docker volumes.
- **Safe Routing & PWA:** `router.ts` resolves target URLs against `window.location.origin` and rejects cross-origin targets or non-HTTP(S) schemes (`javascript:`, `data:`). Workbox excludes `/^\/api/` from `navigateFallback`.
- **Privacy Signals & Analytics:** `telemetry.ts` stores up to 50 error/diagnostic events in RAM only (cleared on tab close) and optionally loads cookie-free analytics in production when configured. Both diagnostics and analytics are disabled automatically when Global Privacy Control (`public/.well-known/gpc.json`) or Do Not Track is enabled.
- **Minimal Motion:** Minimal shell transitions (`enter-panel`, `header-proximity`, `header-pill`) live directly in `app.css` and honor `prefers-reduced-motion: reduce`.
- **Dead-Code Hygiene:** `knip.json` configures `bun run deps:deadcode` in CI to catch unused files, exports, and dependencies.

---

## Browser Compatibility

- **Baseline:** Chrome 123+, Edge 123+, Firefox 121+, Safari 17.5+ (required for CSS `light-dark()`, `color-mix()`, and `:has()`, enforced via `build.target` in `vite.config.ts`).
- **Progressive Enhancement:** Scroll-driven timelines (`view()`, `scroll()`), `@starting-style`, `linear()` spring curves, and View Transitions (`document.startViewTransition`) are gated behind `@supports` or runtime feature checks and degrade cleanly without breaking layout or interactivity.
