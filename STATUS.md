# Where the project stands

Written 6 December 2026. Everything below was verified by running it, not by
reading the code.

## Branches

`main` and `chua` are identical at `217c474` and both pushed to
`github.com/World-Dash-Two/KLD-OJT`. Nothing is uncommitted.

```
main = chua = 217c474  rename Practicum Desk to KLD Intern Portal
```

## The three ways to run it

| Goal | Command | Persists? |
| --- | --- | --- |
| Just look at it, no accounts needed | `cd server && npm run demo` then `npm run dev` in a second window | no — in-memory |
| Real database (your Atlas cluster) | `cd server && npm start` then `npm run dev` | **yes** |
| Public link | https://world-dash-two.github.io/KLD-OJT/ | design only, cannot sign in |

The front end needs `VITE_API_URL` set, or the page's own security policy blocks
the request:

```powershell
cd $HOME\KLD-OJT; $env:VITE_API_URL="http://localhost:4000"; npm run dev
```

## Sign-in accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | maria.santos@kld.edu.ph | Student#2025 |
| Coordinator | coordinator@kld.edu.ph | Coordinator#2025 |

Four more students share `Student#2025`: juan.reyes@, andrea.cruz@, kyle.mercado@,
bea.dizon@ (all `@kld.edu.ph`).

## Your Windows setup, already done

- `.env` in `server/` holds a plain `mongodb://` URI listing all three Atlas
  shards, written by `npm run fix-uri`. Your network blocks the SRV DNS lookup
  that a `mongodb+srv://` string needs, which is why it looks unusual.
- Atlas holds the seeded data: 6 users, 5 companies, 55 requirement rows.
- `npm run check-db` prints the database name and collection counts without ever
  printing the password.

## What works

- Real email/password auth, bcrypt cost 12, httpOnly session cookie, role checks.
- Requirement uploads store the **actual bytes** (PDF, PNG, JPEG, 10 MB cap,
  checked by file signature, not just the extension) and download them back.
- The coordinator sees the real scan inside the review dialog.
- Approving or rejecting writes to the database and to the audit log.
- Batch generator produces real endorsement and certificate PDFs.
- Audit report exports as CSV, honouring the search box.
- Student documents page compiles the letter of intent and the official templates
  into PDFs.
- Company slot reservation is atomic (5 concurrent requests, 1 gets the slot).
- 30 API tests pass: `cd server && npm test`.

## What is honestly still missing

1. **The public link cannot sign anyone in.** GitHub Pages serves static files;
   the Express API is not on the internet. Signing in there returns `405` — which
   is GitHub refusing the POST, not a wrong password. Fixing this means deploying
   `server/` to a host such as Render and pointing the site at it.
2. **No email.** "Reject & notify" notifies nobody outside the app. Password reset
   is therefore also unimplemented.
3. **Files live in MongoDB**, which is fine for a class demo and wrong for real
   volume — object storage is the right shape.
4. **Seed dates are May 2025**, so a demo taken today shows old dates.
5. **No retention policy or immutability** on the audit trail.
6. **The front end has no automated tests.** The API does.

## Things that will bite you again

- **`npm run seed` only works from `server/`**, not the repo root.
- **Ports:** the API is 4000, the front end 5173. `vite.config.ts` reads
  `VITE_PORT`, not `PORT`, precisely so the two cannot collide. If the site opens
  on 8443, something is still holding the old process.
- **Editing `.env`:** Notepad may save `.env.txt`. Check with `dir .env*`.
- **`check-db` printing `Database: ?`** was a bug, now fixed; the name comes out of
  multi-host URIs properly.
- **`chua`'s CI run shows red.** The build and upload succeed; only the deploy job
  is refused, because GitHub Pages allows deployments from the default branch
  (`main`) only. It is cosmetic — `main` deploys the same commit.
- **Clearing the workspace:** stale `/tmp/mongo-mem-*` directories make the test
  suite fail with a mongod invariant error. `rm -rf /tmp/mongo-mem-*` fixes it.
