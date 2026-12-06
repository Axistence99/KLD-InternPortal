# KLD-OJT — Application Structure & Code Review

Written 2026-12-06 against commit `209f78a` (`main` == `chua`). Branch `ong` adds this file and inline review comments on top.

**What this document is:** a map you can use while working on any screen — for every page it lists the exact files to open, in the order the app renders them — followed by the full code-review findings (`High`, `Medium`, `Low`). Inline comments for the same findings are tagged `NOTE(review):`; `grep -rn "NOTE(review)"` finds them.

**Scope rule for this pass:** no runtime behaviour was changed. Where a fix needed a logic change (e.g. certificate eligibility), it is documented here instead of applied. Nothing here has been merged to `main`.

---

## 1. Mental model — what happens on page load

```text
index.html                      (Vite document shell; CSP injected by vite.config.ts)
  └─ src/main.tsx               React 19 root, <React.StrictMode>, imports src/index.css
       └─ src/App.tsx           session restore + top-level role routing
            ├─ status=checking  → full-screen spinner ("Restoring your session…")
            ├─ status=anonymous → <LoginPage/>
            ├─ role=student     → src/student/StudentPortal.tsx   (3 tabs)
            └─ role=admin       → src/admin/AdminPortal.tsx       (7 tabs)
                 └─ both portals render inside src/components/Shell.tsx (sidebar rail + topbar)
```

Routing is **state, not URLs** — the URL never changes, there is no deep-linking or back-button support (see finding 28 and the Low list). `App.tsx` owns:

- the session state machine (`checking → anonymous | signed-in`), restored via `GET /api/auth/me` (httpOnly cookie `kld_session`),
- the `role` value (`'login' | 'student' | 'admin'` — a coordinator maps to `admin`),
- the student requirement lists (`preDeploymentDocuments`, `postOjtDocuments`) fetched from `/api/requirements?phase=…` and shared with the checklist screen,
- `certificateIssued` (from `/api/certificates/me`) and the student "records failed to load" retry screen.

Page indices are **positional** and must match `STUDENT_NAV` / `ADMIN_NAV` in `src/data/mockData.ts`. `StudentPortal` defaults to tab `2` (Requirements); `AdminPortal` defaults to tab `0` (Overview).

---

## 2. Top-level tree

```text
KLD-OJT/
├─ index.html                  Document shell (viewport, charset, root div, module script)
├─ vite.config.ts              Vite 8 + Tailwind v4 config; injects CSP <meta> at build; base '/' or /KLD-OJT/ on Pages
├─ package.json / pnpm-lock    Frontend deps (React 19, Vite 8, Tailwind 4); Node 22, pnpm 10.34.3
├─ tsconfig.json               TS strict; tsc --noEmit is the build gate
├─ .github/workflows/deploy.yml  GitHub Pages deploy (main + chua pushes; build_type detection, SHA-pinned actions)
├─ netlify.toml, public/_headers, public/_redirects   Optional Netlify target (headers + SPA fallback)
├─ .figma/make/*               Figma Make runtime config (site.json: title, favicon, OG, robots)
├─ public/                     kld-seal.png, campus-*.jpg, favicon.png, fonts/*.woff2 (self-hosted Manrope/Newsreader)
├─ src/                        ★ Frontend application (see §3–§4)
├─ server/                     ★ Express + MongoDB API (see §5)
└─ docs: README.md, DOCUMENTATION.md, MERN_SETUP.md, SECURITY.md, FINAL_AUDIT.md, AGENTS.md, CLAUDE.md, this file
```

---

## 3. Screen → file map ("which files to open")

### 3.0 Global chrome (present on every authenticated screen)

| Open this page | Open these files |
| --- | --- |
| Sidebar rail / mobile drawer, breadcrumb crumb, notification bell, sign-out, role switcher, layout grid | `src/components/Shell.tsx` → `src/components/RoleSwitcher.tsx` → `src/components/primitives.tsx` (`Icon`, `Badge`, `Crest`) → `src/components/shared.tsx` (`PageHeading`, `Kpi`, `ToggleSwitch`) → `src/index.css` (`.app-shell`, `.sidebar`, `.topbar`, `.content`) |
| Icons / badges / crest used everywhere | `src/components/primitives.tsx` (inline SVG `ICON_PATHS` for 25 icon names) |

### 3.1 Screen: Sign-in (`role = login`)

| Concern | Files |
| --- | --- |
| Layout, form, demo buttons, no-backend notice | `src/portals/LoginPage.tsx` |
| Session creation / restore / cookie | `src/lib/api.ts` (`api.login`, `api.me`, `API_CONFIGURED`) → `server/src/routes/auth.js` + `server/src/auth.js` (JWT, bcrypt, httpOnly cookie) |
| "Could not load your records" retry screen | `src/App.tsx` (role branch) |

Notable: the sign-in is real (bcrypt + JWT + httpOnly cookie). The two **Demo Access** buttons call `api.login()` with the seeded accounts — they are not a role bypass. The `RoleSwitcher` in the top corner (also shown on Login) **is** a local state flip with no session re-check (see finding M5).

### 3.2 Student portal — `src/student/StudentPortal.tsx`

Default landing tab is **Requirements** (`useState<number>(StudentPage.Requirements)`).
Tabs (order must match `STUDENT_NAV`): `0 Company & Slots · 1 Documents & LOI · 2 Requirements`.

| Tab | Files (open in order) |
| --- | --- |
| **0 — Company & Slots** (browse HTEs, reserve a slot) | `src/student/CompanySelectionPage.tsx` (search/filter/reserve dialog, 409 handling) → `src/lib/api.ts` (`companies`, `reserveSlot`) → `server/src/routes/companies.js` (atomic `$expr: occupied < quota` update) → `src/components/primitives.tsx`, `src/components/shared.tsx`, `src/components/feedback.tsx` |
| **1 — Documents & LOI** (templates, LOI builder, Certificate of Completion) | `src/student/DocumentsPage.tsx` (exports `CertificateSheet` + `CertificateModal`, reused by the coordinator COC screen) → `src/lib/pdf.ts` (hand-rolled PDF writer) → `src/lib/csv.ts` (`downloadTextFile`) → `src/data/mockData.ts` (`INITIAL_LETTER_FIELDS`, `OFFICIAL_TEMPLATES`) → `src/lib/documentDisplay.ts` (`salutationFor`) |
| **2 — Requirements** (pre/post checklist, upload, download, rejection remarks) | `src/student/RequirementsPage.tsx` (tabs, base64 upload, file download) → `src/lib/api.ts` (`requirements`, `uploadRequirement`, `requirementFile`) → `server/src/routes/requirements.js` (magic-number sniffing, `StoredFile` bytes, review verdicts) → `src/types.ts` (`DocumentRecord`) |

**Certificate states on tab 1:** the screen reads `certificateIssued` (boolean prop from `App.tsx` via `/api/certificates/me`). `locked` shows the "awaiting coordinator issuance" badge; `unlocked` shows Preview/Download — but the preview sheet **always renders `CURRENT_STUDENT` (Maria Clara Santos) and `May 24, 2025`**, not the signed-in user or the certificate's `issuedAt` (finding M6).

### 3.3 Coordinator portal — `src/admin/AdminPortal.tsx`

Tabs (order must match `ADMIN_NAV`): `0 Overview · 1 Companies & Slots · 2 Verification Queue · 3 Deployment Tracker · 4 Batch Generator · 5 Certificates · 6 Audit Logs`.
The portal fetches `/api/stats` on every tab change to paint the **Verification Queue badge** in the rail.

| Tab | Files (open in order) |
| --- | --- |
| **0 — Overview** (KPI cards, action center, placement-by-field bars, recent activity) | `src/admin/AdminDashboardPage.tsx` → `src/admin/ActivityTable.tsx` (shared table) → `src/lib/api.ts` (`stats`, `companies`, `queue`, `students`) → `server/src/routes/activity.js` (`statsRouter`) |
| **1 — Companies & Slots** (list/search, add/edit HTE dialog) | `src/admin/CompaniesAdminPage.tsx` → `src/lib/api.ts` (`companies`, `createCompany`, `updateCompany`) → `server/src/routes/companies.js` |
| **2 — Verification Queue** (review dialog with live document iframe, approve/reject with remarks) | `src/admin/VerificationQueuePage.tsx` → `server/src/routes/requirements.js` (`GET /queue`, `POST /:id/review`, `GET /:id/file`) → `src/hooks/useDialog.ts` (focus trap) |
| **3 — Deployment Tracker** (per-intern hours, requirement progress, status badge) | `src/admin/DeploymentPage.tsx` → `src/lib/api.ts` (`students`) → `src/lib/documentDisplay.ts` (`deploymentStatus`, `completionPercent`, `areAllRequirementsVerified`) → `server/src/routes/students.js` |
| **4 — Batch Generator** (Letter of Endorsement / Certificate of Completion PDF from verified records) | `src/admin/BatchGeneratorPage.tsx` → `src/lib/pdf.ts` → `src/lib/api.ts` (`eligibleStudents`) → `server/src/routes/students.js` |
| **5 — Certificates** (issue/preview COCs; toggle pending vs issued) | `src/admin/CertificateGeneratorPage.tsx` → `CertificateModal`/`CertificateSheet` from `src/student/DocumentsPage.tsx` → `src/lib/api.ts` (`eligibleStudents`, `issueCertificates`) → `server/src/routes/certificates.js` |
| **6 — Audit Logs** (search + CSV export of the activity trail) | `src/admin/AuditLogsPage.tsx` → `src/admin/ActivityTable.tsx` → `src/lib/csv.ts` (`toCsv`, RFC 4180 escaping) → `server/src/routes/activity.js` |

---

## 4. Shared modules

| File | What it is | Who uses it |
| --- | --- | --- |
| `src/lib/api.ts` | One `request()` wrapper: base URL, `credentials:'include'`, non-2xx → `ApiError` with server message; typed endpoints mirroring `server/` | Every screen |
| `src/lib/pdf.ts` | ~150-line PDF writer (A4, Helvetica, xref table). No dependency; browser-safe (no Buffer) | LOI download, template PDFs, batch generator |
| `src/lib/csv.ts` | RFC 4180 CSV escaping + Blob download helper (BOM only for text — never for PDF bytes) | Audit export, all PDF downloads |
| `src/lib/documentDisplay.ts` | Status→tone/label maps, `deploymentStatus()` (hours-derived), `completionPercent()`, `initialsOf()`, `salutationFor()` | Badges everywhere, tracker, generator |
| `src/data/mockData.ts` | Nav definitions + LOI/template/quick-remark constants (all *records* moved to the API) | `Shell` (nav), Documents/Verification pages |
| `src/hooks/useApi.ts` | Load-once + `reload()`/`setData()`; ignores stale responses via `requestId` ref | All data screens |
| `src/hooks/useDialog.ts` | Focus-in on mount, Tab cycle, Escape close, restore focus to opener; callback ref form | Every dialog |
| `src/types.ts` | `Role`, `DocumentRecord`, `ReviewQueueRow`, `CompanyTableRow`, `InternRow`, `NavItem` … | Everywhere |
| `src/index.css` / `src/fonts.css` | All styling. `index.css` = base + civic redesign + responsive + print; `fonts.css` = self-hosted Manrope/Newsreader `@font-face` | Global |

---

## 5. Frontend ↔ API ↔ database map

Front end talks to the API only via `src/lib/api.ts`. The API is Express under `server/src/`, Mongoose models in `server/src/models.js`, Zod schemas at the edge in `server/src/validation.js`.

| UI action | `src/lib/api.ts` | Route (`server/src/routes/`) | Model(s) |
| --- | --- | --- | --- |
| Restore session / sign in / out | `me`, `login`, `logout` | `auth.js` → `/api/auth/*` | `User` (+`Activity`) |
| Register (API only; no UI yet) | — | `auth.js` `POST /register` (always `student`; seeds checklist) | `User`, `Requirement` |
| Student checklist read | `requirements(phase)` | `requirements.js` `GET /` | `Requirement` |
| Upload scan | `uploadRequirement` | `requirements.js` `POST /:id/upload` | `Requirement`, `StoredFile`, `Activity` |
| Download own / any (coord.) scan | `requirementFile` | `requirements.js` `GET /:id/file` | `Requirement`, `StoredFile` |
| Coordinator queue | `queue` | `requirements.js` `GET /queue` | `Requirement` |
| Approve / reject | `review` | `requirements.js` `POST /:id/review` | `Requirement`, `Activity` |
| Browse HTEs / reserve slot | `companies`, `reserveSlot` | `companies.js` `GET /`, `POST /:id/reserve` | `Company`, `User`, `Activity` |
| Coordinator HTE CRUD | `createCompany`, `updateCompany` | `companies.js` `POST/PATCH /` | `Company` |
| Tracker / eligibility | `students`, `eligibleStudents` | `students.js` `GET /`, `GET /eligible` | `User`, `Requirement`, `Certificate` |
| COC issue / my COC | `issueCertificates`, `myCertificate`, `certificates` | `certificates.js` | `Certificate`, `Activity` |
| KPIs / audit trail | `stats`, `activity` | `activity.js` (`statsRouter`) | all collections |
| Health | `health` | `index.js` `GET /api/health` | connection state |

**Models** (`server/src/models.js`): `Company` (derived `available`/`status` pre-validate hook), `User` (bcrypt hash hidden by default, `unique` email + sparse `studentId`), `Requirement` (unique `(student, phase, name)`), `StoredFile` (bytes `select:false`, 10 MB cap enforced in route), `Certificate` (unique per student), `Activity` (append-only in practice).

**Session:** JWT in httpOnly cookie `kld_session` (8 h TTL, `SameSite=Lax` dev / `None; Secure` prod). `attachUser` populates `req.user` once at mount in `index.js`; routers also guard per-route with `requireAuth` / `requireCoordinator`. Frontend authorization boundaries: student endpoints are `requireAuth` + owner check (`GET /:id/file`); everything coordinator is `requireCoordinator`.

**Config/CI:** `vite.config.ts` computes base (`/KLD-OJT/` on GitHub Pages), injects CSP meta (incl. `connect-src` from `VITE_API_URL` when set in the shell env). `deploy.yml` builds on push to `main`/`chua`; the Pages deploy step is skipped unless the repository's Pages source is **GitHub Actions** (as diagnosed in Run #21). Note `ong` is deliberately **not** in the deploy branches.

---

## 6. Code review findings

Inline markers in code: `NOTE(review):` for the spots below. Nothing was fixed silently; every fix listed here changes behaviour and needs a decision.

### High — correctness / data integrity / security

1. **COC eligibility ignores post-OJT verification** — `students.js` `/eligible` and `certificates.js` `POST /` gate only on `company != null && completedHours >= requiredHours`. The UI in both `CertificateGeneratorPage.tsx` and `BatchGeneratorPage.tsx` states "400 hours **and all 3 post-OJT deliverables verified**". Either enforce `Requirement` rows (`phase:'post'`, all `Verified`) in the queries, or change the copy. (Also the batch-endorsement list uses this same endpoint — see #10.)
2. **`POST_OJT` checklist includes "Certificate of Completion"** — `server/src/checklist.js` inserts 4 post-OJT rows; the product rule everywhere else is 3 deliverables (DTR, Accomplishment/Narrative Report, Supervisor Evaluation), and the COC is what the coordinator *issues*. As shipped, a student is asked to upload the certificate the office issues, and any "all post-OJT verified" logic is unsatisfiable pre-issuance.
3. **`completedHours` can never change** — there is no endpoint or code path that updates `User.completedHours`/`completedOn` (verifying a DTR credits nothing). Only the seed's 400-hour accounts can ever qualify for COC/batch. Needs a hours input (coordinator-side or DTR-derived) and a decision on who may set it.
4. **`seed.js` corrupts file storage on re-run** — `StoredFile` is never cleared, and non-seed rows share a single `document.pdf` `StoredFile`; a student's re-upload deletes bytes every other seeded student downloads (the upload route deletes `requirement.fileId`). Seed should clear `StoredFile` and create one per row.
5. **`deploy.yml` never passes `VITE_API_URL`** — the MERN guide tells operators to set a repository variable, but the build step ignores it, so the "live demo with real backend" path ships a static site whose sign-in can never work (verified: Run #21, live site shows the no-backend notice). Fix: `env: { VITE_API_URL: ${{ vars.VITE_API_URL }} }` (+ expose the CSP origin identically in `vite.config.ts`).
6. **CSP meta ignores `.env`** — `vite.config.ts` reads `process.env.VITE_API_URL` without `loadEnv()`/`dotenv`, so a root `.env` configured per MERN_SETUP.md leaves `connect-src` without the API origin; the app then fails with a CSP violation in the console that looks like a network bug.
7. **`attachUser` is an async Express-4 middleware with no try/catch** — a `User.findById()` rejection (DB drops mid-request, malformed legacy `sub`) escapes Express 4's error handling and the request hangs; should `try/catch → next(error)`.
8. **COC issuance can 500 instead of skipping** — `Certificate.studentId` is `required`, registration never collects one, and issuance sends `studentId ?? ''` → Mongoose validation error. Additionally, when all selections are skipped the route answers **409**, and `src/lib/api.ts` throws on any non-2xx — the coordinator sees a bare "Request failed with status 409" and the per-student reasons are discarded.

### Medium — UX wrongness / dead controls / races

9. **`RequirementsPage.tsx`**: fabricated "Uploaded May {18+index}, 2025" dates (the API's real `submittedAt` is dropped in `App.tsx#toDocumentRecords`); a `PDF` chip + `file-link` shown for PNG/JPEG uploads (kind not carried); download failures set `uploadError`, which renders only inside the upload modal → clicking "Open uploaded file" outside the modal fails silently.
10. **`VerificationQueuePage.tsx`**: duplicate React keys (`key={row.studentId}` — a student may owe several documents; must be `row.id`); status filter offers Verified/Rejected which can never match (API returns pending rows only and every row is stamped `status: 'Pending'`); hard-coded "BS Psychology 4A" in row and drawer; no ordering guard on `loadDocumentForReview()` (a slow response can leak a blob URL or overwrite the next row's preview); `verdictError` not cleared on dialog close.
11. **Certificate & LOI identity is frozen to the seed persona** — `DocumentsPage.tsx` prints `MARIA CLARA SANTOS / BS Psychology 4A` in the LOI preview, its PDF and the signature blocks; the certificate sheet/modal render `CURRENT_STUDENT` (from mockData) and hard-code `dateIssued: 'May 24, 2025'` even though `/api/certificates/me` returns the real `studentName/company/field/completed/issuedAt`. Same hard-coded office signatory "MARK JOVEN S. DUMAS" appears in three modules (seed says the coordinator is *Dela Cruz* — see 19).
12. **`CertificateGeneratorPage.tsx`**: preview always opens with `issued={true}` → "Issued by OJT Coordinator" badge shown before issuance; the Mongo ObjectId is printed where the student number belongs (`studentId` is selected out at the API but mapped to a different field than the modal displays).
13. **`BatchGeneratorPage.tsx`**: the endorsement letter is generated from *post-completion* eligibility (hours-only), so it currently names students who have already finished, not those ready to deploy; the tab description claims a pre-deployment rule it does not implement; stale comment claimed "nothing is actually rendered to PDF" (now corrected inline).
14. **`DeploymentPage.tsx`**: search box has no `value`/`onChange`; both filter `<select>`s contain only their placeholder option — all inert. Unplaced students render blank company/field cells; no empty state; `completionPercent()` is not clamped at 100%.
15. **`AdminDashboardPage.tsx`**: fetches `api.activity(1, 5)` and never uses it, then `<ActivityTable compact>` fires a second `api.activity(1, 10)` — one redundant request per dashboard mount.
16. **`AuditLogsPage.tsx`**: search filters the table's current 50 rows, but CSV export walks up to 2 000 rows — the file can legitimately contain rows the search excluded (or vice-versa); export loop ignores the API's `total` and silently stops at 20 pages; failures collapse to a generic message.
17. **`Shell.tsx`**: placement pill hard-coded ("Metro Dasmariñas Medical Center · 400 Hrs") for every student; bell menu renders 3 static notifications with a static "2 new" badge; admin avatar falls back to a hard-coded coordinator identity if the `user` prop is ever omitted.
18. **`App.tsx` / `src/types.ts`**: the student gate `preDeploymentDocuments.length === 0 && !loadError` keeps a full-screen spinner forever if a student legitimately has zero pre rows (e.g. a future partial seed); `export type { ReviewDecision }` re-export is unused inside the module.
19. **Identity drift** — seed creates coordinator **Mark Joven S. Dela Cruz** (`seed.js`); generated PDFs/certificates sign **MARK JOVEN S. DUMAS**; `Shell.tsx` fallback profile says "Mark Joven S. Dumas". Pick one.
20. **`routes/auth.js` login timing oracle** — a missing user skips `bcrypt.compare` entirely, so response time reveals whether an email is registered (the comment claimed parity; corrected inline). Fix with a constant dummy-hash compare.
21. **Config consistency**: `companies.js` re-runs `attachUser` per route on top of the mount-level one (idempotent, redundant); `index.js`'s listen guard is `NODE_ENV !== 'test'` — importing `createApp()` from any non-test script binds port 4000; the in-memory Mongo fallback (dev-only) can silently mask a broken Atlas URI, and the `STRICT_DB=true` escape hatch is undocumented in `.env.example`; `netlify.toml`/`public/_headers` hard-code `connect-src 'self'`, which would block the API origin there too.
22. **`ActivityTable.tsx`**: the full table renders a constant "Recorded" in *State Details* and client-side filtering touches only the fetched page — presentational honesty, not a crash.

### Low — hygiene, docs, dead code

23. **Root `README.md` is stale after the MERN merge** — it still states there is no backend/database/login server, no test suite, and port `8443` (now `VITE_PORT || 5173`). `MERN_SETUP.md` says "23 tests" (actual: 30 `it()` blocks). `DOCUMENTATION.md` §"index.css (664 lines)" — actual 881; §"How to test" and §`Project structure` predate the `server/` tree.
24. **Dead front-end exports** — `mockData.ts` still exports `CURRENT_STUDENT`, `INITIAL_*`, `REVIEW_QUEUE`, `INTERNS`, `ACTIVITY_LOG`, `PLACEMENT_BY_FIELD`, `CERTIFICATE_ELIGIBLE_STUDENTS` (only nav items, LOI defaults, templates, quick remarks are imported anywhere); `src/hooks/…` fine; `feedback.tsx` imports `useDialog` unused; `pdf.ts` keeps an unused `type Line`.
25. **No frontend tests/lint/CI gate** beyond `tsc --noEmit` + build; 30 integration tests exist for the API only (`server`, in-memory Mongo). No CI workflow runs `npm test`.
26. **`.figma/make/site.json`** keeps `accessibility.ignoreReducedMotion` (unread); Git LFS patterns cover 100+ types though only ~20 binary assets exist (safe only while `public/` blobs stay committed with `-filter`).
27. **`index.css`** duplicates two `@media print` and two `max-width:700px` blocks (later wins) — cosmetic; plus Tailwind v4 utilities mixed with hand-written CSS (by design, noted for maintainers).
28. **Unused surface**: `api.certificates()`, `api.activity(page, limit)` paging helper, `api.createCompany` used, `students.js /student/:studentId` (API) has no UI; `AdminPage` export from `AdminPortal.tsx` is imported by the dashboard only.

---

## 7. Documentation that must be updated with the next code change

- Root `README.md` — rewrite "Current status"/"Running locally"/"test suite"/"Project structure" for the MERN reality (or delete those sections and point at `MERN_SETUP.md` + this file).
- `MERN_SETUP.md` — fix "23 tests" → 30; consider documenting `VITE_API_URL` repo variable + workflow wiring once #5 lands.
- `DOCUMENTATION.md` — file responsibilities now include `server/`; update line counts; add `APP_STRUCTURE.md` to the docs index.
- `FINAL_AUDIT.md` / `SECURITY.md` — re-check against findings #7, #8, #20 (auth middleware, JSON 409 semantics, login timing).

---

## 8. What this pass changed

- Pulled `origin/main` (`209f78a`, MERN + real documents + PDF export work, 17 commits) into `ong`.
- Added/corrected **comments only** across 27 source files plus this document: stale comments that contradicted the code (file storage, PDF pipeline, mock-data status, `attachUser` listen guard, checklist header) now describe reality; inline `NOTE(review):` markers record the findings at the exact lines.
- Added this file.
- **No runtime behaviour was modified.** `pnpm build` (tsc + vite) passes; `DEPLOY` to Pages on `ong` is intentionally impossible (workflow triggers on `main`/`chua` only).

## 9. Suggested fix order (needs your call — every step is behaviour-changing)

1. #2 + #1 — make post-OJT = 3 deliverables and enforce post-OJT verification for COC (or bless hours-only). Small, single-PR.
2. #3 — decide how `completedHours` changes (coordinator input? derived from DTR?) and wire it.
3. #4 — seed clears + per-row `StoredFile`; re-seed; verify downloads survive re-upload.
4. #5 + #6 — forward `VITE_API_URL` in `deploy.yml`; `loadEnv()` in `vite.config.ts`; rebuild; confirm live sign-in against a real API (requires a Render/Railway instance + secrets — see MERN_SETUP §5).
5. #7 + #20 + #8 — error-handling middleware wrap, timing-safe login, certificate skip/409 contract end-to-end.
6. M-series (#9–#22) — screen-by-screen UX/behaviour fixes; each is independently shippable.
7. Refresh stale docs (#23) and delete dead exports (#24) last.
