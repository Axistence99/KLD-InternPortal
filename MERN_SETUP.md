# Running the MERN stack

The app has two halves and **both must be running** for the workspace to load:

- `src/` — React front end (Vite)
- `server/` — Express API + MongoDB

If only the front end is running you will see the login screen, then
"Cannot reach the server. Is the API running?" when you sign in. That message is
the app telling you the truth, not a bug.

---

## 1. Create a free MongoDB database (Atlas)

You only do this once.

1. Go to **https://www.mongodb.com/cloud/atlas/register** and sign up (free, no card).
2. Create an **M0 Free** cluster. Any provider/region near you; the free tier is
   always `M0`.
3. **Database Access** → *Add New Database User*:
   - Authentication: **Password**
   - Username: `kld-app`
   - Password: click *Autogenerate* and **copy it somewhere safe**
   - Built-in Role: **Read and write to any database**
4. **Network Access** → *Add IP Address* → **Allow access from anywhere**
   (`0.0.0.0/0`). Needed because your API host's IP is not fixed. This is
   acceptable for a school project; for a real deployment you would pin it.
5. **Clusters → Connect → Drivers**. Copy the connection string. It looks like:

   ```
   mongodb+srv://kld-app:<password>@cluster0.ab1cd.mongodb.net/?retryWrites=true&w=majority
   ```

   Replace `<password>` with your real password, and add the database name
   `kld-practicum` **before** the `?`:

   ```
   mongodb+srv://kld-app:YourPassword@cluster0.ab1cd.mongodb.net/kld-practicum?retryWrites=true&w=majority
   ```

> If your password contains `@`, `:` or `/`, URL-encode it (`@` becomes `%40`).
> This is the single most common reason a connection string fails.

## 2. Configure the API

```bash
cd server
cp .env.example .env
```

Open `server/.env` and fill in two values:

```
MONGODB_URI=mongodb+srv://kld-app:YourPassword@cluster0.ab1cd.mongodb.net/kld-practicum?retryWrites=true&w=majority
JWT_SECRET=<paste the output of the command below>
CORS_ORIGIN=http://localhost:5173
```

Generate the secret (run this, copy the output):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`server/.env` is git-ignored. **Never commit it and never paste it into a chat,
an issue or a screenshot.**

## 3. Install, seed, run

```bash
cd server
npm install
npm run seed     # creates demo accounts and sample data
npm run dev      # API on http://localhost:4000
```

Check it worked: open **http://localhost:4000/api/health** — you should see
`{"ok":true,"database":"connected"}`.

Leave that terminal running. In a **second** terminal:

```bash
# from the repository root
npm install
VITE_API_URL=http://localhost:4000 npm run dev
```

Open **http://localhost:5173** and sign in with:

| Role | Email | Password |
| --- | --- | --- |
| Student | `maria.santos@kld.edu.ph` | `Student#2025` |
| Coordinator | `coordinator@kld.edu.ph` | `Coordinator#2025` |

Change both passwords before showing this to anyone. They are set in `server/.env`.

## 4. Verify the backend without a browser

```bash
cd server
npm test
```

23 tests run against an in-memory MongoDB, so this needs no database and no
`.env`. It covers login, session restore, the authorization gate, slot
reservation under concurrency, upload, approve/reject, and certificate rules.

---

## 5. Deploying (optional, for a live demo)

GitHub Pages **cannot** host the API, because Pages only serves static files. You
need a host that runs Node:

| Piece | Host | Free? |
| --- | --- | --- |
| MongoDB | Atlas M0 | Yes |
| API | **Render** or **Railway** | Yes, with sleep-on-idle |
| Front end | GitHub Pages | Yes |

Steps:

1. Push this repository to GitHub.
2. On **https://render.com**, *New → Web Service*, pick the repo:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment variables:** `MONGODB_URI`, `JWT_SECRET`, and
     `CORS_ORIGIN=https://world-dash-two.github.io`
3. Copy your Render URL, e.g. `https://kld-api.onrender.com`.
4. On GitHub: **Settings → Secrets and variables → Actions → Variables → New
   repository variable**, name it `VITE_API_URL`, value = your Render URL.
5. Set up a Pages build that passes `VITE_API_URL` at build time. The CSP in
   `vite.config.ts` reads it automatically, so you do not edit the policy by hand.

On the free Render tier the API sleeps after ~15 minutes idle; the first request
after that takes ~30 seconds. The app shows a loading state meanwhile.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| "Cannot reach the server" | API is not running, or `VITE_API_URL` is wrong |
| Browser console: *Refused to connect … violates Content Security Policy* | The build was made without `VITE_API_URL`, so the API origin is missing from `connect-src`. Rebuild with the variable set. |
| Sign-in says "Incorrect email or password" | You have not run `npm run seed`, or you are using a different email |
| API exits with `MONGODB_URI is not set` | `server/.env` is missing, or you ran the server from the wrong folder |
| API exits with `JWT_SECRET must be set in production` | Set `JWT_SECRET` in the host's environment variables |
| Atlas times out | Network Access list does not include your IP / `0.0.0.0/0` |
