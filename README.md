# ShareGB

Upload a large file (up to **3 GB**) — or several files, or an entire folder — and share it with **email** or a **share link**. Files are stored on **Cloudflare R2** and are deleted automatically after **3, 5, or 7 days** (your choice per upload, default 7). The dashboard is **private to each browser** without requiring an account.

## Features

- **Any file type** (design files, video, archives, documents, etc.) up to **3 GB** per file
- **Single, multiple, or folder uploads**: choose one file, several files at once, or a whole folder (drag & drop supports folders too). Folder uploads keep their relative path for display (for example `ProjectFolder/sub/report.pdf`); storage keys stay random. Up to 100 files per batch.
- **Flexible auto-delete: 3, 5, or 7 days**: pick the retention period before uploading (default 7 days). The expiry timer starts when each upload completes.
- **Upload queue with Cancel and Retry**: files upload one at a time with progress for each file and for the batch. Cancel any queued or in-flight file, **Cancel all**, or **Retry** failed/cancelled files individually or with **Retry failed**. Cancelling an in-flight upload aborts the browser request and calls the backend abort endpoint, which aborts the R2 multipart upload and removes the pending database row. Transient part failures are retried automatically, with a manual Retry available afterwards.
- **Share by link**: uploading several files creates **one batch link** by default that opens a page listing every file in that batch, each with its own download button. The result panel also lets you switch to an individual file and copy its own direct link instead. Each browser's dashboard also has a "copy link for all files in this batch" button.
- **Share by email**: send the download link to up to 5 recipients from the app (via Resend), or open your own email app with a ready-made message. When several files are uploaded together, the email contains the single batch link plus the list of files.
- **Direct browser -> Cloudflare R2 multipart uploads** (64 MB parts, parallel part uploads with automatic retries and AbortController cancellation). Large files never pass through the Node server, and upload progress is shown in the UI.
- **Private per-browser dashboard**: a random owner token is stored in `localStorage` and sent as `X-Owner-Token`; the API stores only its SHA-256 hash on each file and lists only that browser's uploads. No account or Google login is required. Clearing site data or switching browsers hides that dashboard list (share links keep working).
- **Presigned R2 downloads** with the original file name and MIME type
- **Automatic expiry cleanup**: an hourly cleanup job deletes expired R2 objects and PostgreSQL rows. Abandoned/pending multipart uploads are aborted after 12 hours.
- **4-digit delete code** to remove a file before it expires (the browser owner token is also required for owned files)
- **Mobile-friendly UI**: responsive header with a mobile navigation menu, stacked file cards on small screens, touch-sized controls, scrollable modals, and scrollable/flexible upload queue rows.
- UI themed with the ShareGB brand palette (`#FFE04B`, `#F7F4FC`, `#33312F`, `#9B7DF0`, `#665CEB`), plus the MG World parent-brand logo and favicon

## Architecture

| Layer | Technology | Hosting |
| --- | --- | --- |
| Frontend | React 19, Vite, Tailwind CSS | Vercel |
| Backend API | Node.js 24, Express 5, Prisma ORM | Render (Web Service) |
| Database | PostgreSQL | Neon, Supabase, Render Postgres, or local PostgreSQL |
| File storage | Cloudflare R2 (S3-compatible) | Cloudflare |
| Email delivery (optional) | Resend HTTP API | Resend |

The browser asks the API to start a multipart upload, receives presigned R2 part URLs, uploads the file parts **directly to R2** in parallel, and then asks the API to complete the upload. Downloads go through a short-lived 302 redirect to a presigned R2 URL. Emails are sent by the backend through Resend (or composed in the user's email app via `mailto:` when email delivery is not configured).

Dashboard ownership is anonymous: `frontend/src/utils/ownerToken.js` generates a 256-bit token per browser, `frontend/src/services/fileServices.js` sends it on every API request, and `backend/utils/owner.js` hashes it for database storage. Files uploaded before this migration have no owner hash, so they stay reachable by their share links but do not appear in any dashboard.

Prisma manages the PostgreSQL schema and migrations:

- `backend/prisma/schema.prisma` defines the `files` table, including `retentionDays` (`retention_days`, default 7), `relativePath` (`relative_path`, optional folder display path) and `batchId` (`batch_id`, optional group id shared by files uploaded together).
- `backend/prisma/migrations/` contains the committed SQL migrations (including `20261224000000_add_retention_and_relative_path` and `20261224000001_add_batch_id`).
- `backend/prisma7.config.ts` loads the datasource URL for Prisma CLI commands.
- `backend/config/prisma.js` creates the Prisma Client using the `@prisma/adapter-pg` driver adapter and `DATABASE_URL`.

## Project structure

```text
ShareGB/
|-- backend/
|   |-- config/           Prisma client, R2 client, constants
|   |-- controllers/      Route handlers using Prisma Client
|   |-- prisma/
|   |   |-- schema.prisma
|   |   `-- migrations/   Committed PostgreSQL migrations
|   |-- prisma7.config.ts Prisma CLI config (migrations)
|   |-- routes/           Express route definitions
|   |-- scripts/          R2 CORS helper (`npm run r2:cors`)
|   |-- services/         Hourly cleanup job, email service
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
- Optional: a [Resend](https://resend.com) account for direct email sending

## 1. Cloudflare R2 setup

1. In the Cloudflare dashboard go to **R2** and create a bucket (for example `sharegb`).
2. Go to **R2 -> Manage R2 API Tokens** and create an API token scoped to that bucket:
   - **Object Read & Write** is enough for uploads, downloads, and deletion.
   - Use **Admin Read & Write** if you want to apply the bucket CORS policy with `npm run r2:cors` from your machine (see [R2 CORS](#r2-cors-required-for-browser-uploads)).
3. Copy the **Access Key ID**, **Secret Access Key**, and your **Account ID**. Use the bucket's exact name for `R2_BUCKET_NAME`.
4. Set the bucket CORS policy once you know your Vercel URL (see [section 6](#6-finish-production-wiring)). For local development, allow `http://localhost:5173`.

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
FRONTEND_URL=http://localhost:5173
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET_NAME=sharegb
# Optional: direct email delivery
# RESEND_API_KEY=re_your_resend_api_key
# EMAIL_FROM=ShareGB <onboarding@resend.dev>
```

`backend/.env` is gitignored. Never commit real credentials.

### Email delivery (optional)

Without `RESEND_API_KEY`, the "Send email" button returns a clear "not configured" message and users can still use **Open email app** to send the link from their own mail client.

To enable direct sending from the app:

1. Create a Resend API key and set `RESEND_API_KEY` in `backend/.env` (and in Render for production).
2. Set `EMAIL_FROM` to a verified sender, for example `ShareGB <files@yourdomain.com>`. With the default test sender `ShareGB <onboarding@resend.dev>`, Resend only delivers to the email address that owns the Resend account until you verify a domain.
3. Set `FRONTEND_URL` to the public frontend origin (no trailing slash) so the link inside the email points at your site. If unset, the backend falls back to the browser's `Origin` header.

Email sending is rate-limited to 10 requests per 15 minutes per IP.

### Backend

```bash
cd backend
npm install
npm run dev
```

- `npm install` runs `prisma generate` automatically.
- `npm run dev` runs `prisma migrate deploy` and then starts the API with nodemon, so the `files` table is created automatically.
- `npm start` runs migrations and starts the production server with `node server.js`.

Useful Prisma commands (run inside `backend/`):

| Command | Purpose |
| --- | --- |
| `npm run db:migrate -- --name <name>` | Create/apply a migration in development |
| `npm run db:deploy` | Apply committed migrations (used by `npm start`) |
| `npm run db:generate` | Regenerate Prisma Client |
| `npm run db:studio` | Open Prisma Studio to inspect the `files` table |
| `npm run r2:cors -- --show` | Print the bucket's current CORS policy |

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
3. When prompted, fill in the environment variables:

   | Variable | Required | Value |
   | --- | --- | --- |
   | `DATABASE_URL` | Yes | Your PostgreSQL connection string including the database name |
   | `R2_ACCOUNT_ID` | Yes | Cloudflare account ID |
   | `R2_ACCESS_KEY_ID` | Yes | R2 API token access key ID |
   | `R2_SECRET_ACCESS_KEY` | Yes | R2 API token secret access key |
   | `R2_BUCKET_NAME` | Yes | Exact R2 bucket name |
   | `FRONTEND_URL` | Recommended | Your public Vercel URL, e.g. `https://sharegb.vercel.app` (no trailing slash) |
   | `RESEND_API_KEY` | No | Enables "Send email"; omit to use only "Open email app" |
   | `EMAIL_FROM` | No | Verified sender, e.g. `ShareGB <files@yourdomain.com>` |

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
- **Environment variables**: `NODE_ENV=production` plus the variables in the table above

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

The browser sends file parts directly to R2 with presigned URLs. Before each part upload the browser sends a CORS preflight (`OPTIONS`) asking R2 whether `PUT` with a `Content-Type` header is allowed from your frontend origin. If the bucket CORS policy does not allow the exact origin, the browser blocks the request and shows a network/CORS error at 0% — the API call succeeds, but the file bytes never reach R2. R2 also needs `ETag` exposed so the multipart upload can be finalised.

You can apply the policy in either of two ways.

**Option A — CLI (repeatable):**

```bash
cd backend
npm run r2:cors -- https://YOUR-PROJECT.vercel.app http://localhost:5173
```

- Reads R2 credentials from `backend/.env` (same variables as the API).
- Needs an R2 API token with **Admin Read & Write**; with an Object Read & Write token the call fails with `AccessDenied`. In that case use Option B.
- You can also set `CORS_ORIGINS` (comma-separated) or `FRONTEND_URL` in `backend/.env` and run `npm run r2:cors` with no arguments.
- `npm run r2:cors -- --show` prints the current bucket policy.
- `npm run r2:cors -- --allow-all` allows any origin (temporary testing only).

**Option B — Cloudflare dashboard:**

In **Cloudflare -> R2 -> your bucket -> Settings -> CORS Policy**, paste:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:5173",
      "https://YOUR-PROJECT.vercel.app"
    ],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

- Replace `https://YOUR-PROJECT.vercel.app` with the **exact** production origin shown by Vercel. Origins have no trailing slash and no path.
- Add your custom frontend domain too if you attach one.
- Every Vercel preview deployment gets a different URL. Add each preview origin you need, or use a wildcard such as `https://*-your-team.vercel.app` if it matches your preview URLs.
- Changes can take up to ~30 seconds to propagate. Re-run the upload after that; if the file input still fails in the same tab, refresh the page first.

Without this, the page loads and the upload starts, but parts fail with a CORS/network error around the first part (`0 B / <file size>`).

### R2 lifecycle rule (recommended safety net)

The backend deletes expired files at startup and hourly, but free Render services sleep after inactivity. Add an R2 lifecycle rule on the bucket to:

- delete objects after **7 days** (the longest retention option, or 8 days if you regularly upload very slowly, since the app's expiry starts when the upload completes). Files set to 3 or 5 days are removed earlier by the backend cleanup job; the R2 rule is only a safety net.
- abort incomplete multipart uploads after **1 day**

This guarantees storage is cleaned up even while the backend instance is asleep.

## 7. Verify the deployment

1. Open the Vercel URL; the ShareGB page loads with no console errors.
2. Upload a small file (a few MB). You should see upload progress, then a "Your file is ready to share" panel with the share link, an email form, and a 4-digit delete code.
   - Also try **Files** -> multiple file selection, and **Folder** -> a small folder. Choose **3**, **5**, or **7 days** and confirm new files show the matching expiry. With multiple files, the result panel should default to **All files** with one `/share/b_<uuid>` batch link, a batch email form, and a list of each file's delete code.
   - Open that batch link in incognito: it should list every uploaded file with its own **Download** button. Click **Files** chips in the result panel to switch to a single file's direct `/share/<fileId>` link; delete one file early and confirm the batch page drops it while keeping the rest.
   - Use the upload queue to **Cancel** a file while it is uploading, then **Retry** it (or **Cancel upload** and **Retry failed**). Confirm cancelled/failed files disappear from the dashboard and retried files complete.
   - Resize the browser to mobile width (320–430 px): the menu button, upload card, queue rows, file cards, and modals should fit without horizontal scrolling.
3. Send the file by email (if `RESEND_API_KEY` is configured) or click **Open email app** and confirm the message contains the `/share/<id>` link.
4. Copy the share link, open it in an incognito window, and download the file. The downloaded file name, size, and type should match.
5. Refresh a `/share/<id>` page directly; Vercel should serve the app instead of a 404.
6. From **My files**, use the mail icon to reopen the share/email dialog, the link icon to copy the link, and the trash icon to test deletion with a wrong code (rejected inline) and the correct code (removed from storage and the dashboard). Open the site in an incognito window and confirm its dashboard is empty, proving uploads are private per browser.
7. Check Render logs for `Connected successfully: PostgreSQL via Prisma` and `File storage is configured`.
8. In your PostgreSQL dashboard (or `npx prisma studio` locally against the production URL), confirm the `files` table exists and rows appear/disappear as you share and delete.
9. Upload a large file (for example the ~400 MB `10 x 20.psd`) to confirm multipart uploads beyond several parts work in production.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Upload fails at 0% with "Upload failed while sending the file" / CORS error | R2 bucket CORS missing the exact frontend origin, `PUT`, `Content-Type`, or `ETag` exposure | Run `npm run r2:cors -- https://YOUR-PROJECT.vercel.app` (Admin token) or paste the JSON from [R2 CORS](#r2-cors-required-for-browser-uploads) in the Cloudflare dashboard, wait ~30s, refresh, and retry |
| `npm run r2:cors` returns `AccessDenied` (403) | R2 token only has Object Read & Write | Create/use an R2 token with Admin Read & Write, or use Option B (dashboard) |
| Render logs `DB connection failed` / `P1000` / `P1001` | Wrong `DATABASE_URL`, wrong password encoding, missing SSL, or suspended database | Copy the connection string again, percent-encode the password, include `sslmode=require` if required, and confirm the database is running |
| Render logs `Environment variable not found: DATABASE_URL` or `DATABASE_URL is not set` | `DATABASE_URL` missing in Render | Add it in Render's Environment tab and redeploy |
| Render logs `P2021` / relation `files` does not exist | Migrations were not applied | Keep Start Command as `npm start` (it runs `prisma migrate deploy`), or run `npm run db:deploy` with the production `DATABASE_URL` |
| Migrations fail with pooled connection errors | Provider pooler does not support migration DDL | Set `DIRECT_URL` to the direct/non-pooled connection string in Render and redeploy |
| "Send email" says email sending is not configured (503) | `RESEND_API_KEY` not set | Add `RESEND_API_KEY` and `EMAIL_FROM` in Render, or use **Open email app** instead |
| Email fails with 502 / Resend rejects the message | Sender not verified, or using `onboarding@resend.dev` to mail someone other than the account owner | Verify a domain in Resend and set `EMAIL_FROM` to an address on it |
| Link in email points to `localhost` or the wrong domain | `FRONTEND_URL` missing or stale | Set `FRONTEND_URL` to the public Vercel/custom origin (no trailing slash) and redeploy; links copied in the UI come from `VITE_APP_URL` or the browser origin |
| UI calls `localhost:5000` in production or browser shows a mixed-content/network error | `VITE_API_URL` missing or set to localhost at build time | Set `VITE_API_URL=https://<render-service>.onrender.com/api` in Vercel and redeploy |
| Upload API returns "We could not finish..." / "File storage is not configured yet" | Wrong R2 env vars or token permissions | Check `R2_ACCOUNT_ID`, key pair, bucket name, and that the token has Object Read & Write for the bucket; redeploy |
| Dashboard shows no files after switching browsers, using incognito, or clearing site data | The dashboard is tied to this browser's private owner token in `localStorage` | Open the dashboard in the original browser/profile, or use the file's share link (share links are not tied to the dashboard). Files uploaded before the owner migration also do not appear in any dashboard. |
| Share links point to the wrong domain | `VITE_APP_URL` is stale | Update it to the final Vercel/custom domain and redeploy, or unset it |
| Refreshing `/share/<id>` gives 404 | SPA rewrite missing | Keep `frontend/vercel.json` and Root Directory `frontend`; redeploy without overriding rewrites |
| First request after inactivity is slow | Render free instance spun down | Wait for the instance to wake (can take up to a minute); use a paid instance or a keep-alive ping if needed |
| Shared file disappeared earlier than expected | Upload began hours before completion and the R2 lifecycle rule deleted the object 7 days after object creation (or the file's own 3/5/7-day retention elapsed) | Check the file's selected retention period; use 8 days for the optional R2 lifecycle rule if you regularly upload very slowly. The app's own expiry is 3, 5, or 7 days after completion |

## Environment variables reference

Backend (Render / local `.env`):

| Variable | Required | Example / notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://user:pass@host:5432/db?sslmode=require` |
| `DIRECT_URL` | No | Direct/non-pooled PostgreSQL URL used only by Prisma migrations when `DATABASE_URL` is pooled |
| `NODE_ENV` | Yes (production) | `production` on Render |
| `FRONTEND_URL` | Recommended | `https://<vercel-project>.vercel.app`; used in links inside emails. Falls back to the browser `Origin` header |
| `R2_ACCOUNT_ID` | Yes | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | Yes | R2 API token access key ID |
| `R2_SECRET_ACCESS_KEY` | Yes | R2 API token secret access key |
| `R2_BUCKET_NAME` | Yes | `sharegb` |
| `R2_ENDPOINT` | No | Only for local S3-compatible testing; leave unset for Cloudflare R2 |
| `RESEND_API_KEY` | No | Enables "Send email" via Resend; without it only "Open email app" works |
| `EMAIL_FROM` | No | Verified Resend sender, e.g. `ShareGB <files@yourdomain.com>`; defaults to `ShareGB <onboarding@resend.dev>` |
| `CORS_ORIGINS` | No | Comma-separated origins used by `npm run r2:cors` when no origins are passed on the command line |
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
| `POST` | `/api/files/upload/initiate` | Validate size/type/retention, start an R2 multipart upload, return presigned part URLs. Body: `{ fileName, fileSize, mimeType, retentionDays?, relativePath?, batchId? }` (`retentionDays` must be `3`, `5`, or `7`; defaults to `7`). Returns a server-generated `batchId` (`b_<uuid>`); a supplied `batchId` is reused only when the same browser owner already owns a file in that batch |
| `POST` | `/api/files/upload/complete` | Verify uploaded parts, mark the file live and set `expiresAt` from its `retentionDays` |
| `POST` | `/api/files/upload/abort` | Abort an in-progress multipart upload in R2 and delete the pending row |
| `GET` | `/api/files` | List active files |
| `GET` | `/api/files/:id` | Get one active file |
| `POST` | `/api/files/:id/email` | Email one file's direct share link to recipients (`{ to, message }`) via Resend |
| `POST` | `/api/files/batch/:batchId/email` | Email one batch link covering all active files (`{ to, message }`); owner-token protected |
| `GET` | `/api/files/download/:id` | Redirect to a short-lived presigned R2 download URL |
| `DELETE` | `/api/files/:id` | Delete a file from R2 and PostgreSQL using its 4-digit code |
| `GET` | `/api/share/:id` | Resolve a public `/share/:id` page to either one file (`{ kind: "file", item }`) or a batch (`{ kind: "batch", batchId, items, expiresAt }`; 410 when every file in the batch has expired) |

API responses keep the existing frontend contract: each file is returned with `_id` and a numeric `fileSize`, so consumers can keep using the same field names. File objects also include `retentionDays` (3, 5, or 7), `relativePath` (sanitised display-only folder path; path traversal segments such as `..` are discarded, and storage keys are always random) and `batchId` (group id shared by files uploaded together; delete codes and owner hashes are never exposed publicly).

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
