## Goal

Take your Base44 export of DrillSense and make it run here, end‑to‑end, without depending on Base44's backend. The app stays functionally the same (same pages, same UI, same flows), but every Base44 API call gets routed to a local replacement.

## What I'll do

### 1. Replace the template with the DrillSense app
- The current project is the empty TanStack Start starter. I'll swap it for your Base44 export: copy `src/`, `entities/`, `index.html`, `tailwind.config.js`, `postcss.config.js`, `components.json`, `vite.config.js`, `jsconfig.json` over the existing files.
- Reconfigure Vite to a standard React + Vite app (drop TanStack Start scaffolding and the `@base44/vite-plugin`). Routing stays on `react-router-dom` as the export already uses.
- Install the dependencies listed in your `package.json` (radix, recharts, framer-motion, react-leaflet, three, jspdf, etc.).

### 2. Replace `@base44/sdk` with a local shim
Create `src/api/base44Client.js` (and a `@base44/sdk` alias) that exposes the same surface (`db.auth`, `db.entities.<Name>`, `db.integrations.Core`) but backed by:
- **Auth**: Lovable Cloud auth (email/password, with the existing Login/Register/Forgot/Reset pages wired to it). `db.auth.me()`, `login`, `logout`, `redirectToLogin` all map to Cloud.
- **Entities** (`Well`, `Alert`, `DrillingData`, `DrillingOptimization`, `PlatformConfig`): Postgres tables in Lovable Cloud with RLS, exposed through a generic `entities` proxy implementing `filter / get / list / create / update / delete` against Supabase.
- **File uploads** (`integrations.Core.UploadFile`): Lovable Cloud Storage bucket.
- **Public settings / access code**: stored in `PlatformConfig` row; the auth gate reads it the same way `AuthContext` already expects.

### 3. Wire up the live data + AI features
- **OpenLab / data sources**: the existing `LiveDataContext` calls a Base44 backend function for OpenLab. I'll move that into a TanStack/Vite server route (or a tiny Node-compatible endpoint) that proxies OpenLab so there's no CORS issue, keyed by the connection the user configures in Settings. Other integrations (WITSML, RTOC vendors, OSDU, PI, etc.) stay as configurable connectors in the Settings UI — only OpenLab is actually callable out of the box because it's the only one with a public sandbox. The rest show "configure credentials" panels and accept custom REST endpoints.
- **AI Copilot, Risk Center, Optimization recommendations**: routed through Lovable AI Gateway (Gemini by default, free during the trial window) so they work with zero key setup.

### 4. Cleanup + run
- Remove unused TanStack starter files (`src/routes/`, `src/router.tsx`, `src/start.ts`, `src/server.ts`, etc.).
- Add a `PlatformConfig` seed so first launch has a default company name + access code (shown to you once).
- Confirm dev server boots, the login screen renders, you can register the first user, and the Dashboard loads with empty-state data.

## What will NOT work on day one (and why)
- Vendor integrations that require paid/private credentials (Halliburton, SLB, Weatherford, Baker Hughes, Pason, NOV, OSIsoft PI, OSDU, Salesforce-style WITSML servers). The UI to configure them will be there; live data only flows once you paste working endpoints/keys. OpenLab will work end‑to‑end against `live.openlab.app`.
- Anything that depended on Base44's hosted "backend functions" beyond OpenLab + AI — I'll re-implement OpenLab and AI. If there are other custom backend functions in the export I'll port them best‑effort and flag anything I can't.

## Technical notes
- Stack after migration: Vite + React 18 + React Router 6 + Tailwind + shadcn (as exported) + Lovable Cloud (Supabase) + Lovable AI Gateway.
- Tables created with RLS: `wells`, `alerts`, `drilling_data`, `drilling_optimizations`, `platform_config`, plus `user_roles` for admin gating of Settings.
- Server endpoints added under `/api/openlab/*` and `/api/ai/*`.
- No secrets shipped in the repo. `LOVABLE_API_KEY` is provisioned automatically when Cloud is enabled.

## Confirm before I start
This is a large port (~10k LOC). Want me to proceed with the full plan above, or trim scope (e.g., skip the AI gateway wiring and only get the UI + database working first)?
