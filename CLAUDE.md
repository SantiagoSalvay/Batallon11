# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Institutional site for Batallón 11 General José María Paz (Exploradores Argentinos de Don Bosco). A pnpm workspace with two packages: `client/` (React + Vite public site and admin panel) and `server/` (Express + Prisma API), plus `shared/` (stage data used by both). Content is in Spanish; Prisma models use Spanish column names (`@map`) with English field names.

## Commands

Run from the repo root unless noted.

```bash
pnpm install                 # install everything (workspace)
pnpm dev                     # server + client together
pnpm dev:server              # API only (nodemon, port 4000)
pnpm dev:client              # Vite only (port 5173)
pnpm build                   # production build of client
pnpm start                   # run server in production mode

pnpm build:amplify           # client build + .amplify/ bundle (what Amplify runs)

pnpm prisma:migrate          # dev migration (server/prisma, local database only)
pnpm prisma:generate
pnpm prisma:seed
pnpm prisma:studio
```

Tests and lint are per-package (run with `--filter` from root, or `cd` into the package):

```bash
pnpm --filter batallon11-server test          # vitest run (server)
pnpm --filter batallon11-client test          # vitest run (client, jsdom)
pnpm --filter batallon11-client lint          # eslint, zero warnings allowed

# single test file
pnpm --filter batallon11-server exec vitest run middleware/csrf.test.js
pnpm --filter batallon11-client exec vitest run src/lib/safeText.test.js
```

Both packages use Vitest; test files live next to the code they test (`*.test.js`), not in a separate `__tests__` tree.

Env files: `server/.env` and `client/.env` (see README for the keys). `server/config/validateEnv.js` fails fast at boot if required vars are missing.

### Deployment (AWS Amplify Gen3)

Pushing `main` deploys the `production` environment; every other branch deploys `preview`. `amplify.jsonc` defines the build, and `server/server.js` serves `/api` and `/media` while the client build goes out as static files.

- **Database**: Amplify's PostgreSQL. `server/config/prisma.js` connects with an IAM token when `AMPLIFY_DATABASE_HOST` exists and with `DATABASE_URL` otherwise. Prisma 7 always goes through the `pg` adapter; the CLI reads its URLs from `server/prisma.config.js`.
- **Migrations**: production only reads `migrations/<YYYYMMDDHHMMSS>_<name>.sql` at the repo root, applied once each before the build. A schema change needs `schema.prisma` plus a new file there; never edit an applied one. `server/prisma/migrations/` is local history and has drifted from the schema.
- **Users**: there is no user screen. `server/lib/syncUsers.js` creates and updates the admin, the coordinators and the uniforms manager (`COORD_UNIFORMES_PASSWORD`) at boot from `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `COORD_*_PASSWORD`, ignoring weak passwords. To rotate one, change the secret and redeploy; that user's sessions are closed.
- **Limits**: all environment variables together must stay under 4 KB, requests under 6 MB (`client/src/lib/shrinkImage.js` shrinks photos before upload), and only `/tmp` is writable.
- **CDN cache**: public lists are cached for 10 s (`PUBLIC_LISTS` in `server.js`). `services/api.js` adds `?t=` under `/admin` so the panel skips that cache.
- **Domain**: `client/vite.config.js` resolves the site URL (`VITE_SITE_URL`, else `AMPLIFY_APP_URL`) and generates `sitemap.xml` and `robots.txt` from it.
- **SEO**: `client/src/lib/seoPages.js` holds the title, description and JSON-LD of every public page. The build writes one HTML file per page from it and `scripts/amplify-manifest.mjs` routes to them; every other path gets `app.html` (noindex). A new public route must be added to `PAGES`.

## Architecture

### Auth is capability/token-gated, not a login form

The login form lives at `/iniciar-sesion` (the old `/p` only redirects). It is public: `client/src/components/Navbar.jsx` links to it, and `Ctrl+Shift+L` or tapping the footer emblem on mobile (`Footer.jsx`) also open it. It shares `AccessLayout.jsx` with `/registro`: the layout stays mounted and picks the form itself, so the photo can cross sides; change the photo in its `FOTO` constant. Both pages are noindex. What guards the panel is email + password (bcrypt, with a dummy hash and uniform delays so a missing user and a wrong password are indistinguishable), optional TOTP, and per-email rate limiting plus slow-down on `POST /api/auth/login`. An earlier **gate token** layer was removed: `POST /api/auth/gate` minted valid tokens for anonymous callers, so it was theatre rather than a second factor. The `DesafioAccesoAdmin` model still exists in `schema.prisma` but nothing reads or writes it; dropping the table needs a migration. Sessions are short-lived JWT **access tokens** in an httpOnly cookie plus a rotating **refresh token** persisted in `SesionRefresco` (hash only, never raw), with revocation via `JtiAccesoRevocado`. TOTP (`otplib`) with backup codes (`CodigoRespaldoTotp`) is supported per user. When touching auth, read `server/controllers/authController.js`, `server/middleware/auth.js`, `server/utils/tokens.js`, `server/utils/accessCallback.js`, and `server/config/cookies.js` together — the pieces are split deliberately (token minting, cookie config, revocation check, CSRF) and changes usually need to stay consistent across all of them.

CSRF: all mutating `/api` routes require a CSRF token (`server/middleware/csrf.js`) except the auth bootstrap endpoints (`refresh`, `prepare` — see the anchored regexes in `server.js` and `csrf.js`, kept in sync and covered by `middleware/csrf.test.js`).

### Sign-in callback

Opening `/iniciar-sesion` or `/registro` asks `POST /api/auth/callback` for a random identifier and keeps it in the URL as `?callback=` (`client/src/lib/useAccessCallback.js`). The server stores it with the page to return to in `b11_callback` (`utils/sealedCookie.js`: encrypted, httpOnly, Strict, 30 min).

- **Destination**: `utils/accessCallback.js` has a fixed list of internal paths and the roles that may open each one, exact pathname only. Anything else falls back to the role's home. A new panel or family route must be added there, with the same roles as `RoleRoute`.
- **Use**: login and register check it before looking at the account and answer the same 409 `CALLBACK_INVALID` to everyone; the client then asks for another one and retries once. It works once: it is consumed in `JtiAccesoRevocado` (`acceso:<id>`) before the session starts. A wrong password or TOTP does not consume it.
- It is not a second factor and grants nothing. Never log or audit it.

### Public IDs

`Usuario`, `Integrante`, `Publicacion`, `ImagenGaleria`, `ImagenGaleriaEtapa` and `Evento` have a random `publicId` (UUID, filled by the database). The numeric `id` is internal and never leaves the server: no response, error or URL carries it, only audit entries do.

- API fields keep their names (`id`, `ids`, `userId`, `familyId`) but hold the UUID. The client treats them as opaque text: no `Number()`, no sorting by id.
- Route params use `router.param('id', publicIdParam('<404 message>'))` (`utils/publicId.js`), so an old number or bad text is a 404 without touching the database. Ids in the body are checked with `isPublicId`.
- An unguessable id is not a permission: role, family and stage go in the `where` next to `publicId`.
- The JWT's `sub` is the `publicId`. `req.user` has both `id` (internal, for relations) and `publicId`.
- Tests use `publicIdOf` and `numericIds` from `server/testing/publicIds.js`; `numericIds(body)` must be `[]`.

### Public registration (personal data, including minors)

`POST /api/auth/register` creates a `MEMBER` account plus a 1-1 `DatosRegistrado` row (cascade delete, RLS on). The account always belongs to someone aged 18 or over. It answers the same 201 whether or not the email already exists; keep it that way. Personal data never goes in `/login`, `/refresh`, `/me`, audit entries, URLs or logs: `errorHandler.js` strips Prisma and JSON-parser errors, and Prisma's `error` log level stays off because it prints query arguments.

Accounts of minors created before families existed are kept: their `guardianName`, `guardianPhone` and photo columns in `DatosRegistrado` are no longer written, they cannot add people or edit their data, and the admin sees them flagged (`needsReview`).

**`TOTP_ENCRYPTION_KEY`** encrypts DNIs, DNI photos, health records and TOTP secrets, and keys the DNI hash (`utils/dniHash.js`). Losing or changing it makes stored DNIs and health records unrecoverable and stops duplicate detection from matching older rows.

### Families, health and attendance

- **Model**: an account (`Usuario` + `DatosRegistrado`) has up to 10 `Integrante` rows, its children and optionally the holder (`titularId = userId`). `FichaSalud` is 1-1 with one encrypted JSON blob and its own consent; withdrawing the consent deletes the row. Photo consent is per person.
- **Stage**: the server assigns it from the age (`stageForAge`, ages in `shared/stagesData.json`) and only an ADMIN changes it. `null` means "Sin etapa". Nobody enters Soles by age, and being in Soles grants no access: the role is still `MEMBER`. Birthdays never move anyone; the panel only suggests it.
- **Deactivating** (`deactivatedAt`) hides a person from lists and keeps their data, health record included; the family can still withdraw the health and photo consents. Only an ADMIN deletes for good (cascade).
- **Attendance**: a `ListaAsistencia` row exists only if attendance was taken that Saturday, which is what separates "absent" from "not taken". `version` makes the second of two concurrent saves answer 409. Saturdays and ages use the Córdoba date (`utils/age.js`).

| Routes | Who |
| --- | --- |
| `/api/family/*` | `MEMBER`, own family only, always from `req.user.id` |
| `/api/children` search, detail, print | `COORDINATOR` (own stage, active and approved people) and `ADMIN` |
| `/api/children` stage, deactivate, delete | `ADMIN` |
| `/api/attendance` | `COORDINATOR` (own stage) and `ADMIN` |
| `/api/identity/*` | `MEMBER`, own account |
| `/api/verifications/*`, `/api/sheet` | `ADMIN` |
| `/api/members/*` (accounts) | `ADMIN`; delete only touches `MEMBER` accounts |
| `GET /api/uniforms` | `MEMBER` |
| `/api/uniforms/settings` | `UNIFORMS` and `ADMIN` |

`EDITOR` gets none of these, and `UNIFORMS` only its settings. Another family's or stage's person answers 404, same as a missing one. Coordinators see DNI, contacts and health but never the address. Lists carry no DNI or health detail; the DNI travels only in the detail and in the print list. Searches are POST so names stay out of URLs. Two accounts with the same DNI are flagged to the ADMIN only, never to the families. On the client: `/mi-familia` (`MemberRoute`), `/admin/registrados`, `/admin/chicos` and `/admin/asistencia`.

`/mi-familia` has four sections inside `layouts/FamilyLayout.jsx`: the people (index, `FamilyPage`), `mis-datos`, `uniformes` and `campamentos` (`pages/family/`). The layout loads the family once and shares it, the notices and the open form with every section through the `Outlet` context.

### Identity check (adult's DNI)

- Before adding people the adult uploads a photo of their own DNI or chooses to show it in person (`VerificacionIdentidad`: `FALTA`, `EN_REVISION`, `VERIFICADA`, `OTRA_FOTO`). Never ask for a child's DNI photo.
- `Integrante.approvedAt` is set when an ADMIN verifies the account (`/api/verifications`, `/admin/verificar`). Coordinators, attendance, the print list and the sheet only see approved people. Changing the adult's name, DNI or birth date resets the check (`resetIdentity`), but approved people stay, except that changing a person's DNI (child or adult) while the account is not verified clears that person's `approvedAt` until it is.
- The photo is encrypted in its own table (`FotoDni`), never in the bucket, and is deleted in the same transaction as the decision, or after 30 days by the cleanup job. Only an ADMIN can see it.
- `utils/dniCode.js` reads the barcode in the server (`zxing-wasm`, with the local `.wasm`) and only stores the result and which fields differ. It never decides. Nothing read from the code goes to logs.

### Uniforms

`AjustesUniformes` is a single row (id 1): `enabled` and a plain text of up to 1000 characters. No row means disabled. `GET /api/uniforms` gives families the text only when enabled, so the draft never leaks. The `UNIFORMS` user edits it in `/admin/uniformes`, the only panel page it can open. Audit entries (`uniforms.update`) never include the text.

### Google Sheet

One-way copy of the database into the owner's sheet, off unless `GOOGLE_SHEET_ID`, `GOOGLE_SHEETS_EMAIL` and `GOOGLE_SHEETS_KEY` are set (production only; never write the ID in the repo). Changes call `markSheets` inside their transaction and `await flushSheets()` after it: it never throws, takes 4 s at most, and what fails stays pending (`HojaPlanilla`) until the next change, the daily cleanup or an ADMIN opening the panel home (`SheetCard` syncs by itself). Sheets are rewritten whole, and family text always goes as `stringValue`. No address, email, health detail, photos or verification data. A new column means updating `/privacidad` and the inventory. See `utils/sheets.js` and `docs/guia-planilla.md`.

### Google sign-in

Optional, `MEMBER` only, and server-side (Authorization Code with state, nonce and PKCE): no Google script, no CSP change, no contact with Google until the button is tapped, and tokens are never stored. The button shows only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. People are matched by `Usuario.googleSub`, never by email; an existing account must link Google from `/mi-familia/mis-datos`. Session cookies are `SameSite=Strict`, so the round trip uses its own encrypted Lax cookie, `b11_google` (10 min), which also carries the sign-in callback's destination. A new person gets an account and a session right away, with no `DatosRegistrado`: `GET /api/family` answers `needsData`, and `POST /api/family/account` saves the adult's data and consent before the first child. The panel does not list those accounts, and the cleanup job deletes them after 30 days without data. See `server/controllers/googleController.js` and `docs/guia-google.md`.

### Legal pages, cookies and consent

- `shared/legal.json` is the only source for the owner's legal data and the texts' `version`. `registroAbierto: false` keeps registration closed: `/registro` says "Próximamente", the API answers 403, and `/privacidad`, `/terminos` and `/imagenes` are not published. Set it to `true` only once the owner's data is complete. When it is `true`, every client build (preview too) fails while a `[COMPLETAR` marker remains; `LEGAL_DATOS_DE_PRUEBA=1` fills them with visible test text. Set it only for local tests and the audit workflow, never in Amplify.
- The four texts live in `client/src/legal/*.json` and `LegalPage.jsx` renders them. They describe what the code really does: if you change what is collected, stored, logged or loaded from third parties, update the texts, `client/src/lib/cookies.js` and `docs/legal/inventario.md`, and bump `version`. Never write that the site complies with the law; `docs/legal/pendientes.md` lists what a lawyer must review. `docs/manual/` is the guide for the owner and coordinators: update it when a button or step changes.
- Nothing may contact Google before the visitor accepts "Contenido externo" (`CookieConsentContext`), except the sign-in button when tapped. Fonts are self-hosted. Bump `CHOICE_VERSION` in `lib/cookieChoice.js` to ask everyone again.
- The server sets the consent version, date and who consented, and ignores what the client sends. Health and photo consents are separate, optional and withdrawable by the family in `/mi-familia`; for older accounts an ADMIN records the photo withdrawal from the member's card.

### Roles and stage scoping

Five roles (`ADMIN`, `EDITOR`, `COORDINATOR`, `UNIFORMS`, `MEMBER`) on `Usuario.role`. `MEMBER` must never reach the panel: on the server `authRequired` alone is not enough for a panel route, always add `requireRole`; on the client `isStaff` (`lib/roles.js`) decides. `COORDINATOR` accounts are pinned to one stage via `Usuario.stageSlug`; `requireStageScope` (`server/middleware/auth.js`) auto-fills or validates `stageSlug` on requests so a coordinator can only ever touch their own stage's content. On the client, `RoleRoute` gates admin pages by role and `Dashboard` shows coordinators their stage's home instead of the general one. `UNIFORMS` has no dashboard: `panelHome` (`lib/roles.js`) sends it to `/admin/uniformes`.

### Stages are static config, not a DB table

The 6 "etapas" (Horneros y Pichones, Caminantes y Chispistas, Pioneros y Fuegos, Rastreadores, Baqueanos, Soles) are fixed and defined in `shared/stagesData.json`, read by both sides:
- Server: `shared/stages.js` (`listStages`, `getStageBySlug`, `isValidStageSlug`) — also re-exported via `server/lib/stages.js`.
- Client: `client/src/lib/stages.js` + `client/src/lib/stageAssets.js` for per-stage images/colors.

Content that belongs to a stage (posts, gallery images) references the stage by `stageSlug` string, not a foreign key — there's no `Etapa` table. Adding/renaming a stage means editing `stagesData.json`, not running a migration.

### Content model: general vs. per-stage, twice

Posts and galleries each exist in two parallel flavors — general (`Publicacion`/`ImagenGaleria`, no stage) and per-stage (same shape + `stageSlug`, `ImagenGaleriaEtapa`). This is mirrored end-to-end: separate controllers (`postController.js` vs `stagePostController.js`, `galleryController.js` vs `stageGalleryController.js`), separate routes (`/api/posts` vs `/api/stage-posts`, `/api/gallery` vs `/api/stage-gallery`), and separate admin pages/routes on the client (`PostsAdmin` vs `StagePostsAdmin`, `GalleryAdmin` vs `StageGalleryAdmin`). When fixing a bug or adding a feature in one, check whether the sibling needs the same change.

### Images

Uploads go through `server/middleware/upload.js` (multer) → `server/middleware/processImage.js` (sharp: resize/optimize, strips metadata) → stored either on local disk (`server/uploads/`, served statically with a path-traversal guard in `server.js`) or, when `BUCKET_NAME` is set, a private S3 bucket (`server/utils/storage.js`) read back through `/media/<key>`. `ImagenPublicacion` keeps both the original and optimized path plus dimensions; `server/utils/imageRefs.js` reconciles orphaned references. In a route, `validateBody` and `requireExisting` go before `processUploadedImages`, so a rejected edit never leaves a stored photo.

### Security posture

This app is deliberately hardened (see `.github/workflows/security.yml` and the `security-review` skill) — helmet with a strict CSP, CORS allowlist (LAN IPs allowed only in dev, via `server/utils/lanUrls.js`), rate limiting + slow-down on `/api`, audit logging (`server/utils/auditLog.js`), encryption at rest for TOTP secrets, DNIs and health records (`server/utils/cryptoAtRest.js`), and a daily cleanup job for expired sessions/tokens (`server/jobs/cleanupExpiredRecords.js`). Preserve these properties when modifying auth, uploads, or CORS/CSP config — don't loosen them to "make something work" without flagging it.

### Client structure

React Router v6, two top-level layouts: `PublicLayout` (site) and `AdminLayout` (behind `ProtectedRoute`). `AuthContext` holds the session; `services/api.js` is the axios client (cookie-based, so no manual token attachment). `PageBackgroundContext` drives per-route background theming. `/mi-familia` lives in `PublicLayout` and is noindex. Public pages fetch general content on `/`, `/publicaciones`, `/galeria`, and per-stage content on `/etapas/:slug*`.

**Larger type**: many users are older adults on a phone, so `tailwind.config.js` makes the scale bigger than Tailwind's (`text-xs` 14 px, `text-sm` 16, `text-base` 18, `text-lg` 20). Do not go below 14 px (only the panel's bottom bar and mini buttons do) and keep touch targets at 48 px or more. Pages must also work with the browser's text at 200 %: the `letra:` variant applies when enlarged text no longer fits in two columns (it measures the nearest `.container-app` or `.mide-ancho`).
