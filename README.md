# PDF Classification System

## Structure
- `backend/` — Node/Express. Only core logic files included (routes, services, middleware, schema.sql, .env.example).
- `frontend/src/` — React (Vite + Tailwind) source only: pages, components, api client, session context. Scaffold files (vite.config, index.html, tailwind.config, package.json) are not included — wire this `src/` into a standard `npm create vite@latest -- --template react` + Tailwind setup.

## Backend setup
```
cd backend
npm install
cp .env.example .env   # fill in Supabase, OpenRouter, Gemini keys, dashboard password
```
Run `src/db/schema.sql` in the Supabase SQL editor (also creates the dedup indexes and the optional `sum_storage_usage` RPC noted at the bottom of `supabase.js`). Create a Storage bucket matching `SUPABASE_STORAGE_BUCKET`.
```
npm start
```

## Frontend setup
Scaffold a Vite+React+Tailwind app, then drop this `src/` folder in. Needs `react-router-dom` installed. Set `VITE_API_BASE` (defaults to `http://localhost:4000/api`).

## Key design decisions
- **Dedup**: file SHA-256 hash is the hard primary key (identical bytes always rejected). DOI is the secondary logical key; when a PDF has no extractable DOI, a normalized `title+first_author+year` fallback key catches the same paper re-uploaded as a different file. Deleting a record from the dashboard hard-deletes the DB row + storage object, so re-upload is then allowed.
- **Compression**: Brotli (quality 9) on the raw PDF bytes before storing — no external binary dependency, fully reversible, meaningfully shrinks PDF byte streams.
- **Classification engine** (`services/classificationEngine.js`) runs as a detached in-memory loop keyed by `runId` — it keeps running after the UI panel closes or disconnects, and only stops on explicit cancel. Every model call is capped at 60s (`MODEL_TIMEOUT_MS`); on failure/timeout it retries (same model for normal columns, next link in the chain for "auto fallback chain") until it succeeds or the run is cancelled. Results are buffered in memory and flushed to Supabase every 30s (`DB_FLUSH_INTERVAL_MS`), plus a final flush on completion/cancel. Live per-model decisions stream to the browser over SSE (`GET /api/classify/stream/:runId`).
- **Gemini key rotation**: 3 keys in `services/aiProviders.js` act as a queue; a 429 or timeout rotates the offending key to the back and retries the next one immediately.
- **Dashboard auth**: `POST /api/auth/verify` checks `DASHBOARD_PASSWORD` and returns an in-memory session token; the frontend keeps it in `sessionStorage` (clears on tab close = lasts the whole session) and sends it as `x-dashboard-session` on every edit/delete.
