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

- **Live site:** https://world-dash-two.github.io/KLD-OJT/
- Production builds set `GITHUB_PAGES=true` so Vite emits `/KLD-OJT/` asset paths.
- **Current mode (branch):** the compiled `dist/` output is published from the `gh-pages` branch (`/root`), which GitHub deploys automatically.
- **Optional (Actions mode):** switch **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. `.github/workflows/deploy.yml` auto-detects the active source—every push to `main` always verifies a clean production build, and automatically deploys when Source is set to `GitHub Actions`.
