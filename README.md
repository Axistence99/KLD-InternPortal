# KLD Intern Portal

A web portal for the BS Psychology practicum at Kolehiyo ng Lungsod ng Dasmariñas (KLD). Students can select a host company and track their requirements; coordinators can review documents, monitor deployment, and issue certificates.

**Vercel site:** https://kld-intern-portal.vercel.app
**GitHub Pages test site:** https://axistence99.github.io/KLD-InternPortal/ (requires GitHub Pages to be enabled and the Actions deployment to succeed)

## Current status

The project includes a React frontend, an Express API, and MongoDB storage. Vercel hosts the frontend and API; MongoDB Atlas stores the data. The API uses authenticated sessions rather than relying on frontend-only role switching.

GitHub Pages hosts static frontend files only. Its build is configured to call the Vercel API, which accesses MongoDB. For that connection to work, the API must allow the GitHub Pages origin in `CORS_ORIGIN`, and GitHub Pages must be enabled. Browser restrictions on third-party cookies may prevent cross-site sign-in; use the Vercel site if that happens. Pages tests use the same database as the Vercel site and can change its data.

The Vercel API does not automatically seed accounts or demo data. An empty database requires accounts to be provisioned before signing in. Never run the destructive demo seed against a database containing data you want to keep.

## Requirements

- Node.js 22 (`>=22 <23`)
- pnpm 10.34.3
- MongoDB for persistent data (for example, MongoDB Atlas)

Install the frontend dependencies with `pnpm install --frozen-lockfile`. For local API settings, see `server/.env.example` and `MERN_SETUP.md`. Keep `.env` files and credentials out of Git.

## Running locally

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The Vite frontend defaults to http://localhost:5173; use `VITE_PORT=... pnpm dev` to change the port. Run the API separately from `server/` after configuring its environment. The standalone server can seed an empty database with demo data; use a dedicated local database, not production.

## Useful commands

```bash
pnpm typecheck       # TypeScript checks
pnpm build           # Type-check and build the frontend into dist/
pnpm preview         # Preview the frontend build
pnpm format:check    # Check formatting
cd server && npm test  # Run the server test suite (install server dependencies first)
```

## Project structure

```text
src/                 React frontend, pages, components and API client
server/src/          Express API, database models, authentication and routes
server/tests/        API tests
api/index.js         Vercel serverless entry point
public/              Static assets
.github/workflows/   GitHub Pages deployment workflow
vercel.json          Vercel build, function, routing and headers configuration
```

When referencing files in `public/`, use `import.meta.env.BASE_URL` so paths work both at the domain root and under `/KLD-InternPortal/`.

## Deployment

Pushes to `main` trigger `.github/workflows/deploy.yml`, which builds the GitHub Pages frontend with the repository-specific base path and Vercel API URL. In **Settings → Pages**, select **GitHub Actions** as the source. Check the Actions tab to confirm that the build and deployment completed. The workflow can also be run manually against `main`.

The Vercel deployment runs the frontend and API. Configure `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV`, `STRICT_DB`, and `CORS_ORIGIN` in Vercel; never commit secrets. For the current hosts, `CORS_ORIGIN` should include both `https://kld-intern-portal.vercel.app` and `https://axistence99.github.io`, separated by a comma. Redeploy after changing environment variables. The API health endpoint is `/api/health`.

GitHub Pages cannot set custom response headers, so the build injects a Content Security Policy meta tag including the configured API origin. See `DEPLOY_VERCEL.md` and `MERN_SETUP.md` for additional setup details; older documentation may refer to the original repository or prototype.

Site assignments and capacity updates use MongoDB transactions. MongoDB Atlas supports these; a self-hosted local MongoDB must run as a replica set or sharded cluster. The development in-memory fallback starts a temporary replica set. Existing occupied counts are interpreted as portal-assigned students plus the remaining external count; coordinators should review these values before editing.
