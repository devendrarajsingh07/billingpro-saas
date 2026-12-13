# Deployment Guide

## Prerequisites

- Docker + Docker Compose v2
- A domain/host with ports 80 (client) and 5001 (server API) reachable, or a reverse proxy in front of them

## 1. Configure environment

The server reads its config from `server/.env` at container start (via
`env_file` in `docker-compose.yml`). This file is **never committed** —
create it from the template:

```bash
cp server/.env.example server/.env
```

Then fill in at minimum:

| Variable | Required | Notes |
|---|---|---|
| `JWT_SECRET` / `JWT_REFRESH_SECRET` | Yes | Long, random strings — e.g. `openssl rand -hex 32` |
| `JWT_ACCESS_EXPIRE` / `JWT_REFRESH_EXPIRE` | Yes | e.g. `15m` / `7d` |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` | For email features | Use an app password, not your main account password |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | For payments | From the Razorpay dashboard |
| `TWILIO_*` | For SMS/WhatsApp reminders | From the Twilio console |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | For Google Sign-In | Must also be set as `VITE_GOOGLE_CLIENT_ID` in `client/.env` at **build** time |

If `server/.env` is missing or missing a required key, `docker compose up`
will fail fast with a clear error (either "env file not found" or the
app's own `[Config] Missing required environment variables` message) —
it will not silently crash-loop.

## 2. Build and start

```bash
docker compose up -d --build
```

This builds two images:
- **server** — plain Node 20-alpine, runs `node server.js`, exposes `5001`
- **client** — Vite build served by nginx, exposes `80`, proxies `/api/` and `/uploads/` to the server container

Data persists in two named volumes:
- `billing_data` → SQLite database file (`/usr/src/app/database/billing.db`)
- `billing_uploads` → uploaded files (logos, attachments)

## 3. Database migrations

Migrations run automatically on server boot (`server.js` requires and
invokes each `migrations/00N_*.js` file in order on startup). No manual
migration step is needed for a fresh deploy or an upgrade — just restart
the server container after pulling new code.

## 4. Verify

```bash
docker compose ps                 # both services should show "healthy"
curl http://localhost:5001/health # {"status":"ok",...}
curl http://localhost/            # client should serve the SPA
```

## 5. Backups

The SQLite database is a single file inside the `billing_data` volume.
To back it up:

```bash
docker run --rm -v saas-billing-milestone4-complete_billing_data:/data \
  -v "$(pwd)":/backup alpine \
  cp /data/billing.db /backup/billing-backup-$(date +%Y%m%d).db
```

Take this backup before any deploy that includes a new migration.

## 6. Updating

```bash
git pull
docker compose up -d --build
```

The server container re-runs migrations automatically on start; only
new/changed migrations actually do anything (each is idempotent).

## Notes

- The compose file forces `NODE_ENV=production`, `PORT=5001`, and
  `FRONTEND_URL` regardless of what's in `.env` — those are tied to the
  container's own network context and shouldn't be overridden per-environment
  via `.env`.
- For a real production domain, put a TLS-terminating reverse proxy
  (e.g. Caddy, Traefik, or a managed load balancer) in front of the
  `client` container rather than exposing port 80 directly.

---

# Hosted deployment: Vercel (client) + Railway (API)

A free setup with no credit card: the React client on Vercel's Hobby plan
and the Node API on Railway's Free plan, with the SQLite database and
uploads on a Railway volume so they survive restarts.

| Part | Where | Notes |
|---|---|---|
| Client | Vercel project `billingpro-saas`, root directory `client` | Redeploys on every push to `main`. `client/vercel.json` serves `index.html` for client routes. |
| API | Railway service, root directory `/server` | Built from `server/Dockerfile`, settings in `server/railway.json`. |
| Data | Railway volume mounted at `/data` | `billing.db` and `uploads/` live here. |

**Free-plan limits to expect.** Railway's Free plan sleeps a service after a
few minutes without traffic and wakes it on the next request, so the first
request after a quiet spell is slow. The in-process cron jobs (recurring
invoices at 01:00, overdue reminders at 08:00) only run while the service is
awake; the always-on Hobby plan avoids both.

## 1. Create the API service on Railway

1. Sign in at [railway.com](https://railway.com) with GitHub.
2. **New Project → Deploy from GitHub repo →** `billingpro-saas`.
3. Open the service's **Settings**:
   - **Source → Root Directory:** `/server`
   - **Config-as-code → Railway Config File:** `/server/railway.json`
     (the config file path does not follow the root directory, so give it in full)
4. **Attach a volume** to the service with mount path `/data`.
5. **Variables** — add:

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `PORT` | `5001` |
   | `JWT_SECRET` | output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `JWT_REFRESH_SECRET` | a second, different value from the same command |
   | `JWT_ACCESS_EXPIRE` | `15m` |
   | `JWT_REFRESH_EXPIRE` | `7d` |
   | `FRONTEND_URL` | `https://billingpro-saas.vercel.app` |
   | `DB_PATH` | `/data/billing.db` |
   | `UPLOAD_DIR` | `/data/uploads` |
   | `TRUST_PROXY` | `2` (Vercel's rewrite + Railway's edge) |

   Optional integrations (SMTP, Razorpay, Twilio, OAuth) use the same names
   as `server/.env.example`. The server refuses to start in production with
   placeholder or short JWT secrets.
6. **Settings → Networking → Generate Domain**, target port `5001`.
7. Check `https://<your-domain>.up.railway.app/api/v1/health` returns
   `"status": "healthy"`.

## 2. Point the client at the API

Add two rewrites to `client/vercel.json`, **above** the catch-all, so the
browser keeps talking to the Vercel domain and Vercel forwards API and file
requests to Railway:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://<your-domain>.up.railway.app/api/:path*" },
    { "source": "/uploads/:path*", "destination": "https://<your-domain>.up.railway.app/uploads/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Push to `main`; Vercel redeploys and the app at
`https://billingpro-saas.vercel.app` can sign in and load data.
