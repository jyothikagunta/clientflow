# ClientFlow

ClientFlow is a React dashboard with an Express API and an MCP server. The API and all 11 MCP tools share Supabase PostgreSQL storage.

## Local setup

Requirements: Node.js 22.12 or newer and npm.

1. Install dependencies from the repository root:

   ```sh
   npm ci
   ```

2. Create a free Supabase project. In **Project Settings → Database**, set a database password, then use **Connect → Session pooler** to copy its PostgreSQL connection URI. Use the session-pooler URI so it works from Render's IPv4 network. It will look like `postgresql://postgres.<project-ref>:<encoded-password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require`; prefer copying the URI from the dashboard rather than constructing it. Copy `.env.example` to `.env` and set `SUPABASE_DB_URL` to that URI (keep the URI private; URL-encode special characters in the password if needed).

3. In the Supabase **SQL Editor**, run the full contents of [`server/migrations/001_initial_schema.sql`](server/migrations/001_initial_schema.sql). This creates the projects, tasks, and deliverables tables and their project relationship constraints.

4. Generate a random bearer token and set `MCP_BEARER_TOKEN` to its output:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

   The existing `server/data/clientflow.json`, if present, is not deleted or changed. To copy its records into Supabase, run the one-time, repeatable import:

   ```sh
   npm run import:json --workspace=server
   ```

   This inserts projects before their tasks and deliverables, keeps existing database rows unchanged, and prints inserted counts.

5. Start the backend and frontend in separate terminals:

   ```sh
   npm run dev:server
   npm run dev:client
   ```

6. Enter the same bearer token in the frontend access prompt.

Run a production frontend build with:

```sh
npm run build
```

Start the backend with `npm start`. It listens on `process.env.PORT`, verifies the database connection and required tables before accepting requests, and exits with an actionable error if configuration or schema is missing.

## Environment variables

- `MCP_BEARER_TOKEN`: required in production; must contain at least 32 bytes. Never put it in frontend variables.
- `SUPABASE_DB_URL`: required PostgreSQL connection URI from Supabase **Connect → Session pooler**. Keep it secret; never use a `VITE_` prefix.
- `MCP_ALLOWED_HOSTS`: comma-separated extra allowed Host names. Render's external hostname is included automatically.
- `DATA_DIR`: optional path to the legacy `clientflow.json` file used only by the JSON import command; defaults to `server/data`.
- `NODE_ENV`: `development` locally and `production` on Render.
- `CLIENT_ORIGIN`: exact frontend origin(s) allowed by production CORS. Separate multiple origins with commas.
- `VITE_API_BASE_URL`: public API base URL used by the built frontend. Leave empty locally to use the Vite `/api` proxy.
- `PORT`: backend listen port; Render provides it for web services.

The root `.env` is ignored by Git. Never commit secrets.

## Render deployment

The root `render.yaml` defines two services:

- **Backend web service:** runs from the repository root on Render's free plan, installs production dependencies with `npm ci --omit=dev`, starts with `npm start`, and checks `/api/health`. Render prompts for the secret `SUPABASE_DB_URL`; enter the Supabase session-pooler URI. The database is external to Render's ephemeral filesystem.
- **Frontend static site:** builds with `npm ci --include=dev && npm run build` and publishes `client/dist`. Its API base URL is sourced dynamically from the backend's Render URL.

To deploy, push the reviewed repository to GitHub yourself, then create a Render Blueprint from that repository and select the root `render.yaml`. Render generates the bearer token and prompts for `CLIENT_ORIGIN` and `SUPABASE_DB_URL`; enter the exact HTTPS URL of the static site and the Supabase session-pooler URI. If you add a custom frontend domain, update the backend's `CLIENT_ORIGIN` to that exact origin in Render and redeploy.

No Render service is created by this repository setup.

## Push changes to GitHub

This workspace is already connected to a GitHub remote. After reviewing changes, run these commands from the project root:

```sh
git add package.json render.yaml README.md
git status --short
git commit -m "Fix Render backend startup"
git push origin main
```

`.env` and JSON data files are ignored. Confirm no secrets are staged before committing.
