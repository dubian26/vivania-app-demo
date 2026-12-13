# AGENTS.md

## Requirements Plan
- The product roadmap lives in `docs/plan/` (Spanish): `README.md` is the phase board and log, one file per phase (`fase-0-...` to `fase-5-...`), `decisiones.md` (decisions `D-xxx`) and `transversales.md` (`T-xx`).
- `docs/plan/` is the only source of requirements, design and tracking (D-021). Do not use OpenSpec or create spec folders elsewhere; a phase's detailed design goes in its phase file.
- Requirements are numbered `F<phase>-<n>`; reference them in commits and PRs.
- When work advances a requirement: update its status and evidence in the phase file, the counts in the README board, and add a line to the README log. New scope or business decisions go to `decisiones.md` first. Never delete requirements; mark them postponed or discarded with the reason.

## Repo Shape
- Root is not a single workspace package. Work inside `backend/` and `frontend/` separately.
- Both apps use `pnpm`, but each keeps its own lockfile and dependency graph.

## Backend
- Stack: NestJS 11 on Fastify, Prisma 7, PostgreSQL.
- Entry point is `backend/src/main.ts`; root module is `backend/src/infrastructure/api/app.module.ts`.
- Folder roles are real clean-architecture boundaries:
  - `src/application`: use cases, DTOs, validator abstractions
  - `src/domain`: entities, repository contracts, domain errors
  - `src/infrastructure`: Nest controllers/modules, Prisma repositories, zod validator implementations
  - `src/shared`: cross-cutting helpers, guards, filters, models
- Wiring is infrastructure-first: controllers live under `src/infrastructure/api/**`, and concrete repository/provider bindings happen in `repo.module.ts` and `util.module.ts`.

## Multitenancy (condominiums)
- The platform is multitenant: every business table hangs from `Condominiums` (copropiedad). Use a shared DB with a `condominiumId` column; repositories for tenant data take `condominiumId` explicitly.
- Two role scopes (`Roles.scope`): `PLATFORM` roles live on `Users.roleId` (e.g. `Webadmin` = platform admin); `CONDOMINIUM` roles (`Administrador` = condominium administrator, id `a0000000-...0003`, `Propietario`, `Residente`, and the assembly roles `Operador de mesa` and `Moderador`, ids `a0000000-...0006/07`) are granted per condominium through `Memberships` (one role per person and condominium).
- Voting rights and coefficients come from the person–unit link (`UnitResidents`, relation `OWNER`), never from the membership role (D-018): an owner who is `Operador de mesa` keeps their units. Linking an existing member to a unit keeps their role. The assembly roles only read units, assemblies (and rules, for `Moderador`) until Phase 3 adds their own permissions.
- `Users.roleId` is optional (nullable): only platform staff have a platform role. Residents and owners have `roleId = null` and get every permission from the membership of the active condominium. There is no default/"Cliente" role (removed in migration `20261205120000_optional_platform_role`). User create/update accept `roleId: null` and reject non-`PLATFORM` roles (`Role.NotPlatform`).
- Access is granted only by the administration (members dialog or unit residents → `UserInvitationService.findOrInvite`); nobody picks a condominium by themselves. Flows:
  - Invited first: the account is created pending (unverified, inactive) with an `ALTA_ADMIN` code; `/activar-cuenta` sets the password.
  - Invited, then signs up from `/signup`: `RegisterUserHandler` does not touch the pending account, only sends a `REGISTRO` code; `verify-email` applies the password sent with the code (`REGISTRO` and `ALTA_ADMIN`), so only the mailbox owner can claim it. Memberships are kept. Verified accounts → `User.AlreadyExists`.
  - Signs up without invitation: account without memberships; the dashboard shows `PendingMembershipCard`. When the administration later adds the email, `notifyAdded` emails them (add member / add resident, existing accounts only).
  - Google sign-in activates a pending account (Google proved the email).
- Inactive users cannot sign in: login/Google → `User.Inactive`; password recovery (resend + verify `RECUPERACION`) is refused for verified-but-inactive accounts (pending ones are still activated by proving the email). `JwtAuthGuard` and `/auth/refresh-token` re-read the user (`CondominiumAccessService.currentUser`): deactivated/deleted → 401 `Auth.UserInactive`, so open sessions end immediately; `request.user` carries the current platform role, not the one in the token.
- `UserRepository.findByEmail` is case-insensitive; new accounts store the email in lower case.
- The active condominium travels in the JWT (`UserInfo.condominiumId/condominiumName`). `JwtAuthGuard` re-validates it on every request via `CondominiumAccessService` (membership active + condominium active, or platform admin with `/copropiedades/acceso`) and stores effective permissions (platform role + membership role) and `condominiumId` in `ContextStorage`.
- In tenant-scoped handlers call `authService.requireCondominiumId()` before `authorizedTo(...)` (permissions depend on the membership role); it throws `Condominium.NotSelected`.
- Endpoints: `GET /auth/condominiums`, `POST /auth/switch-condominium` (re-issues cookies), `GET /permissions/me` (drives the menu), `/condominiums/*` (CRUD, `:id/members`, `current/rules`), `/units/*` (search, summary, import, residents, `mine`).
- Person–unit history (F1-08, D-019): links are never deleted. `PATCH /units/:id/residents/:residentId/end` (`{ endDate }`, past or future, not before `startDate`) ends a link; `UnitResidents` has no unique `(unitId, userId)` any more, so the same person can be linked again, and `AddResidentHandler` only rejects a second *current* link. "Current" = no `endDate` or `endDate >= today` (UTC day, `startOfToday()` in `domain/unit/unit-resident.ts`); unit listings, person search and `/units/mine` use current links only, `GET /units/:id/residents` returns history too. Ending a link does not touch the membership.
- Member inactivation (F0-10): the members dialog toggles `active` through `PUT /condominiums/:id/members/:membershipId`; an inactive membership keeps its role and units but blocks that condominium (D-011). Linking an inactive member to a unit reactivates them.
- "Mis unidades" (F1-14): `GET /units/mine` (permission `/mis-unidades/acceso`, granted to every condominium role and the platform admin) returns the condominium data, its rules, the active units with a current link to the user (no `endDate` or not yet passed) with the other people linked, and `ownedCoefficient`. Page `/mis-unidades` (menu Copropiedad). Login auto-selects the condominium when the user has exactly one membership.
- Assemblies (F2-01/F2-02, D-022): `Assemblies` table per condominium (`type`, `modality` = `IN_PERSON` only, `scheduledAt` timestamptz, `location`, `status`, `convenedAt`). Endpoints `GET /assemblies/search` (`status` filter, latest date first), `GET /assemblies/:id`, `POST /assemblies` (always `DRAFT`), `PUT /assemblies` (drafts only, `Assembly.NotDraft`) and `POST /assemblies/:id/convene` (DRAFT -> CONVENED). Date and time travel as `date` (`YYYY-MM-DD`) + `time` (`HH:mm`) in Colombia time (UTC-5, `toScheduledAt` in `application/assembly/assembly.schema.ts`, mirrored in `frontend/lib/assembly-schedule.ts`) and must be in the future (`Assembly.DateInPast`). Transitions live in `domain/assembly/assembly.ts` (`ASSEMBLY_TRANSITIONS`); Phase 3 adds the day-of-assembly ones. Permissions `/asambleas/acceso|nuevo|editar|convocar` (platform and condominium admin); `Operador de mesa` and `Moderador` only `acceso`. Page `/asambleas` (menu Copropiedad). The detail page shows `AssemblyRoadmap` (steps Preparación → Convocatoria → Registro → Deliberación → Cierre built from the status by `frontend/lib/assembly-roadmap.ts`: done/current/pending, SUSPENDED pauses Deliberación, FINISHED completes all, plus what happens now and the next step); keep it in sync when Phase 3 adds transitions.
- Agenda (F2-03/F2-04/F2-05, D-024): `AgendaItems` per assembly (`position`, `title`, `description`, `question` + `majority` `SIMPLE|QUALIFIED` when voted; options fixed YES/NO/ABSTAIN). Endpoints under `/assemblies/:id/agenda` (`agenda.controller.ts`): GET, POST, `PUT /order` (every id once), `POST /usual-items` (prepends the missing `USUAL_AGENDA_ITEMS` of `domain/assembly/agenda-item.ts`, mirrored in `frontend/mock-server/agenda-usual.ts`), `PUT|DELETE /:itemId`. Writes need `/asambleas/editar` and an editable agenda (`requireEditableAgenda`, `Assembly.agendaEditable`: until the first item finishes; today only FINISHED locks it, Phase 3 adds the first-item check; `Assembly.AgendaLocked`); delete renumbers. The qualified percent is read from the rules, not stored. Page `/asambleas/[id]` (detail + `AgendaEditor`).
- Convening (F2-06/F2-09, D-025): `ConveneAssemblyHandler` checks `ordinaryNoticeDays`/`extraordinaryNoticeDays` of the rules (Colombia calendar days, `noticeDaysUntil` in `domain/assembly/assembly-roll.ts`), rejects pending coefficients, then in one transaction sets CONVENED and freezes the roll (`AssemblyRollUnits` + `AssemblyRollOwners`, from `UnitRepository.listRollSources`). E-mails go after the commit through `ConvocationService` (batches of 5); each owner gets one `AssemblyNotices` row (SENT/FAILED, messageId, attempts). `EmailService.send` returns an `EmailReceipt`. Endpoints `GET /assemblies/:id/roll` (acceso), `GET /assemblies/:id/notices` and `POST /assemblies/:id/notices/resend` (convocar). The mock records every notice as SENT.
- Documents and proxies (F2-07/F2-08, D-026): private files behind `FileStorage` (`base/contracts/file-storage.ts`; `VercelBlobStorage` when `BLOB_READ_WRITE_TOKEN` is set, else `LocalFileStorage` under `FILE_STORAGE_DIR`, default `./storage`, git-ignored). Uploads are chunked (1 MB parts) through `/uploads` (`application/upload/`, table `Uploads`, `UploadStatus` UPLOADING -> COMPLETED -> USED): `readMultipart(req)` reads text fields then one part (max 2 MB), parts are stored under `condominiums/<cid>/uploads/<id>/parts/<start>` and joined into `.../file`; rules in `base/models/upload.ts` (PDF/JPG/PNG by magic bytes, 10 MB). Documents and proxies take JSON with `uploadKey` and call `UploadService.take(key)` (owner only, once). One file per command/query/handler under `application/assembly/`; controllers `assembly-document.controller.ts` and `assembly-proxy.controller.ts`. Frontend: `components/common/file-upload.tsx` (`FileUpload`), `hooks/use-chunked-upload.ts` (sending, pause via AbortController, resume via status) and `hooks/use-uploaded-file.ts` (single file for a form; cancels an unused key on unmount). Abandoned UPLOADING rows are not cleaned up yet. Proxies: grantor must be in the frozen roll, one PENDING/APPROVED per grantor, PENDING -> APPROVED/REJECTED by `editar`, `maxProxiesPerPerson` checked on approval by holder email or document, open only while CONVENED/REGISTRATION. Owner endpoints `POST|DELETE /assemblies/:id/proxies/mine` (no permission path; UI in "Mis asambleas", F2-11). The convocation e-mail lists the document titles. Frontend downloads go through `HttpClient` as a Blob (`lib/save-file.ts`) so the silent refresh still applies. The mock mirrors `/uploads` (`mock-server/handlers/uploads.ts`) and keeps files in Upstash Redis (base64 in 1 MB segments, `mock-server/files.ts`) or memory, so 10 MB also works on Vercel; handlers may return a `Response` for downloads.
- My assemblies and QR (F2-10/F2-11, D-027): `domain/assembly/attendee.ts` (`attendanceOf`) decides who takes part and who gets a QR (owner of the frozen roll without an APPROVED granted proxy, or holder of an APPROVED proxy; the desk in F3-01 must reuse it). `AttendeeQrService` (`application/assembly/attendee-qr.service.ts`) signs/verifies the pass: JWT, audience `vivania:assembly-qr`, claim `asm`, `sub` `user:<id>` or `doc:<document>`, key `QR_SECRET` or HMAC(JWT_SECRET), expires 7 days after `scheduledAt`. Endpoints in `my-assembly.controller.ts` (registered before `AssemblyController`): `GET /assemblies/mine`, `GET /assemblies/:id/mine`, `GET /assemblies/:id/mine/documents/:docId/file`, permission `/mis-asambleas/acceso` (every condominium role and Webadmin); non-participants get `Assembly.NotExists`. Approving a proxy e-mails the holder `FRONTEND_URL/asistencia/<token>` (public page, renders the QR with `qrcode`). Frontend pages `/mis-asambleas` and `/mis-asambleas/[id]` (`components/my-assemblies/`); `ProxyRegisterDialog` without `grantors` is the owner mode (`grantProxy`). The mock mirrors it in `mock-server/handlers/my-assemblies.ts` with a demo pass (`signAssemblyPass`, `typ: "assembly-qr"`).
- Legal frame: Colombia, Ley 675 de 2001. Unit coefficients are percentages (`Decimal(9,6)`); active units of a condominium must not exceed 100% (create/update/import reject overflow). Coefficient `0` is allowed (unit pending while the registry is built); `UnitSummary.pendingUnits` counts them and the summary card asks to use the recalculation.
- Coefficients by area (art. 27): `GET /units/coefficients/proposal` (preview) and `POST /units/coefficients/recalculate` (applies; recomputed server-side, needs `/unidades/editar` and an area on every active unit). Largest-remainder rounding in `domain/unit/coefficient-calculator.ts` (mirrored in `frontend/lib/coefficients.ts`) makes the sum exactly 100%. The unit form's "Sugerir" button suggests one unit's coefficient from the summary's active area.

## Backend Commands
- Install: `pnpm install` in `backend/`
- Dev server: `pnpm start:dev`
- Build: `pnpm build`
- Lint: `pnpm lint`
- Unit tests: `pnpm test`
- E2E tests: `pnpm test:e2e`

## Backend Gotchas
- `pnpm lint` runs ESLint with `--fix`, so it mutates files.
- App startup fails fast if `DATABASE_URL` is missing; Prisma is initialized in `PrismaDbContext`.
- `backend/docker-compose.local.yml` starts only Postgres. `backend/docker-compose.yml` starts Postgres plus the app container.
- Production container runs `npx prisma migrate deploy && npm start`, so migrations are part of container startup.
- Prisma migrations seed required data:
  - roles: `Webadmin` (created as `Administrador`; renamed with the condominium administrator, now `Administrador`, by `20261208120000_rename_admin_roles`, D-023; the old `Cliente` role is removed by a later migration). Old migrations match the platform role by the name `Administrador`: new ones must use `scope`/ids, never names.
  - admin user: `root@admin.com`
  - condominium roles with fixed ids (`a0000000-...0003` to `0007`) and demo condominiums `Los Almendros` (40 units) and `Torre Central` (16 units); `jose.salazar1@hotmail.com` administers Los Almendros and owns an office in Torre Central (shows the switcher).
- Auth is global by default through `APP_GUARD`; routes are private unless marked with `@Public()`.
- Current public endpoints are `POST /auth/login` and `POST /auth/register`.
- JWT auth accepts either `Authorization: Bearer ...` or the `accessToken` cookie.
- Global errors are shaped by `GlobalExceptionFilter`; preserve that response contract when adding failures.
- Hiding a menu entry is not access control: every private handler that reads or changes admin data must call `authService.authorizedTo('<path>/acceso')` (or the matching action path) itself. Server pages catch that rejection and render `AccessDeniedCard`.

## Backend Env
- Token expiry vars are `EXPIRE_ACCESS_TOKEN` and `EXPIRE_REFRESH_TOKEN`.
- Code defaults to `15m` and `2d` if those vars are absent.
- `PORT` defaults to `3000` in code; `docker-compose.yml` maps the containerized app to `3001`.

## Backend Tests
- `test/application/test-context.ts` builds a real `AuthService` over `ContextStorage` (`run({ permissions, condominiumId }, work)`) for handler tests.
- Unit tests use Jest with `rootDir: .`; place specs under `backend/test/**` mirroring the `backend/src/**` folder structure (e.g. `test/base/util/context-storage.spec.ts`). Tests import source via the `@/` alias (mapped in the jest config).
- E2E config is `backend/test/jest-e2e.json`. E2E tests (D-020) run the full `AppModule` (no overrides) against a real Postgres: they need `DATABASE_URL` pointing to a migrated database (`npx prisma migrate deploy`). In the cloud container: `sudo service postgresql start`, then create a database for the run.
- `test/e2e-fixtures.ts`: `createApp()` (Fastify + cookies, defaults `JWT_SECRET`/`JWT_EMISOR`), `Fixtures` (inserts condominiums, units, users with password `PASSWORD`, memberships and owner links with a unique suffix; `cleanup()` deletes them) and `cookieValue()`. Suites never depend on or change the seed.
- `test/tenant-isolation.e2e-spec.ts` covers F0-14 (cross-tenant reads/writes, switch without membership, token signed with another condominium, membership deactivated mid-session). Domain and permission errors answer 422 with their `code`; assert the code and that the other tenant's rows are unchanged.

## Frontend
- Frontend is a Next.js 16 app (App Router, React 19, Tailwind CSS 4) with shadcn-style UI on `@base-ui/react`.
- App Router entry points: root layout `frontend/app/layout.tsx`; routes live under `frontend/app/**`.
- `/` redirects to `/login`; the login landing page is `frontend/app/login/page.tsx`. Register lives at `/registrarse` (`frontend/app/registrarse/page.tsx`).
- Pages/layouts are Server Components; interactive forms (`login-form`, `register-form`) are Client Components (`"use client"`). A shared `AuthLayout` (`frontend/components/login/auth-layout.tsx`) is reused by the `login` and `registrarse` layouts.
- Data layer mirrors the reference architecture in `projects/demo-tienda-online-full`:
  - `frontend/lib/`: `FetchUtility` (fetch wrapper), `CustomError`, `constants.ts` (`API_URL`, `GOOGLE_CLIENT_ID`)
  - `frontend/models/`: `ErrorModel`, `UserInfoModel`, `RegisterUserModel`, `IdResult`, `VerifyUserResult`
  - `frontend/repositories/`: `UserRepository` — `authenticate`, `authenticateWithGoogle`, `register`, `verifyEmail`, `resendOtp`
  - `frontend/contexts/`: `AppProvider`/`useAppContext` (session + alert toasts via `sonner`)
  - `frontend/hooks/`: `useAsync` (loading + automatic error toast)
- Alert context API: `useAppContext()` exposes `showError(error)` and `showMessage(msg)`; call these instead of `toast` directly.
- The backend has no CORS and uses `sameSite: strict` cookies, so the frontend proxies `/api/*` to the backend via `rewrites()` in `frontend/next.config.ts` (target from `BACKEND_URL` in `.env.local`). Client code calls same-origin `/api/...`.
- `pnpm dev` runs on port `5173` (set in `package.json`), so it does not clash with the backend on `3000` or the containerized backend on `3001`.
- UI components live under `frontend/components/login`, `frontend/components/common` and `frontend/components/ui`; feature folders: `condominium/`, `units/`, `rules/`, `roles/`, `usuarios/`.
- Condominium-scoped pages (`/unidades`, `/reglamento`) catch `Condominium.NotSelected` and render `SelectCondominiumCard`; other failures render `AccessDeniedCard`. The sidebar `CondominiumSwitcher` calls `useSwitchCondominium` (switch + `router.refresh()`).
- Loading states: `/asambleas` uses skeletons (`components/assemblies/assemblies-skeleton.tsx`): its own `loading.tsx` for menu navigation and `PendingRegion pendingFallback={...}` for reloads after a filter or save (without `pendingFallback` the region dims the content under a spinner, as the other pages still do).
- PWA (F2-12, D-028): manifest in `app/manifest.ts`, icons in `public/icons/`, service worker `public/sw.js` registered by `components/pwa/pwa-setup.tsx` in production only (test with `pnpm build && pnpm start`). The worker caches only `/_next/static`, icons, `/offline.html` and the public pass `/asistencia/*`; never cache authenticated pages or `/api`. Bump `VERSION` in `sw.js` to drop old caches. Install state lives in `lib/pwa-install.ts` (`useInstallApp`): native prompt, iOS steps (`InstallAppDialog`), menu item in `NavUser` and `InstallAppBanner` in "Mis asambleas".
- The theme uses a green palette defined in `frontend/app/globals.css` (light/dark via `next-themes`).
- Registration: `POST /auth/register` (`{ email, password, firstName, lastName }`) → `IdResult`; user stays inactive until `POST /auth/verify-email` (`{ email, code, purpose }`), which performs an implicit login (sets cookies + returns `userInfo`). Resend OTP via `POST /auth/resend-otp`.
- Google sign-in: frontend uses `@react-oauth/google` (`GoogleProvider` wraps the app; `GoogleLogin` in both forms). Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local` to enable the Google button.
- Demo/mock mode (`NEXT_PUBLIC_DATA_MODE=mock`): the backend is emulated inside Next.js so the frontend can run alone (e.g. Vercel previews).
  - `next.config.ts` rewrites `/api/*` → `/mock-api/*` (route handler `frontend/app/mock-api/[...path]/route.ts`); on the server `HttpClient` calls `mock-server/router.ts` in-process instead of `fetch`.
  - Persistence (`mock-server/persistence.ts`): Vercel runs several emulator instances at once, each with its own memory, so in-memory data alone flips between copies. When `KV_REST_API_URL`/`KV_REST_API_TOKEN` (Vercel Marketplace Upstash) or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` are set, every request syncs the store from Upstash Redis (REST, no SDK) and every successful write saves a JSON snapshot plus a version counter. Requests of one instance run one at a time. Without those variables (local dev) the store stays in memory.
  - The Redis keys include `MOCK_SEED_VERSION` (`mock-server/seed.ts`): bump it whenever the seed changes, or deployments keep serving the old snapshot. Store shape changes also need a bump.
  - `frontend/mock-server/`: `router.ts` (route table, same paths as NestJS), `handlers/*`, `store.ts` (in-memory working copy; `exportDb`/`importDb` for snapshots), `seed.ts`, `token.ts` (stateless HMAC tokens in the same `accessToken`/`refreshToken` cookies), `errors.ts` (same `ErrorModel` codes/statuses as `GlobalExceptionFilter`).
  - Implemented so far: all `/auth/*` endpoints (incl. condominiums/switch), `/permissions/*` (catalog, me, role get/save, CRUD), `/roles/*` (list, search, CRUD), `/users` (search, create, `PATCH /users/:id`), `/condominiums/*`, `/units/*` (incl. `/units/mine`) and `/assemblies/*`. Tenant/permission checks live in `mock-server/access.ts`. Any other endpoint returns 404 `Mock.NotImplemented`, which makes a Server Component page crash with "This page couldn't load": add the mock handler together with any new page/repository method.
  - Seed logins (password `Admin*123`, OTP always `123456`): `root@admin.com` (Webadmin) and `jose.salazar1@hotmail.com` (no platform role). Demo-only users 4-19 in `mock-server/seed.ts` (not in the backend migrations): `laura.gomez4@gmail.com` (second platform admin), `carlos.ramirez5@gmail.com` (admin of Torre Central only), owners/residents/tenants linked to units, `isabella.torres16@gmail.com` (owner in both condominiums), `natalia.ortiz12@gmail.com` (`Moderador` in Los Almendros, owns 2-304), `diego.quintero17@hotmail.com` (`Operador de mesa` in Los Almendros, owns 1-502), `paula.jimenez18@gmail.com` (inactive) and `ricardo.lopez19@gmail.com` (pending activation).
  - When a backend endpoint changes or a repository gains a method, update the matching mock handler so the contract stays in sync.
- Commands in `frontend/`:
  - install: `pnpm install`
  - dev server: `pnpm dev`
  - build: `pnpm build`
  - lint: `pnpm lint`
  - typecheck: `pnpm typecheck`
  - tests: `pnpm test` (Vitest, `vitest.config.mts`)
- Frontend tests (F1-17, D-020) live in `frontend/test/`: `lib/` (pure helpers), `components/` (Testing Library over jsdom; mock repositories, `use-auth` and `route-transition` with `vi.mock`, and render through `renderWithApp` from `components/app-render.tsx`, which provides the alert context and returns the `showError`/`showMessage` spies) and `mock-server/` (demo emulator called in-process via `handleMockRequest`, `// @vitest-environment node`; `MOCK_LATENCY_MS=0` is set in the config). Base UI checkboxes are found with `getByRole("checkbox", { name })`, not `getByLabelText`.

## Style / Tooling
- Lines must not exceed 80 columns (imports and URLs excepted); ESLint `max-len` warns in both apps. Frontend: run Prettier (`printWidth: 80`). Backend has no Prettier dependency: wrap manually (or run Prettier with `--single-quote --no-semi --print-width 80`) and keep `) { }` for empty constructors.
- One operation per line: do not chain several transformations in one expression (e.g. `split(...).filter(...).pop()`, `trim().toLowerCase()`, nested ternaries, `await` inside arithmetic). Store each step in a named variable so it can be debugged step by step.
- Long Tailwind class lists go through `cn(...)`, one group of related classes per argument (base, then `sm:`/`lg:`/`dark:` variants), each line within 80 columns. Long UI texts go into module-level constants built with `+` concatenation.
- Backend ESLint enforces single quotes. Frontend Prettier uses double quotes (`singleQuote: false`) and no semicolons.
- Backend `.editorconfig` enforces 2 spaces, LF, and final newline.
