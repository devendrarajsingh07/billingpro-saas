# BillingPro web client

React 19, Vite 6 and Tailwind CSS 4 power the BillingPro workspace. See the [project README](../README.md#-quick-start) for API setup and the [design guide](../DESIGN.md) for layout rules.

![BillingPro sign-in with a sample invoice feed](../docs/login.png)

## Run locally

Start the API on port 5000, then run these commands from `client/`:

```sh
npm ci
npm run dev
```

Open [localhost:5174](http://localhost:5174). The [Vite proxy](vite.config.js) forwards both `/api` and `/uploads` to the API. The [Axios client](src/services/api.js) uses relative URLs. If you change the Vite port, update the server's `FRONTEND_URL` too.

Password sign-in requires no provider configuration. For social sign-in, set the [public client IDs](../README.md#optional-integrations) in `client/.env.local` and restart Vite. Never put provider secrets in a `VITE_` variable.

## Where to make changes

| Area | Entry point |
| --- | --- |
| Public and protected routes | [Router](src/routes/router.jsx) and [route guard](src/routes/ProtectedRoute.jsx) |
| Login, registration and recovery | [Auth layout](src/layouts/AuthLayout.jsx) and [auth pages](src/pages/auth) |
| Navigation, search and notifications | [Main layout](src/layouts/MainLayout.jsx), [drawer](src/layouts/Sidebar.jsx) and [toolbar](src/layouts/Topbar.jsx) |
| Dashboard | [Dashboard](src/pages/dashboard/Dashboard.jsx) and [reusable analytics](src/components/vision-ui/Analytics.jsx) |
| Forms, tables and dialogs | [Shared controls](src/components/ui), [page metrics](src/components/PageMetrics.jsx) and [styles](src/index.css) |
| Session, company and theme | [React contexts](src/context) and [API client](src/services/api.js) |

## Rendering and layout

[SilkScene](src/components/SilkScene.jsx) loads Three.js dynamically and renders one WebGL2 plane behind the router. Frame timing adjusts the background resolution, up to 3.2 million pixels. The page keeps text, form controls and SVG charts at browser resolution. The animation pauses in hidden tabs. A static gradient replaces it when WebGL2 is unavailable or the user requests reduced motion.

The dashboard's **Overview**, **Rankings** and **Ledger** tabs share one response from `GET /api/v1/reports/dashboard`. The invoice feed on the sign-in banner uses examples, not workspace data.

Keep long content inside the available panel. Add a matching `data-label` to each data cell in responsive tables so values retain their headings when rows stack. Use [Modal](src/components/ui/Modal.jsx) for dialogs so their layout is independent of the calling panel.

## Browser checks

1. Open login and registration at desktop and phone widths. Check the two-panel banner on desktop and the compact form below 960 px wide or 610 px tall.
2. Sign in to a test workspace. Switch themes, open the drawer and focus search with **Ctrl+K** or **⌘K**.
3. Visit all three dashboard tabs. Check empty and populated data, then enable reduced motion and confirm the background and invoice feed stop moving.
4. Run the [sample transaction](../README.md#3-try-a-complete-transaction). Confirm the tax selector, line removal button and payment controls are reachable.
5. Check pagination, report filters and settings on a short phone viewport. Long content should scroll inside its panel without moving the outer page. Sign out.

## Build

```sh
npm run build
npm run preview
```

The production bundle is written to `dist/`. Serve it with a history fallback to `index.html` and forward `/api/` and `/uploads/` to the server. The [Nginx configuration](nginx.conf) shows the Docker routing.
