# KLD-OJT — Practicum Desk

Manage BS Psychology OJT placements, requirements, document generation, and verification in one portal for KLD students and coordinators.

🌐 **Live site (GitHub Pages):** https://world-dash-two.github.io/KLD-OJT/

## Tech Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4

## Local Development

Requires Node.js 22+ and pnpm 10.

```bash
pnpm install
pnpm dev
```

## Production Build

```bash
pnpm build
pnpm preview
```

## Deployment

Every push to `main` automatically builds the app with `GITHUB_PAGES=true` (setting Vite's `base` to `/KLD-OJT/`) and deploys `dist/` to GitHub Pages via `.github/workflows/deploy.yml`.
