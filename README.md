# LANIS Admin

Private operational dashboard for the LANIS backend.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

The Vite development server proxies `/api` to `http://localhost:8000`. Set
`VITE_API_BASE_URL` to a deployed backend when running against a remote API.

The dashboard requires the protected `/admin/*` API. It does not contain an
admin password or any backend secret.

## CI / Cloudflare Workers

GitHub Actions builds and tests pull requests and `main`. A separate
`workflow_run` pipeline deploys only successful, current builds: `main` to
`lanis-admin`, PRs to version aliases on `lanis-admin-preview`. Deployment runs
trusted default-branch scripts with a separately locked Wrangler installation;
PR artifacts are static data and never execute in the privileged job.

Set the repository Actions secret `CLOUDFLARE_API_TOKEN` to a Cloudflare token
with Account / Workers Scripts / Edit for account
`1a4a95ea6e17217ddfaf34660aaf25a2`. The local Wrangler OAuth login cannot serve
as a persistent CI token. No admin/SPH credentials belong in Actions.

Production: `https://lanis-admin.bennetjoanwegener.workers.dev`.
PR N: `https://pr-N-lanis-admin-preview.bennetjoanwegener.workers.dev`.
The workflows must first reach `main` before GitHub enables `workflow_run`.
Create the preview Worker once with the trusted build before its first version
upload. The old `lanis-admin.pages.dev` site remains independent.

`lanis_api` must allow the production admin origin and the owned preview-origin
pattern in CORS before authenticated browser requests work. This change is
prepared in the backend's `feat/admin-worker-origins` branch. Backend deployment
is a separate production action.

## Analytics

Period selectors query persisted backend aggregates (7–365 days). Trends retain
all returned dates, including zero-activity days; daily counts are never summed
and presented as distinct users. Tables and CSV exports expose exact values.
Heatmap hours and trend dates are UTC. Retention is returned independently by
the API for at least 90 days; cohort dates identify that scope. Module counts
only include recorded launches, without fabricated historical events.

Run `npm test` for deployment trust-boundary and analytics regressions,
`npm run lint` for type checking, and `npm run build` for the production build.

## Read-only account preview

The account detail page offers **Als Konto ansehen** when a saved session is
available. It opens the regular LANIS UI in a separate, isolated tab, with a
15-minute read-only session and a visible end control. Launches appear as
**Kontovorschau gestartet** in the audit log. Popup blocking and backend errors
are shown inline; no privileged service credentials are shipped to the browser.

Requires the matching `lanis_api` private broker and `lanis_ui` changes. See the
backend's `docs/impersonation.md` for Unix-socket deployment and restrictions.
`VITE_LANIS_UI_URL` optionally overrides the production UI launch address (HTTPS;
localhost HTTP is supported in development). Keep this configured to the trusted
UI deployment; no address is accepted from the API or URL.
