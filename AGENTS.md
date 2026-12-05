# figma-make-app

React + Vite + Tailwind CSS project running inside Figma Make.

## Development Server

A Vite development server is **already running** on `$PORT` (default 8443). You don't need to start it manually.

- Preview URL: The user can access the running app through the preview panel
- Hot reload: Changes to source files are reflected immediately

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - Root component: owns all application state (current role, requirement lists, issued certificates) and renders the login screen or one of the two portals
- `src/types.ts` - Shared types (`Role`, `DocumentRecord`, `Company`, `CertificateStudent`, …)
- `src/data/mockData.ts` - Every seed dataset and UI constant; no data is fetched or persisted
- `src/lib/documentDisplay.ts` - Pure helpers for status tones/labels, hour maths and initials
- `src/hooks/useDialog.ts` - Shared modal behaviour (focus trap, Escape to close, focus restore)
- `src/components/` - `primitives.tsx` (Icon, Crest, Badge), `shared.tsx` (PageHeading, Kpi, ToggleSwitch), `feedback.tsx` (PrototypeNotice, EmptyState), `Shell.tsx` (nav chrome), `RoleSwitcher.tsx`
- `src/fonts.css` - `@font-face` declarations for the self-hosted Manrope/Newsreader woff2 files in `public/fonts/`
- `src/portals/LoginPage.tsx` - Sign-in screen
- `src/student/` - `StudentPortal.tsx` router plus one file per screen (CompanySelectionPage, DocumentsPage, RequirementsPage)
- `src/admin/` - `AdminPortal.tsx` router plus one file per screen (AdminDashboardPage, CompaniesAdminPage, VerificationQueuePage, DeploymentPage, BatchGeneratorPage, CertificateGeneratorPage, AuditLogsPage, ActivityTable)
- `src/index.css` - Global CSS entrypoint and Tailwind CSS v4 import. Order matters: base rules, then the redesign overrides, then the responsive layer, then the consistency/token layer. New global rules go at the end or they will be silently overridden.
- `index.html` - Vite HTML shell containing the `#root` element and loading `src/main.tsx`
- `package.json` - Project dependencies and the Vite build, development, preview, and formatting scripts
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4, and Figma Make plugins plus the `@` alias for `src`
- `.mise.toml` - Toolchain versions for Node.js and pnpm

## Dependencies

- Runtime: React 19 and React DOM 19
- Styling: Tailwind CSS v4 with the `@tailwindcss/vite` plugin
- Build tooling: Vite 8, TypeScript 5.7, and `@vitejs/plugin-react`
- Formatting: oxfmt

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put global CSS or Tailwind v4 theme customization in `src/index.css`. This scaffold does not need a Tailwind config file or PostCSS config.

`src/main.tsx` imports `src/index.css`, so global font wiring belongs in `src/index.css`. Keep CSS `@import` statements first, then add any `@font-face` rules and font-family defaults there.

Tailwind emits utility classes in `@layer utilities`, and CSS outside any cascade layer overrides every layer regardless of specificity. Put global element styles, such as resets and defaults for `body`, headings, `button`, or `input`, inside `@layer base { ... }` so utility classes on those elements still apply. Tailwind's Preflight already applies `box-sizing: border-box`, removes default margins, and sets `font: inherit` on form controls, so do not repeat those rules.
