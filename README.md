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
