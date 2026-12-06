# KLD Practicum Desk (KLD-OJT)

A web portal for the BS Psychology practicum at Kolehiyo ng Lungsod ng Dasmariñas (KLD). It gives students one place to pick a host company, prepare their Letter of Intent, and track requirement submissions, and gives the OJT coordinator a desk for verifying documents, monitoring 400-hour deployment progress, and issuing endorsements and Certificates of Completion.

Live site: hosted on Netlify and deployed automatically from `main` (see [Deployment](#deployment)). The old `world-dash-two.github.io/KLD-OJT/` address was retired when this repository became private, because GitHub Pages on a free organization plan only serves public repositories.

## Current status

This is still a front-end prototype. There is no backend, database, or login server yet. All records come from `src/data/mockData.ts` and React state, so anything you change (reserved slots, re-uploaded files, approvals, issued certificates) resets when you refresh the page.

To look around, open the login page and use the **Student** or **Coordinator** buttons under **Demo Access**. You can also switch between screens using the role menu in the header. The sign-in form only checks that the email ends in `@kld.edu.ph`; it does not authenticate a real account.

## Requirements

- Node.js 22 (`>=22 <23`)
- pnpm 10.34.3

Both are pinned in `.mise.toml` and `package.json`. If you use [mise](https://mise.jdx.dev/), run `mise install` in the project folder. Otherwise, with Node 22 installed:

```bash
corepack enable
# or: npm install -g pnpm@10.34.3
```

## Running locally

```bash
pnpm install
pnpm dev
```

Vite runs on http://localhost:8443 by default (port `8443` is fixed in `vite.config.ts`). To use another port:

```bash
PORT=5173 pnpm dev
```

## Useful commands

```bash
pnpm typecheck      # run tsc --noEmit
pnpm build          # type-check, then output the production build to dist/
pnpm preview        # serve dist/ locally to check the production build
pnpm format         # format files with oxfmt
pnpm format:check   # check formatting without changing files
```

There is no automated test suite yet. Before pushing, at least run `pnpm build` and click through both the student and coordinator desks at desktop and mobile widths.

## Project structure

```text
src/
  admin/         Coordinator pages (dashboard, companies, verification queue,
                 deployment tracker, batch generator, COC issuance, audit logs)
  student/       Student pages (company selection, templates & LOI, requirement uploads)
  portals/       Login screen
  components/    Shared layout, role switcher, icons, badges, and feedback notices
  data/          Mock records used by both desks
  hooks/         Dialog open/close and keyboard handling
  lib/           Document display helpers
  App.tsx        Top-level role state and actions shared across desks
  types.ts       Shared TypeScript types
  index.css      Base styles, layout, and responsive rules
  fonts.css      Self-hosted Manrope and Newsreader @font-face rules
public/          Static files (KLD seal, campus photos, fonts, _headers, _redirects)
```

When referencing files in `public/` from code, prefix them with `import.meta.env.BASE_URL` (for example `` `${import.meta.env.BASE_URL}kld-seal.png` ``). Netlify serves from `/`, but `BASE_URL` keeps assets working if the app is ever hosted under a subpath.

## Working on features

- `main` is the shared branch and deploys automatically. Do day-to-day work on your own branch (for example `ong` or `chua`) and keep it updated from `main` before opening a pull request.
- `pnpm build` runs TypeScript first, so type errors will fail CI.
- When merging a pull request into `main`, use a regular merge commit rather than squash merge so each teammate's commits stay credited to their GitHub account on the Contributors page.

## Deployment

Production is hosted on **Netlify** from this private repository. GitHub Actions builds the site and uploads `dist/` with the Netlify CLI, so Netlify does not need direct Git access to the private organization repository (which Netlify's Free plan does not include).

Pushes to `main` (or **Actions → Deploy to Netlify → Run workflow**) run `.github/workflows/deploy.yml`:

1. Installs dependencies with `pnpm install --frozen-lockfile` on Node 22.
2. Runs `pnpm build` (TypeScript check + Vite build with `base: '/'`). `GITHUB_PAGES` is intentionally not set.
3. Verifies `dist/index.html`, `dist/_headers`, and `dist/_redirects` exist and contain no `/KLD-OJT/` subpath or Git LFS pointer text.
4. Deploys `dist/` with `netlify-cli` `--prod` and writes the live URL to the workflow summary and the repository's **Deployments** panel (`netlify-production`).

Required repository secrets (**Settings → Secrets and variables → Actions**):

- `NETLIFY_AUTH_TOKEN` — a Netlify personal access token
- `NETLIFY_SITE_ID` — the Netlify site's API ID (**Site configuration → Site details**)

Until both secrets are set, the workflow logs a notice and skips without failing. Create the Netlify site as a **manual deploy** site rather than connecting the private GitHub organization repository on Netlify's Free plan.

All GitHub Actions are pinned to full commit SHAs. Netlify sends real security headers from `public/_headers` and SPA fallback rules from `public/_redirects` (mirrored in `netlify.toml`); `vite.config.ts` also injects a `<meta>` Content Security Policy as a fallback. Keep `netlify.toml`, `public/_headers`, and `vite.config.ts` in sync if an external API is added later.

## More docs

- [DOCUMENTATION.md](./DOCUMENTATION.md) - page behavior, file responsibilities, configuration, and known limitations
- [SECURITY.md](./SECURITY.md) - security measures, limitations, and how to report an issue
- [FINAL_AUDIT.md](./FINAL_AUDIT.md) - latest production-readiness audit notes
