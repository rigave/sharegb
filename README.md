# ShareGB

Share any file (up to **3 GB**) or any link with one short ShareGB link. Files are stored on **Cloudflare R2** and everything is removed automatically **7 days** after it was shared.

## Features

- **Any file type** (design files, video, archives, documents, etc.) up to **3 GB**
- **Share links** as well as files, with optional custom titles
- **Direct browser -> Cloudflare R2 multipart uploads** (64 MB parts, 3 parallel parts). Large files never pass through the Node server, and upload progress is shown in the UI.
- **Presigned R2 downloads** with the original file name and MIME type
- **Automatic 7-day expiry**: an hourly cleanup job deletes expired R2 objects and PostgreSQL rows for files, and removes expired links from PostgreSQL. Abandoned multipart uploads are aborted after 12 hours.
- 4-digit delete code to remove a file or link before it expires
- UI themed with the ShareGB brand palette (`#FFE04B`, `#F7F4FC`, `#33312F`, `#9B7DF0`, `#665CEB`)

## Architecture

| Layer | Technology | Hosting |
| --- | --- | --- |
| Frontend | React 19, Vite, Tailwind CSS | Vercel |
| Backend API | Node.js 24, Express 5, Prisma ORM | Render (Web Service) |
| Database | PostgreSQL | Neon, Supabase, Render Postgres, or local PostgreSQL |
| File storage | Cloudflare R2 (S3-compatible) | Cloudflare |

The browser asks the API to start a multipart upload, receives presigned R2 part URLs, uploads the file parts **directly to R2**, and then asks the API to complete the upload. Downloads go through a short-lived 302 redirect to a presigned R2 URL.

Prisma manages the PostgreSQL schema and migrations:

- `backend/prisma/schema.prisma` defines the `files` and `links` tables.
- `backend/prisma/migrations/` contains the committed SQL migration.
- `backend/prisma7.config.ts` loads the datasource URL for Prisma CLI commands.
- `backend/config/prisma.js` creates the Prisma Client using the `@prisma/adapter-pg` driver adapter and `DATABASE_URL`.

## Project structure

```text
ShareGB/
|-- backend/
|   |-- config/           Prisma client, PostgreSQL connection, R2 client, constants
|   |-- controllers/      Route handlers using Prisma Client
|   |-- prisma/
|   |   |-- schema.prisma
|   |   `-- migrations/   Committed PostgreSQL migration
|   |-- prisma7.config.ts Prisma CLI config (migrations)
|   |-- services/         Hourly cleanup job
|   `-- utils/            API serializers (`_id`, numeric `fileSize`)
|-- frontend/             React + Vite app
|-- render.yaml           Render Blueprint for the backend
|-- .gitignore
`-- README.md
```

## Prerequisites

- Node.js `24.x` and npm
- A GitHub account (the repo is deployed from GitHub)
- A PostgreSQL database (local for development, hosted for production)
- A Cloudflare account with R2 enabled
- Free accounts on Render and Vercel

## 1. Cloudflare R2 setup

1. In the Cloudflare dashboard go to **R2** and create a bucket (for example `sharegb`).
2. Go to **R2 -> Manage R2 API Tokens** and create an API token with **Object Read & Write** access, scoped to that bucket.
3. Copy the **Access Key ID**, **Secret Access Key**, and your **Account ID**. Use the bucket's exact name for `R2_BUCKET_NAME`.
4. CORS cannot be finalized until you know your Vercel URL. For local development, add `http://localhost:5173`; the production step in [section 6](#6-finish-production-wiring) adds the Vercel domain.

## 2. Run locally

### PostgreSQL

Create a local database (adjust the port and credentials to your PostgreSQL installation; the PostgreSQL 18 service on this PC listens on port `5433`):

```bash
createdb -U postgres -p 5432 sharegb
# or: psql -U postgres -p 5432 -c "CREATE DATABASE sharegb;"
```

For local development, copy `backend/.env.example` to `backend/.env` and fill in:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/sharegb?schema=public
# DIRECT_URL=        # optional: direct URL used only for migrations when DATABASE_URL is pooled
NODE_ENV=development
PORT=5000
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET_NAME=sharegb
```

`backend/.env` is gitignored. Never commit real credentials.

### Backend

```bash
cd backend
npm install
npm run dev
```

- `npm install` runs `prisma generate` automatically.
- `npm run dev` runs `prisma migrate deploy` and then starts the API with nodemon, so the `files` and `links` tables are created automatically.
- `npm start` runs migrations and starts the production server with `node server.js`.

Useful Prisma commands (run inside `backend/`):

| Command | Purpose |
| --- | --- |
| `npm run db:migrate -- --name <name>` | Create/apply a migration in development |
| `npm run db:deploy` | Apply committed migrations (used by `npm start`) |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:studio` | Open Prisma Studio to inspect `files` and `links` |

### Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Optional frontend environment file (`frontend/.env`, copy from `frontend/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
VITE_APP_URL=http://localhost:5173
```

Local URLs: frontend `http://localhost:5173`, backend health `http://localhost:5000/api/health`.

## 3. Prepare a production PostgreSQL database

Use a database that does not expire. Good options:

- **Neon** (free tier, recommended for a free deployment): create a project, open **Connect**, and copy the connection string. Use the direct connection string (host without `-pooler`) as `DATABASE_URL`, or set `DIRECT_URL` to the direct string and `DATABASE_URL` to the pooled string.
- **Supabase**: copy the Postgres connection string (session/direct connection).
- **Render Postgres**: paid instances are persistent. Free Render Postgres databases expire after 30 days, so avoid the free database for anything you want to keep.

The connection string should look like:

```text
postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require
```

- Percent-encode special characters in the password.
- Keep `sslmode=require` when your provider uses SSL.
- The app runs `prisma migrate deploy` on startup, so tables are created automatically on first deploy.

## 4. Deploy backend to Render

### Option A: Blueprint (recommended)

1. In Render, choose **New + -> Blueprint** and connect the GitHub repo.
2. Render reads `render.yaml` and creates a free Node web service named `sharegb-backend` with:
   - Root Directory: `backend`
   - Build Command: `npm ci` (runs `prisma generate` via `postinstall`)
   - Start Command: `npm start` (`prisma migrate deploy && node server.js`)
   - Health Check Path: `/api/health`
   - Node `24.x` (from `backend/package.json`)
3. When prompted, fill in the secret environment variables:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Your PostgreSQL connection string including the database name |
   | `R2_ACCOUNT_ID` | Cloudflare account ID |
   | `R2_ACCESS_KEY_ID` | R2 API token access key ID |
   | `R2_SECRET_ACCESS_KEY` | R2 API token secret access key |
   | `R2_BUCKET_NAME` | Exact R2 bucket name |

   `NODE_ENV=production` is already set by `render.yaml`. Do **not** add `PORT`; Render injects it and the backend already listens on `process.env.PORT`.

   If your provider gave you a pooled `DATABASE_URL`, add a `DIRECT_URL` environment variable in the Render dashboard pointing at the direct/non-pooled connection string so migrations run reliably.

4. Apply the Blueprint and wait for the deploy to finish. If the service name is already used in your Render account, change `name` in `render.yaml` and push again.
5. Copy the service URL (for example `https://sharegb-backend.onrender.com`) and open:

   ```text
   https://sharegb-backend.onrender.com/api/health
   ```

   A healthy backend returns `{"status":"success"}`.

### Option B: Manual Web Service

Create **New + -> Web Service**, connect the repo, and set:

- **Runtime**: Node
- **Root Directory**: `backend`
- **Build Command**: `npm ci`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`
- **Instance Type**: Free (or higher)
- **Environment variables**: `NODE_ENV=production` plus the five variables in the table above

## 5. Deploy frontend to Vercel

1. In Vercel, choose **Add New -> Project** and import the same GitHub repo.
2. Set **Root Directory** to `frontend` (click Edit next to Root Directory).
3. Framework Preset should be **Vite**. `frontend/vercel.json` sets `npm run build`, output `dist`, and the SPA rewrite so routes like `/share/<id>` work on refresh.
4. Add environment variables before the first deploy (at least for **Production**; add them to **Preview** too if you use preview deployments):

   | Variable | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://sharegb-backend.onrender.com/api` (replace with your Render URL) |
   | `VITE_APP_URL` | Optional: your Vercel production URL, e.g. `https://sharegb.vercel.app` |

   - `VITE_API_URL` must end in `/api` and must be `https://` for production.
   - `VITE_APP_URL` is used inside generated share links. If you leave it unset, the app uses `window.location.origin`, which works on production, previews, and custom domains. If you set it, use the exact public frontend URL without a trailing slash.
   - Vite environment variables are baked in at build time. If you change either value, **redeploy** the project.

5. Click **Deploy**, then copy the production domain shown in the project (for example `https://sharegb.vercel.app`).

## 6. Finish production wiring

### R2 CORS (required for browser uploads)

The browser sends file parts directly to R2, so the bucket must allow your frontend origin to `PUT` with `content-type`. In **Cloudflare -> R2 -> your bucket -> Settings -> CORS Policy**, use:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:5173",
      "https://YOUR-PROJECT.vercel.app"
    ],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

- Replace `https://YOUR-PROJECT.vercel.app` with the **exact** production origin shown by Vercel. Origins have no trailing slash and no path.
- Add your custom frontend domain too if you attach one.
- Every Vercel preview deployment gets a different URL. Add each preview origin you need, or add `"*"` to `AllowedOrigins` while testing only.

Without this, the page loads but uploads fail with a CORS/network error around the first part.

### R2 lifecycle rule (recommended safety net)

The backend cleans expired files at startup and hourly, but free Render services sleep after inactivity. Add an R2 lifecycle rule on the bucket to:

- delete objects after **7 days**
- abort incomplete multipart uploads after **1 day**

This guarantees storage is cleaned up even while the backend instance is asleep.

## 7. Verify the deployment

1. Open the Vercel URL; the ShareGB page loads with no console errors.
2. Upload a small file (a few MB). You should see upload progress, a new share link, and a 4-digit delete code.
3. Copy the share link, open it in an incognito window, and download the file. The downloaded file name, size, and type should match.
4. Paste a URL in **Share link**, create it, and confirm its share page opens the destination.
5. Refresh a `/share/<id>` page directly; Vercel should serve the app instead of a 404.
6. Test deletion with a wrong code (rejected inline) and the correct code (removed from the dashboard).
7. Check Render logs for `Connected successfully: PostgreSQL via Prisma` and `Cloudflare R2 storage is configured`.
8. In your PostgreSQL dashboard (or `npx prisma studio` locally against the production URL), confirm the `files` and `links` tables exist and rows appear/disappear as you share and delete.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Render logs `DB connection failed` / `P1000` / `P1001` | Wrong `DATABASE_URL`, wrong password encoding, missing SSL, or suspended database | Copy the connection string again, percent-encode the password, include `sslmode=require` if required, and confirm the database is running |
| Render logs `Environment variable not found: DATABASE_URL` or `DATABASE_URL is not set` | `DATABASE_URL` missing in Render | Add it in Render's Environment tab and redeploy |
| Render logs `P2021` / relation `files` or `links` does not exist | Migrations were not applied | Keep Start Command as `npm start` (it runs `prisma migrate deploy`), or run `npm run db:deploy` with the production `DATABASE_URL` |
| Migrations fail with pooled connection errors | Provider pooler does not support migration DDL | Set `DIRECT_URL` to the direct/non-pooled connection string in Render and redeploy |
| Upload fails with a network/CORS error | R2 bucket CORS missing the frontend origin | Add the exact Vercel origin to `AllowedOrigins` (no trailing slash) with `PUT` and `content-type` allowed |
| UI calls `localhost:5000` in production or browser shows a mixed-content/network error | `VITE_API_URL` missing or set to localhost at build time | Set `VITE_API_URL=https://<render-service>.onrender.com/api` in Vercel and redeploy |
| Upload API returns `Cloudflare R2 ... failed` / `R2 storage is not configured` | Wrong R2 env vars or token permissions | Check `R2_ACCOUNT_ID`, key pair, bucket name, and that the token has Object Read & Write for the bucket; redeploy |
| Share links point to the wrong domain | `VITE_APP_URL` is stale | Update it to the final Vercel/custom domain and redeploy, or unset it |
| Refreshing `/share/<id>` gives 404 | SPA rewrite missing | Keep `frontend/vercel.json` and Root Directory `frontend`; redeploy without overriding rewrites |
| First request after inactivity is slow | Render free instance spun down | Wait for the instance to wake (can take up to a minute); use a paid instance or a keep-alive ping if needed |
| Shared file disappeared before 7 days | Upload began hours before completion and R2 lifecycle deleted it 7 days after object creation | Use 8 days for the optional lifecycle rule if you regularly upload very slowly; the app's own expiry is 7 days after completion |

## Environment variables reference

Backend (Render / local `.env`):

| Variable | Required | Example / notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `DIRECT_URL` | No | Direct/non-pooled PostgreSQL URL used only by Prisma migrations when `DATABASE_URL` is pooled |
| `NODE_ENV` | Yes (production) | `production` on Render |
| `R2_ACCOUNT_ID` | Yes | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | Yes | R2 API token access key ID |
| `R2_SECRET_ACCESS_KEY` | Yes | R2 API token secret access key |
| `R2_BUCKET_NAME` | Yes | `sharegb` |
| `R2_ENDPOINT` | No | Only for local S3-compatible testing; leave unset for Cloudflare R2 |
| `PORT` | No | Render sets it automatically |

Frontend (Vercel, build-time):

| Variable | Required | Example / notes |
| --- | --- | --- |
| `VITE_API_URL` | Yes | `https://<render-service>.onrender.com/api` |
| `VITE_APP_URL` | No | `https://<vercel-project>.vercel.app`; if unset, uses current browser origin |

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Render health check |
| `POST` | `/api/files/upload/initiate` | Validate size/type, start an R2 multipart upload, return presigned part URLs |
| `POST` | `/api/files/upload/complete` | Verify uploaded parts and mark the file live for 7 days |
| `POST` | `/api/files/upload/abort` | Abort an in-progress upload |
| `GET` | `/api/files` | List active files |
| `GET` | `/api/files/download/:id` | Redirect to a short-lived presigned R2 download URL |
| `DELETE` | `/api/files/:id` | Delete a file from R2 and PostgreSQL using its 4-digit code |
| `POST` | `/api/links` | Share a URL for 7 days |
| `GET` | `/api/links` | List active shared links |
| `GET` | `/api/links/:id` | Get a shared link |
| `DELETE` | `/api/links/:id` | Delete a shared link using its 4-digit code |
| `GET` | `/api/share/:id` | Resolve a public `/share/:id` page to a file or link |

API responses keep the existing frontend contract: each file/link is returned with `_id` and a numeric `fileSize`, so no frontend changes were needed for the database switch.

## GitHub setup

```bash
git init
git add .
git commit -m "Initial ShareGB app with Render and Vercel deployment config"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

`.gitignore` keeps `node_modules`, build output, logs, and all `.env` files out of Git; `.env.example` files are tracked as templates.
