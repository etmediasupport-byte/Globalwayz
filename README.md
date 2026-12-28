# Globalwayz

Visa Application Management Platform. One React application serves the public website and all four
dashboards (Super Admin, Staff, Travel Partner, Customer), backed by one Express API.

**Status:** the public home page and Super Admin sign-in are in place. Other accounts and business
features are not built yet.

## Requirements

- Node.js 24 (24.15 or later to run the tests)
- MySQL 8 (from the database phase onwards)

## Getting started

```bash
npm install
npm run dev
```

### Environment variables

Settings live in `backend/.env` and `frontend/.env`. Neither is committed, so create them on each new
machine or server. The backend has local defaults for everything except `DATABASE_URL`. The frontend
needs both values locally; without them it expects the API on its own domain.

| File            | Variables                                                                       |
| --------------- | ------------------------------------------------------------------------------- |
| `backend/.env`  | `NODE_ENV`, `PORT`, `CORS_ORIGINS`, `TRUST_PROXY`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`, `STORAGE_ROOT`, `MAX_UPLOAD_MB`, `DATABASE_URL`, `DATABASE_POOL_SIZE`, `JWT_ACCESS_SECRET` (optional; if unset, a random one is created in `STORAGE_ROOT/session-secret`) |
| `frontend/.env` | `VITE_API_BASE_URL` (local: `http://localhost:5000/api/v1`), `VITE_SOCKET_URL` (local: `http://localhost:5000`) |

### Local URLs

| Service  | URL                                   |
| -------- | ------------------------------------- |
| Frontend | http://localhost:5173                 |
| API      | http://localhost:5000/api/v1          |
| Health   | http://localhost:5000/api/v1/health   |

## Commands (run from the root)

| Command                          | Purpose                                     |
| -------------------------------- | ------------------------------------------- |
| `npm run dev`                    | Run frontend and backend with reload        |
| `npm run build`                  | Build the frontend into `frontend/dist`     |
| `npm start`                      | Start the API without reload                |
| `npm run lint`                   | Lint both applications                      |
| `npm test`                       | Test both applications                      |
| `npm run db:validate -w backend` | Validate the Prisma schema                  |
| `npm run db:generate -w backend` | Generate Prisma Client after schema changes |

This is an npm workspace: there is one lockfile, and one `npm install` at the root covers both
applications. Add a package with `npm install <name> -w frontend` or `-w backend`.

## Architecture

### Backend

Each folder in `backend/src/modules` will contain:

| File                     | Responsibility                                         |
| ------------------------ | ------------------------------------------------------ |
| `<module>.routes.js`     | Endpoints and middleware                               |
| `<module>.controller.js` | HTTP input and output                                  |
| `<module>.service.js`    | Business rules                                         |
| `<module>.repository.js` | Prisma queries, the only layer that uses the database  |
| `<module>.validation.js` | Zod schemas                                            |

Mount module routers in `backend/src/routes/index.js`. A protected route looks like this:

```js
router.post(
  '/',
  authenticate,
  authorizeRoles(ROLES.TRAVEL_PARTNER),
  validate({ body: createOrderSchema }),
  createOrder, // reads req.validated.body
);
```

Failures return `{ success: false, code, message, details? }`. Throw `AppError` for expected errors;
anything else is logged and returned as a generic 500.

### Security rules

- `authenticate` reads the signed session cookie and reloads the user on every request, so disabling
  a user takes effect immediately. Socket.IO still refuses all connections.
- Frontend route guards are for navigation only. The API must authorize every request.
- **Partner isolation:** partner-facing repository functions must take `partnerId` from `req.user`
  and filter by it. Never accept it from the request.
- **Documents:** uploads go to `STORAGE_ROOT/private` under random names. Serve them only through an
  authorized endpoint, never through Nginx, `frontend/public` or `express.static`.
- Auth tokens belong in HTTP-only cookies (`backend/src/config/cookies.js`), not in browser storage.
- Every `VITE_` variable is public.

### Admin account

The admin signs in at `/admin`. Create the account, or reset its password, with:

```bash
ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:create -w backend
```

Only a bcrypt hash is stored. Resetting the password ends existing sessions.

### Prisma version

`prisma`, `@prisma/client` and `@prisma/adapter-mariadb` are pinned to the same 7.x version.
At setup time the `prisma` 8 CLI listed only PostgreSQL targets and had no matching client release.
Check MySQL support before upgrading, and upgrade all three together.

## Deployment: Hostinger managed Node.js app

In production, Express serves both the API and the React build, so there is one app on one domain.

| Setting          | Value                   |
| ---------------- | ----------------------- |
| Preset           | Express (or Other)      |
| Node version     | 24.x                    |
| Root directory   | Repository root         |
| Package manager  | npm                     |
| Build command    | None                    |
| Entry file       | `backend/src/server.js` |

Set the environment variables in hPanel, including `PORT=3000`, `VITE_API_BASE_URL=/api/v1` and
`VITE_SOCKET_URL=/`. The Express preset has no build command, so the
root `postinstall` script builds the frontend after every `npm install`. Build tools are regular frontend dependencies because the host may skip
`devDependencies` when `NODE_ENV=production`.

## Deployment alternative: VPS with Nginx

These files are templates and have not been used yet:

- `backend/ecosystem.config.cjs`: PM2 process
- `backend/scripts/nginx/globalwayz.conf.example`: HTTPS, static frontend, API and WebSocket proxy
- `backend/scripts/backup-database.sh`: database backup with retention
- `.github/workflows/ci.yml`: lint, schema validation, tests and build
- `.github/workflows/deploy.yml`: manual placeholder that fails until it is configured

In production set `NODE_ENV=production`, `TRUST_PROXY=1`, `CORS_ORIGINS=https://<domain>` and a
`STORAGE_ROOT` outside the repository.
