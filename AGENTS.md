# AGENTS.md

Instructions for AI coding assistants working in this repository (`self-hosted/1-local`).

## Stack

- **Frontend:** Svelte 5 + Tailwind CSS v4 + Vite 8 + `vite-plugin-pwa`
- **Hosting:** Docker multi-stage build + Caddy 2 (`Dockerfile`, `docker-compose.yml`, `infra/caddy/Caddyfile`)
- **Tooling:** Bun, TypeScript 6 (strict), Biome 2, Vitest, Playwright, `just`

## Verification Commands

Always run these before finishing a task and ensure zero errors or warnings:

```bash
bun run check
bun run lint
bun run test
bun run build
```

## Hard Rules

1. **Fix Root Causes, Never Suppress:** Do not silence compiler, `svelte-check`, or Biome errors with `@ts-ignore`, `@ts-expect-error`, `any`, or lint-ignore comments.
2. **Svelte 5 Runes Only:** Use Svelte 5 runes (`$state`, `$derived`, `$effect`, `$props`) instead of legacy Svelte 4 syntax (`export let`, `$:`).
3. **Formatting & Line Endings:** Preserve UTF-8 (no BOM), LF line endings, and 2-space indentation enforced by `.editorconfig` and `biome.json`.
4. **Secret Hygiene:** Never read, print, or commit `.env`, private keys, or `volumes/`. Update `.env.example` whenever adding configuration keys.
5. **Local-First Scope:** Keep `1-local` strictly client-side with zero backend API or database dependencies unless explicitly upgrading to a higher blueprint tree.
6. **Conventional Commits & Docs:** Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`) and update `README.md` or `CHANGELOG.md` when changing commands, configuration, or user-facing behavior.

## Assets & Motion Rules

- **Neutral Starter UI:** Keep UI controls text-based and semantic with zero bundled brand images or inline SVG markup; add your own favicon, PWA icons, and social preview images in `public/`.
- **Motion:** Keep motion minimal and reduced-motion safe (`prefers-reduced-motion: reduce`), with zero idle background animation.
- **Strict CSP:** Keep `style-src 'self'` (no `'unsafe-inline'`), no COOP/COEP headers, and serve `/*.svg` under `Content-Security-Policy: default-src 'none'; sandbox` in `infra/caddy/Caddyfile`.
