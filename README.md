# self-hosted/1-local

**Family:** Self-Hosted (Tree 1 of 4)  
**Stack:** Svelte 5 + Tailwind v4 + Vite PWA + Docker + Caddy

## Status

| Layer                                                      | State |
| :--------------------------------------------------------- | :---: |
| Directory Scaffold                                         |  ✅   |
| Dotfiles (`.editorconfig`, `.gitattributes`, `.gitignore`) |  ✅   |
| Toolchain & App Configs                                    |  ✅   |
| Application Source                                         |  ✅   |
| Docker / Caddy / CI Deployment                             |  ✅   |

## Prerequisites

- Bun (or Node.js LTS)
- Docker & Docker Compose (for local container preview and VPS deployment)

## Environment & Local Config Files

- `.env.example` -> copy to `.env` for local Vite variables and Caddy domains (`APP_DOMAIN`, `DEMOS_DOMAIN`, `APP_CSP_UPGRADE`)

## Quick Start

```powershell
# 1. Copy this blueprint into a new project folder
Copy-Item -Recurse -Path .\self-hosted\1-local -Destination ..\my-new-app
Set-Location ..\my-new-app
git init

# 2. Configure local environment template
Copy-Item .env.example .env -ErrorAction SilentlyContinue

# 3. Install, initialize names/domain, and run dev server
bun install
bun run init:template
bun run dev

# 4. Or preview the production Caddy container locally
bun run docker:up
```

## Production VPS Notes

1. Set `APP_DOMAIN="yourdomain.com"`, `DEMOS_DOMAIN="demos.yourdomain.com"`, and `APP_CSP_UPGRADE="; upgrade-insecure-requests"` in `.env`.
2. Open firewall ports `80` and `443` only; Caddy handles automatic TLS certificates and HTTP/3.
3. Run `bun run caddy:validate` before `bun run docker:up`.

## Architecture Notes

- Pure local-first static PWA served by Caddy inside a hardened Alpine container (`cap_drop: ALL`, `cap_add: NET_BIND_SERVICE`, `no-new-privileges`).
- Zero backend database or server runtime overhead.
- Strict CSP (`style-src 'self'`, `/*.svg` isolated under `default-src 'none'; sandbox`) with neutral text-based starter UI (add your own favicon and icons in `public/`).

## Next Phase Upgrade

Upgrade to `self-hosted/2-local-sqlite` to add local SQLite WASM (`opfs-sahpool`), Crypto Worker, Drizzle, and Zod.

## License

[MIT](LICENSE) © 2027 Pravin Raja R
