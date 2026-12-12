# ClientFlow

ClientFlow is a React dashboard with an Express API and an MCP server. The API and MCP tools share JSON-file storage.

## Local setup

Requirements: Node.js 22.12 or newer and npm.

1. Install dependencies from the repository root:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env`. Generate a random bearer token and set `MCP_BEARER_TOKEN` to its output:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

   Local defaults use port `3000`, `server/data/clientflow.json`, and the Vite proxy. Keep `VITE_API_BASE_URL` empty for local development.

3. Start the backend and frontend in separate terminals:

   ```sh
   npm run dev:server
   npm run dev:client
   ```

4. Enter the same bearer token in the frontend access prompt.

Run a production frontend build with:

```sh
npm run build
```

Start the backend with `npm start`. It listens on `process.env.PORT` and initializes `clientflow.json` if needed.

## Environment variables

- `MCP_BEARER_TOKEN`: required in production; must contain at least 32 bytes. Never put it in frontend variables.
- `MCP_ALLOWED_HOSTS`: comma-separated extra allowed Host names. Render's external hostname is included automatically.
- `DATA_DIR`: directory for `clientflow.json`; defaults to `server/data`.
- `NODE_ENV`: `development` locally and `production` on Render.
- `CLIENT_ORIGIN`: exact frontend origin(s) allowed by production CORS. Separate multiple origins with commas.
- `VITE_API_BASE_URL`: public API base URL used by the built frontend. Leave empty locally to use the Vite `/api` proxy.
- `PORT`: backend listen port; Render provides it for web services.

The root `.env` is ignored by Git. Never commit secrets.

## Render deployment

The root `render.yaml` defines two services:

- **Backend web service:** installs production dependencies, starts with `npm start`, checks `/api/health`, and mounts a 1 GB persistent disk at `/var/data`. `DATA_DIR=/var/data` stores `/var/data/clientflow.json`. Render's normal filesystem is otherwise ephemeral. Persistent disks require a paid web-service plan; the Blueprint uses `0.5c-512mb`.
- **Frontend static site:** builds with `npm ci --include=dev && npm run build` and publishes `client/dist`. Its API base URL is sourced dynamically from the backend's Render URL.

To deploy, push the reviewed repository to GitHub yourself, then create a Render Blueprint from that repository and select the root `render.yaml`. Render generates the bearer token and prompts for `CLIENT_ORIGIN`; enter the exact HTTPS URL of the static site. If you add a custom frontend domain, update the backend's `CLIENT_ORIGIN` to that exact origin in Render and redeploy.

No Render service is created by this repository setup.

## GitHub

This workspace is not currently a Git repository. After reviewing the files, create a repository in GitHub and run these commands from the project root:

```sh
git init
git add .
git status --short
git commit -m "Prepare ClientFlow for deployment"
git branch -M main
git remote add origin <your-GitHub-repository-url>
git push -u origin main
```

`.env` and JSON data files are ignored. Confirm no secrets are staged before committing.
