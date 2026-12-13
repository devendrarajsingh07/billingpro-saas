<div align="center">

# 🧾 BillingPro

### A multi-tenant workspace for billing, inventory and purchasing

Create invoices, collect payments, track stock and receive purchase orders. See what customers owe and which products need restocking from one dashboard.

[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](client/package.json)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](client/vite.config.js)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](client/src/components/SilkScene.jsx)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](server/Dockerfile)
[![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)](server/package.json)
[![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](server/config/database.js)
[![Tests](https://img.shields.io/badge/Tests-Jest-22C55E?style=for-the-badge&logo=jest&logoColor=white)](server/tests)

<br />

<img src="docs/dashboard.png" alt="BillingPro Liquid Silk dashboard with cash flow, invoice status and example balances" width="100%" />

<br />

**[Quick Start](#-quick-start)** · **[Features](#-core-features)** · **[Architecture](#architecture)** · **[API](#-api-overview)** · **[Testing](#-testing-and-quality-checks)** · **[Troubleshooting](#troubleshooting)**

</div>

---

## 📌 Project Overview

**BillingPro** connects sales and purchasing through a shared stock ledger. Each company manages its own customers, catalog, suppliers, team and billing settings.

```text
Customer → Invoice → Partial payment → Final payment → Stock decreases
Supplier → Purchase order → Goods received           → Stock increases
```

> [!NOTE]
> Sending an invoice updates receivables. Physical stock changes when the invoice is fully paid. Try the [sample transaction](#3-try-a-complete-transaction) to see both balances change.

---

## ✨ Core Features

The **Liquid Silk** interface puts the most common tasks in a floating toolbar and a single workspace. Open the menu to change sections, or press **Ctrl+K** / **⌘K** to search. The page stays in place while long tables and forms scroll inside their panels.

| Workspace | What you can do |
| --- | --- |
| 📊 **Dashboard** | Compare invoiced and collected amounts in **Overview**, find top customers and products in **Rankings**, or review recent invoices and activity in **Ledger**. |
| 🧾 **Customers and invoices** | Maintain customer details, add catalog or custom lines, apply discounts and tax, download PDFs, duplicate invoices and schedule recurring billing. |
| 💳 **Payments** | Record partial or full payments, review the payment log, or accept online payments through Razorpay. |
| 📦 **Products and inventory** | Separate physical products from services, adjust quantities, review movements and check low-stock alerts and stockout forecasts. |
| 🚚 **Suppliers and purchase orders** | Track suppliers and payouts, prepare orders and receive goods into inventory. |
| 📈 **Reports** | Run profit and loss, GST/VAT, supplier spend, inventory valuation and purchase order aging reports for a date range. |
| ⚙️ **Settings and activity** | Manage the company profile, plan, team, permissions and two-factor authentication. Review the audit trail and notifications. |

---

## 📸 Interface Preview

<details open>
<summary><strong>Sign-in and mobile previews</strong></summary>

The desktop sign-in and registration pages pair a scrolling example invoice feed with a glass form. On small screens the form stands alone, and wide transaction tables become labeled records.

![Desktop sign-in with the invoice carousel and glass form](docs/login.png)

<p align="center">
  <img src="docs/register-mobile.png" width="30%" alt="Create an account on a phone" />
  <img src="docs/dashboard-mobile.png" width="30%" alt="Dark mode dashboard on a phone" />
  <img src="docs/inventory-mobile.png" width="30%" alt="Mobile inventory filters and stock adjustment action" />
</p>

</details>

---

<a name="architecture"></a>

## 🏗️ System Architecture

```mermaid
flowchart LR
  UI["React 19 · Vite · Tailwind CSS"] -->|"/api/v1"| API["Express 4"]
  API --> Rules["Authentication · Roles · Plan limits"]
  Rules --> Services["Billing · Inventory · Reporting"]
  Jobs["Scheduled jobs"] --> Services
  Services --> DB[("SQLite · WAL")]
  Services --> Pay["Razorpay"]
  Services --> Mail["SMTP · Twilio"]
  Rules --> OAuth["Google · GitHub · Microsoft"]
```

---

## 🛠️ Technology Stack

- **Client:** [Three.js and WebGL2](client/src/components/SilkScene.jsx) render the backdrop. Custom SVG charts, shadcn/ui tabs and standard form controls stay independent of the render resolution. Reduced motion or unavailable WebGL uses a static gradient. See the [client guide](client/README.md) and [design notes](DESIGN.md).
- **API:** Express routes delegate to [services](server/services) and [repositories](server/repositories). Company-scoped queries use `company_id`. Authentication includes rotating refresh tokens, login lockouts and optional TOTP. A two-factor challenge token cannot authorize workspace requests.
- **Storage:** [better-sqlite3](server/config/database.js) opens a shared SQLite file with foreign keys and write-ahead logging. [Migrations](server/migrations) run at startup.
- **Automation:** [Scheduled jobs](server/cron/index.js) generate recurring invoices at **01:00** and check overdue email reminders at **08:00**, in server time. Keep the API running for these jobs.

---

## 🚀 Quick Start

Use Node.js 20 or later with npm. The API and client have separate lockfiles. You do not need Docker, a separate database server or provider credentials to try the manual billing flow.

### 1. Start the API

```sh
git clone https://github.com/devendrarajsingh07/billingpro-saas.git
cd billingpro-saas/server
npm ci
```

For a fresh checkout, copy the [server template](server/.env.example) to `server/.env` with `cp .env.example .env` or, in PowerShell, `Copy-Item .env.example .env`. Keep an existing configuration if you already have one.

Run this command **twice**. Put one result in `JWT_SECRET` and the other in `JWT_REFRESH_SECRET` in the new file.

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Then run:

```sh
npm run dev
```

The API opens `server/database/billing.db` and applies migrations on startup. Check [API and database health](http://localhost:5000/api/v1/health) before starting the client.

### 2. Start the client

In a second terminal, from the repository root:

```sh
cd client
npm ci
npm run dev
```

Open [BillingPro](http://localhost:5174) and choose **Create company account**. If Vite selects another port, update `FRONTEND_URL` in `server/.env` to match and restart the API.

### 3. Try a complete transaction

1. Add a customer and a physical product with 10 units in stock.
2. Create an invoice for two units at ₹750 each with 18% tax and no discount. The total should be **₹1,770**.
3. Record a ₹1,000 payment. The balance should be **₹770**, with stock still at 10.
4. Record the remaining ₹770. Check that the invoice is **Paid** and inventory shows **8 units**. Sending an invoice alone does not deduct stock.

---

## 🔧 Configuration

The [server configuration](server/config/env.js) requires `NODE_ENV`, `PORT`, both signing secrets and both token lifetimes. The template uses development mode, port `5000`, a 15-minute access token and a 7-day refresh token. Production [rejects](server/config/secretCheck.js) identical secrets, placeholders and secrets shorter than 32 characters.

The browser uses relative URLs. [Vite](client/vite.config.js) proxies `/api` and `/uploads` to `http://localhost:5000`. If you move the API, update both proxy targets. Setting `VITE_API_URL` alone does not change this client.

### Optional integrations

Set server values in `server/.env`. Put only public client settings in `client/.env.local` and restart Vite after edits. Values prefixed with `VITE_` are included in the browser build.

| Integration | Server variables | Client or provider setup |
| --- | --- | --- |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Configure SMTP for PDF attachments, account emails and overdue reminders. The template user skips delivery. |
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Point the provider at `POST /api/v1/payment-gateway/razorpay/webhook` on the public API origin. |
| Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_SMS_FROM`, `TWILIO_WHATSAPP_FROM` | SMS and WhatsApp send invoice summaries, not PDF attachments. |
| Google | `GOOGLE_CLIENT_ID` | Set the matching `VITE_GOOGLE_CLIENT_ID`. |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Set `VITE_GITHUB_CLIENT_ID`. Register the frontend origin plus `/auth/github/callback`. |
| Microsoft | `MICROSOFT_CLIENT_ID`, `MICROSOFT_TENANT_ID` | Set `VITE_MICROSOFT_CLIENT_ID` and `VITE_MICROSOFT_TENANT` (default `common`). Register the frontend origin plus `/auth/microsoft/callback`. |

Keep secrets, local databases, uploads and environment files out of Git.

---

## 🐳 Docker Deployment

Configure `server/.env` first, including two distinct generated secrets. From the repository root:

```sh
docker compose up -d --build
docker compose ps
docker compose logs -f server
```

[Compose](docker-compose.yml) runs the API in production mode on port **5001** and waits for its [health check](http://localhost:5001/api/v1/health) before starting [Nginx](client/nginx.conf) on **[port 80](http://localhost)**. The named volumes `billing_data` and `billing_uploads` persist SQLite and uploaded files.

Before deploying to a domain, change the Compose override for `FRONTEND_URL` from `http://localhost` to the public origin. The [client build context](client/.dockerignore) excludes local environment files, so supply public OAuth settings at build time if needed. Review [deployment and backup notes](DEPLOYMENT.md).

---

## 🔌 API Overview

The local REST base is `http://localhost:5000/api/v1`. Browse [Swagger UI](http://localhost:5000/api/docs), download the [OpenAPI JSON](http://localhost:5000/api/docs.json), or inspect the [route index](server/routes/v1/index.js).

| Request | Purpose |
| --- | --- |
| `GET /health` | Check the API process. |
| `GET /api/v1/health` | Check database connectivity. Returns 503 if degraded. |
| `POST /api/v1/auth/login` | Start password sign-in. Complete the second factor if prompted. |
| `GET /api/v1/reports/dashboard` | Fetch the signed-in company's figures, charts and recent activity. |

Protected requests use `Authorization: Bearer <access-token>`.

---

## 🔐 Security and Data Integrity

| Control | How BillingPro applies it |
| --- | --- |
| Company boundaries | Repositories scope business records to the authenticated company. Roles and plan limits govern access to operations. |
| Sign-in | Login lockouts, refresh-token rotation and optional TOTP protect accounts. The two-factor challenge token is separate from a workspace access token. |
| Invoice totals | The server computes invoice totals. Record payments through the payment workflow instead of creating an invoice marked as paid. |
| Production startup | The API checks signing secrets before accepting traffic. See the [validation rules](server/config/secretCheck.js). |

---

## 🧪 Testing and Quality Checks

Run these commands from the repository root after installing both sets of dependencies:

```sh
npm --prefix server test -- --runInBand
npm --prefix client run build
```

The [Jest and Supertest suites](server/tests) cover API workflows and regression cases including tenant boundaries, token handling and invoice validation. The client build writes `client/dist`. For browser checks, follow the [client checklist](client/README.md#browser-checks).

---

## 📁 Project Structure

```text
billingpro-saas/
├── client/src/
│   ├── components/      # SilkScene, shared controls and SVG analytics
│   ├── layouts/         # Sign-in banner, drawer and workspace toolbar
│   ├── pages/           # Dashboard and business workflows
│   └── services/        # Axios client and token refresh
├── server/
│   ├── routes/v1/       # REST endpoints
│   ├── services/        # Billing and inventory rules
│   ├── repositories/    # Company-scoped queries
│   ├── migrations/      # SQLite schema changes
│   ├── cron/            # Recurring invoices and reminders
│   └── tests/           # Jest and Supertest suites
├── docs/                # Screenshots and architecture blueprint
├── DESIGN.md            # Liquid Silk interface guidelines
├── DEPLOYMENT.md        # Deployment and backup notes
└── docker-compose.yml   # API, Nginx and persistent volumes
```

---

## 🧭 Application Routes

| Area | Browser paths |
| --- | --- |
| Access | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` |
| Sales | `/dashboard`, `/customers`, `/invoices`, `/payments` |
| Stock and purchasing | `/products`, `/inventory`, `/suppliers`, `/purchase-orders` |
| Administration | `/reports`, `/activity`, `/settings` |

---

<a name="troubleshooting"></a>

## 🛠️ Troubleshooting

| Symptom | What to check |
| --- | --- |
| API refuses to start in Docker | Replace both example signing secrets in `server/.env`. Compose forces production mode. |
| Login requests fail locally | Check [database health](http://localhost:5000/api/v1/health), the Vite proxy target and the exact frontend origin. |
| No invoice email arrives | Verify the customer email and SMTP settings. The example account skips delivery. |
| The silk background is still | Check the device's reduced-motion preference and WebGL2 availability. The form and charts work with the static backdrop. |

---

## 🤝 Contributing

Run the API tests and client build before opening a pull request. For layout changes, include desktop and mobile screenshots using example data. Follow the [design guide](DESIGN.md) and [browser checklist](client/README.md#browser-checks).

---

## 📄 License

[MIT](LICENSE) © 2026 Devendra Raj Singh

---

<div align="center">

### From the first invoice to the final payment.

Created by [Devendra Raj Singh](https://github.com/devendrarajsingh07)

</div>
