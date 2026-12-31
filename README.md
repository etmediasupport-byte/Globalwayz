# Globalwayz

Visa Application Management Platform. One React application serves the public website and all four
dashboards (Super Admin, Staff, Travel Partner, Customer), backed by one Express API.

**Status:** the public home page, Apostille Management, the accounts of staff and customers, and online
applications for document services are in place. Travel partners and visa features are not built yet.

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
- **Inheritance:** hero, prices, processing times, documents, form fields, sections, steps, FAQs
  and SEO can each be set for the service, an origin, a destination, or both together. The
  most specific level wins, and a destination beats an origin. The rules are in
  `legalization.places.js`, with a small copy for forms in `frontend/src/utils/places.js`.
- Heroes are merged part by part and processing times by option. Everything else is replaced as a whole.
- Pages: `/legalization/<service>/<destination>/<country>/<state>/<city>` (the places after the
  destination are optional), `/destinations/<country>` and `/issued-in/<state>/<city>`.

- **Country cards** at `/legalization` show every destination of a combination that customers can see.
  The photo, flag, name and position come from **Countries**. The price is the lowest total for one
  document, and the time is the one that belongs to that price (`getDestinations` in
  `legalization.pricing.js`). Without a fixed price the card says "On request".

#### FAQs, process steps, required documents and reviews

Each has its own page in the menu, with search, filters, bulk actions, "Change order" and "Preview".

- **Where questions, steps and documents are shown:** everywhere, or limited to a category or a
  service, and to a place. The closest level that has active records replaces all others: service,
  then category (the nearest one first), then place, then general (`pickForPage` in
  `legalization.places.js`). "Copy to…" adds inactive copies for other services or places.
- **Answers** come from the text editor and are cleaned like the texts of the page builder.
- **Sample documents** are public files in `STORAGE_ROOT/public-images`. Never upload the document of a
  real customer.
- **Reviews** are public only while they are approved (`status`). There are two kinds:
  - A customer writes one with the secret link of a completed application, at `/review#<secret>`. The
    link is made on the application, or emailed when the "Application completed" email is on. It works
    once and for 90 days, and only its hash is stored. Nobody can change what the customer wrote. Only
    these are called "Verified customer".
  - An imported review needs its source and a note about the permission before it can be approved. The
    website shows "From <source>", never "verified". The checkbox about the original is internal.
- A service page shows the reviews of the service, those for the same place first; the page of a place
  those of the place. Without any, both show reviews that are about no service and no place. Each review
  says what it is about.
- Sections without published records are left out of the page.

#### Prices and processing times

`legalization.pricing.js` is the only place where prices are worked out. The browser sends choices and
shows the answer; amounts in a request are ignored.

- **Processing options** (Normal, Express, …) are shared by all services. `legalization_processing_times`
  changes the time, charge or availability of one for a service or place.
- **Pricing rules** (`legalization_prices`) belong to a service, and optionally to a destination, issuing
  place, processing option, number of documents and period. Days follow Indian time.
- **Priority:** destination, then issuing state, issuing country and processing option. Two published
  rules for the same choices may not overlap in documents and days. This is checked in the
  transaction that saves them, while the service is locked (`withoutConflict` in the repository).
- **Charges** are per document, per application or, for translations, per page. A processing or
  translation fee in a rule replaces the standard charge of that option.
- **Order:** charges, minus discounts, plus taxes on the taxable charges. Everything is calculated in
  hundredths with BigInt (`utils/money.js`), so only currencies with two decimals are supported.
- **Custom quote:** used when the rule says so, no rule fits, the rule has no charge above zero, or its
  charges are in different currencies. Customers never see a price of zero.
- **Simulator:** compares the published rules with the drafts, for any day, and says why each rule is
  or is not used.
- **Saved prices:** quotes and applications keep the breakdown in `quote` and a copy of
  the rule and options in `pricing_snapshot`. An application made from a request keeps its price while
  the choices stay the same.

#### Dropdowns and master data

Everything customers choose from is managed under **Dropdowns and Master Data**: visa categories,
processing types, translation options, and groups of options such as application purposes, document
types, translation requirements, delivery methods and languages. Admins can add their own groups and
use them in dropdown fields of the Application Form Builder.

- **Options** have a name, an internal value, a description, a position, limits and an extra charge.
  The value is made from the name when it is left empty, and renaming does not change it.
- **Limits:** without any, an option is offered everywhere. An option limited to services,
  destinations or issuing states appears only after a matching choice was made.
- **Dependencies:** an option can also wait for options of other groups. The rules are in
  `legalization.options.js`, and in `frontend/src/utils/options.js` so that forms react at once. Change
  both together. The server checks every choice again.
- **Empty dropdowns** are not asked. The standard groups start without options, so their questions
  appear once options are added.
- **Extra charges** become `ADDITIONAL` lines of the price. A question with such an option is always
  asked in the calculator, and cannot be changed after the quote.
- **History:** `answers` keeps the name and value of each chosen option, and `labels` the names of the
  visa category, processing type and translation. Renaming, deactivating or changing an option later
  does not alter saved quotes and applications. A saved choice stays allowed until it is changed.
- **Deleting:** standard groups cannot be archived, because the website needs them. A service, place
  or option cannot be deleted while other options are limited to it.

#### Quote calculator

`QuoteCalculator.jsx` ("Get Instant Quote and Timeline") is in the hero of every service, combination,
country, state and city page, unless its hero section has the calculator turned off. It starts with
the service and places of the page. Services, places, speeds, visa categories and translations come
from the API, and so do application fields with "Also ask this in the quote calculator" ticked.

- **Calculate Cost** posts to `/legalization/quotes`. The server checks everything, works out the
  price and saves it as an enquiry of kind `QUOTE`. Calculating again changes the same quote until
  staff start working with it.
- **Reference:** people see a random reference such as `GWQ-7K4M-2XQP`. It gives no access.
- **Token:** the customer continues at `/apply#<token>`, with 32 random bytes as the token. The part
  after `#` is never sent to a server, and the API takes the token only in request bodies, so it does
  not end up in logs. Only its SHA-256 is saved (`token_hash`). It works for 30 days, and shows no
  details once it was used. Never put customer details in an address.
- **Continue Application** opens `ApplyPage.jsx`, filled in from the quote. The application keeps the
  quoted price. The questions come from the closest form template, or without one from the application
  fields. Files are only collected by form templates.
- **Phone numbers** need a country code and are saved as `+919876543210`.
- **Limits:** 40 calculations and applications per hour for each IP address (`rateLimiter.js`).

#### Application form templates

**Application Form Builder → Forms** makes the application form that customers fill in after their
quote. A template replaces the "Application fields" there. Those stay in use for the quote calculator,
and for services without a template.

- **Which form is used:** a template can be assigned to a service, destination, issuing country or
  state, or a combination. The service counts most, then the closest place (`forms.published.js`). Two
  templates cannot have the same place. Assignments apply at once, without publishing.
- **Drafts and versions:** the builder saves the draft by itself. Publishing checks that it is complete
  and adds a `LegalizationFormVersion`, which never changes afterwards. An application points to the
  version it was filled in with, and `formAnswers` also keeps each label and chosen text. A template
  that was used can be archived but not deleted.
- **Changed while someone fills it in:** the earlier version is accepted for one more day.
- **Rules:** which fields are shown and which values are allowed is in `forms.rules.js`. The copy in
  `frontend/src/utils/formRules.js` must be identical, and a test compares them. The server checks
  every answer, and ignores those of hidden fields. Conditions can only use earlier fields.
- **Price:** an option with an extra charge changes the price at once. When the quote already asked for
  it, the form leaves the question out.
- **Steps** can be turned off, or used for some services only. That is how the optional document upload
  works: the default form has a "Documents" step that is turned off.
- **Default form:** "Standard application" is made by the migration `add_application_drafts`, from
  `forms.defaults.js`, which new forms also start with. It is published unless there were questions of
  your own that only the application form asked, or another form for every service. Then it is a draft.
- **Renderer:** `components/formRenderer/FormRenderer.jsx` draws any prepared form, for customers, the
  preview and staff.
- **Files** are checked by their contents and saved in `STORAGE_ROOT/private/applications` under random
  names. Only signed-in staff can download them. Files that were never sent are deleted 7 days
  after the upload, and those of customers not before their quote ends.
  Include this folder in backups.
- **Limits:** 200 steps, 500 fields and `MAX_UPLOAD_MB` for each file.

#### The application of a customer

Starts from a quote: **Calculate Cost → Continue Application** opens `/apply#<secret>`. Without the
secret, `/apply` shows the calculator. The code is in
`quotes.service.js` and `frontend/src/pages/public/legalization`.

- **Two fields are no questions:** `ORDER` changes the service and choices of the quote, and `REVIEW`
  shows everything with the price before it is sent. Each can be used once, `REVIEW` in the last step.
- **Drafts** are saved with the quote on the server, not in the browser, and only the secret link opens
  them. `POST /quotes/draft` saves, and also checks one step when the customer presses Next. Drafts are
  deleted when the application is sent or the link ends after 30 days.
- **Changed choices** (`POST /quotes/choices`) are priced again. Without a change the price of the
  quote stays.
- **Sending** (`POST /quotes/submit`) names the price the customer saw. A different one is refused with
  `PRICE_CHANGED`. Each quote can become one application only, so sending again returns the same reference.
- **Emails:** `APPLICATION_CREATED` to the customer and `APPLICATION_TEAM` to your team, when they are
  turned on in Notification Settings.

#### Enquiries, quotations and applications

**Apostille Management → Applications and Enquiries** lists everything customers send. The code calls an
enquiry or application a *case* (`cases.*.js`), because both have a status, a history and messages.

- **Statuses** are managed on their own tab. The 13 standard ones can be renamed, reordered and turned
  off, but not archived, because the website sets some of them itself: *Enquiry Received*,
  *Quotation Generated*, *Application Submitted*, *Documents Awaited* and *Documents Received*. Your own can be added. The
  *stage* of a status decides its colour and rules: only *Completed* allows reviews, and *Closed* ends
  messages from the customer.
- **Prices** are revised with a reason, which the customer sees with the old and new price. A revised
  price stays until somebody changes it again or changes a choice that affects the price.
- **Documents** can be requested in an application. The customer uploads them on the tracking page.
- **History:** every action is saved in `legalization_events` with its time and person, also downloads
  and exports. Nothing in the API changes or deletes these. The *Audit trail* tab shows all of them.
- **CSV export** contains what the filters match. Only Super Admins can export.
- **Tracking:** customers follow their cases at `/track` or, with an account, on their dashboard. A
  reference number opens nothing. They first prove that they own the email address with a code of six
  digits, which works for 10 minutes. This sets an HTTP-only cookie for 2 hours that only works for
  tracking (`tracking.*.js`). Phone numbers cannot be verified, because no SMS provider is connected.
- **Accounts:** `/register` uses the same kind of code. It also replaces a forgotten password of a
  customer, but never the password of your team.
- **Emails:** codes are always sent once SMTP is set up; without it nobody can use tracking or register.
  Messages, document requests and new prices are emailed by default. Emails about status changes are off
  until you turn on "Application updated" under Notifications.

#### Page builder

Builds the page of every service, country, state, city and combination from sections. Open it from
those lists, or from Page Content Management. The code is in `backend/src/modules/cms` and
`frontend/src/pages/admin/legalization/pageEditor`.

- **Sections:** 16 types, in any number and order. A new type needs a schema in `cms.sections.js`, a
  description in `constants/sectionTypes.js` and an entry in `components/sections/registry.js`.
- **Website:** `SectionRenderer.jsx` draws every page. Hidden and empty sections are left out
  completely.
- **Standard pages:** one for services, and one for countries, states and cities. Customers see them
  wherever no page was published, and `STANDARD_PAGE` from `cms.sections.js` until they are published
  themselves. The migration adds both as drafts, so check their texts and publish them. “How it works”
  and “Benefits” sections without entries on any other page show the entries of the standard page.
- **Managed content:** sections such as documents, prices and questions can show the records managed
  elsewhere for the service and place, followed by their own entries.
- **States:** an unknown address gets `NOT_FOUND`, and a service, place or combination that is not
  offered now `PAGE_UNAVAILABLE`. The production server answers both with status 404.
- **Search engines:** the production server adds the title, description and canonical address to each
  page and serves `/sitemap.xml` and `/robots.txt`. Their addresses start with the first `CORS_ORIGINS`
  entry. `StructuredData.jsx` adds the breadcrumbs and questions.
- **Backgrounds:** use `text-primary`, `text-muted` and `text-background` inside sections. The
  `on-dark` and `on-light` classes in `index.css` change what these mean.
- **Preview:** `/page-preview` draws the draft with the same components, for admins only. It sends no
  enquiries.
- **Storage:** `cms_pages` keeps the draft and the published sections as JSON, with formatted texts as
  TipTap JSON and HTML. `cms_page_revisions` is the history: the newest 100 versions, and every published one.
- **Safety:** the text editor (TipTap) sends only JSON. `cms.document.js` accepts the nodes, marks and values it
  knows and makes the HTML itself; `cms.sanitize.js` then applies a strict allowlist. Never store or
  show HTML that did not pass both. To add an editor feature, change `extensions.js` and both files.
- **Inheritance:** customers see the published page of the closest place, using the same order as the
  other content, with the issuing city as an extra level. A city without a page shows its state's.
- **Saving:** drafts save themselves. Every save names the version it changed, so two people cannot
  overwrite each other unnoticed.
- **Word import:** `.docx` up to 10 MB, converted with Mammoth.js. It leaves out colours and sizes, so
  `cms.import.js` adds them. Page headers and footers, text boxes, columns and fonts are not kept.
- **Images:** JPEG, PNG or WebP up to 5 MB, stored with the other website images. Images on other
  websites are not accepted. Unused images are not deleted, because old versions may need them.
- **Styles:** `frontend/src/assets/styles/richContent.css` is shared by the website and the editor.

Emails need `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`.
Without them nothing is sent. Each email is also off until it is activated in Notification Settings.

### Website menus

The admin arranges the menus under **Navigation Management** (`/admin/navigation`). The code is in
`backend/src/modules/navigation`, `frontend/src/layouts/siteMenu` and
`frontend/src/pages/admin/navigation`.

- **Menus** are one tree, saved as a whole in `site_navigation`. Until the first save, the website uses
  `navigation.defaults.js`. Two admins cannot overwrite each other: the second one gets `CONFLICT`.
- **Items** are custom links, groups, single records, or lists that fill themselves: services by
  category or type, countries and states. A new category gets its own column without any work.
- `GET /navigation` returns only what is active, published and has `showInNav`, with the address made
  from the current slug. Empty lists are left out. A hidden category also hides its subcategories there.
- **Services and places in the menus** sets `showInNav`, `navLabel` and the order of the records. The
  first two are also in the form of each record.
- Top-level items are in the main menu or the top bar, and can be repeated in the footer. The top bar
  takes single links only. If the menus cannot be loaded, `fallbackMenu.js` keeps the visa links.

### Permissions

`backend/src/constants/permissions.js` maps roles to permissions, and `requirePermissions` checks them.
Super Admins can do everything. Staff can read the catalogue, and work on the enquiries and
applications that a Super Admin assigned to them. They cannot assign, export or see the audit trail.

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

Add `ADMIN_ROLE=STAFF` for a staff account, which signs in at `/login`.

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
