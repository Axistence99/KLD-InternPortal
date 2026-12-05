# KLD-OJT — Practicum Desk

Manage BS Psychology OJT placements, requirements, document generation, and verification in one portal for KLD students and coordinators.

🌐 **Live site (GitHub Pages):** https://world-dash-two.github.io/KLD-OJT/

> **Status: front-end prototype.** No backend, API, database or authentication — all data is mock data held in React state and resets on reload.

📘 **Full documentation:** [DOCUMENTATION.md](./DOCUMENTATION.md) — features, file responsibilities, configuration, deployment, development notes and known limitations.

🔒 **Security:** [SECURITY.md](./SECURITY.md) — security practices, known limitations, required environment variables and how to report a vulnerability.

## Tech Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4

## Local Development

Requires Node.js 22 and pnpm 10.34.3 (pinned in `.mise.toml`).

```bash
pnpm install
pnpm dev
```

Serves on **http://localhost:8443** by default. Set `PORT` to change it, e.g.
`PORT=5173 pnpm dev`. The server binds `0.0.0.0` and allows `.e2b.app` preview hosts.

## Type Checking, Production Build and Preview

```bash
pnpm typecheck   # strict type check (tsc --noEmit)
pnpm build       # type-check, then build to dist/
pnpm preview     # serve the built output
```

`pnpm build` runs the type check first, so a type error fails the build and CI.

There is **no automated test suite** in this repository, so there is no `pnpm test`. Accessibility
and responsive behaviour were verified manually with headless Chromium and axe-core, which are
not project dependencies.

## Deployment

Deployment is handled by `.github/workflows/deploy.yml` on push to `main`.

The workflow builds with `GITHUB_PAGES=true` (setting Vite's `base` to `/KLD-OJT/`), reads the
repository's Pages configuration, and deploys `dist/` when the source is **GitHub Actions**.

This repository previously used a `gh-pages` branch source, so pushes to `main` built and
verified but never published. The source was switched to GitHub Actions on 2026-12-06 and
deploys now run on every push to `main`.

All actions are pinned to full commit SHAs, so the deploy job only changes when the pins are
deliberately updated.

### Optional: Netlify (real security headers)

GitHub Pages cannot send response headers. `netlify.toml` carries a full header set —
including `frame-ancestors 'none'`, which a `<meta>` CSP cannot express — plus
`public/_headers` and `public/_redirects` for hosts that use that convention. A
`deploy-netlify` job deploys there automatically once the `NETLIFY_AUTH_TOKEN` and
`NETLIFY_SITE_ID` repository secrets exist; without them it is skipped.
