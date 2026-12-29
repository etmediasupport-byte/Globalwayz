# Globalwayz

Visa Application Management Platform. One React application serves the public website and all four
dashboards (Super Admin, Staff, Travel Partner, Customer), backed by one Express API.

**Status:** the public home page, Super Admin sign-in and Apostille Management are in place. Other
accounts, online applications by customers and visa features are not built yet.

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

### Apostille Management

The admin manages everything under `/admin/legalization`; the public pages at `/legalization` are
built from the same data. The header link appears once a service is published.

- `backend/src/modules/legalization/legalization.resources.js` lists what can be managed. Every entry
  gets the same list, create, update, status, archive and delete endpoints under
  `/api/v1/legalization/admin/:resource`.
- `frontend/src/constants/legalizationPages.js` defines the menu, and
  `frontend/src/pages/admin/legalization/resources.js` the table and form of each entry.
- To manage something new: add a Prisma model and migration, a Zod schema, and one entry in each file.
- Archiving also switches an item off. Only archived items that nothing uses can be deleted.
- Services: customers see a service when it, and its category, is active and it is published. The 31
  starting services are drafts. Tick several in All Services to publish them together.
- Categories and services can be nested to any depth. A service opens in its own editor
  (`ServiceEditor.jsx`) with its prices, processing options, mapping, form, page content, FAQs and SEO.
- Web addresses (slugs) are created from the name and kept unique. Changing one breaks old links.
- Availability on a service limits its destinations and issuing countries, states and cities; empty
  means everywhere.
- Service pictures are public. They are stored in `STORAGE_ROOT/public-images` and served from
  `/api/v1/media`. Never use this for customer documents.
- `applications.*.js` handles enquiries and applications. An application keeps its agreed price until
  something that affects the price is changed. File fields are not collected yet.
- `countries`, `states` and `cities` are shared tables, ready for the visa module.
- Titles and descriptions from SEO Management are added to the HTML by the server.

#### Places and combinations

Three places are never mixed up:

| Place       | Columns                                 | Meaning                                              |
| ----------- | --------------------------------------- | ---------------------------------------------------- |
| Destination | `countryId`                             | Where the document will be used                      |
| Origin      | `originCountryId`, `stateId`, `cityId` | Where it was issued. A state always has its country  |
| Delivery    | `deliveryCountryId`, `deliveryStateId` | Where it is sent. Recorded only, never affects price |

- A **combination** (Service Mapping) is one service, one destination and optionally an origin and a
  visa category. "Map in bulk" adds many at once; duplicating one also copies its own content.
- A service without combinations is offered wherever its availability lists allow. As soon as it has
  one, customers get it only for combinations that are published, active and valid. The list in the
  dashboard says why a combination is hidden.
- **Inheritance:** hero, prices, processing times, documents, form fields, sections, steps, FAQs,
  reviews and SEO can each be set for the service, an origin, a destination, or both together. The
  most specific level wins, and a destination beats an origin. The rules are in
  `legalization.places.js`, with a small copy for forms in `frontend/src/utils/places.js`.
- Heroes are merged part by part and processing times by name. Everything else is replaced as a whole.
- Pages: `/legalization/<service>/<destination>/<country>/<state>/<city>` (the places after the
  destination are optional), `/destinations/<country>` and `/issued-in/<state>/<city>`.

Emails need `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`.
Without them nothing is sent. Each email is also off until it is activated in Notification Settings.

### Permissions

`backend/src/constants/permissions.js` maps roles to permissions, and `requirePermissions` checks them.
Super Admins can do everything. Staff can only read the catalogue, not customers' enquiries or
applications.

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

New database migrations are applied automatically when the server starts in production. If that fails,
the reason is in the runtime log and the rest of the site keeps working.

## Deployment alternative: VPS with Nginx

These files are templates and have not been used yet:

- `backend/ecosystem.config.cjs`: PM2 process
- `backend/scripts/nginx/globalwayz.conf.example`: HTTPS, static frontend, API and WebSocket proxy
- `backend/scripts/backup-database.sh`: database backup with retention
- `.github/workflows/ci.yml`: lint, schema validation, tests and build
- `.github/workflows/deploy.yml`: manual placeholder that fails until it is configured

In production set `NODE_ENV=production`, `TRUST_PROXY=1`, `CORS_ORIGINS=https://<domain>` and a
`STORAGE_ROOT` outside the repository.
