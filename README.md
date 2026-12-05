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

Requires Node.js 22+ and pnpm 10 (pinned in `.mise.toml`).

```bash
pnpm install
pnpm dev
```

Serves on **http://localhost:8443** by default. Set `PORT` to change it.

## Type Checking, Production Build and Preview

```bash
pnpm exec tsc --noEmit   # strict type check
pnpm build               # builds to dist/
pnpm preview             # serve the built output
```

There is **no automated test suite** in this repository, so there is no `pnpm test`.

## Deployment

Deployment is handled by `.github/workflows/deploy.yml` on push to `main`.

The workflow always builds with `GITHUB_PAGES=true` (setting Vite's `base` to `/KLD-OJT/`), then checks how the repository's Pages site is configured:

- **Source = GitHub Actions** → `dist/` is uploaded and deployed to GitHub Pages.
- **Source = a branch** (this repo also has a `gh-pages` branch) → the production build is still verified, but the deploy step is skipped and the workflow logs a notice.

To enable automatic deploys, set **Settings → Pages → Source** to **GitHub Actions**.
