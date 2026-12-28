# Momentum architecture

Momentum is a browser-based React application that brings learning tracks, company interview practice, daily activity, and progress insights into one product. Guests can explore built-in content and keep work in their browser; signed-in users gain account-backed sync, personal tracks, and community features. Supabase provides identity and PostgreSQL, while Vercel serves the static application and serverless endpoints. This guide describes how the product's data, screens, and services work together.

## 1. System overview

```mermaid
flowchart LR
  visitor[Visitor] --> app["React 18 SPA (Vite build)"]
  source["Track text + company CSVs"] --> tools["Node data generators"]
  tools --> assets["Generated track + Practice JSON"]
  assets --> app
  app -->|Browser-local state| local["localStorage"]
  app -->|OAuth, password, session| auth[Supabase Auth]
  app -->|Authenticated queries and RPCs| data[Supabase Data API]
  data --> db["PostgreSQL: RLS, triggers, SQL functions"]
  app -->|Bearer token| api["Vercel functions: username search and sign-in"]
  api -->|User token or server-side service role| data
  app <--> sw["Service worker + IndexedDB outbox"]
```

| Component | Responsibility |
| --- | --- |
| React app | Screens, interaction state, client validation, feature data access |
| Generated content | Versioned learning-track JSON and company-question data served as app assets |
| Supabase Auth | Google OAuth, email/password, session restore |
| Supabase Data API | Authenticated queries and RPC calls (the only database boundary) |
| PostgreSQL | Owned records, RLS, triggers, curated cross-user SQL functions |
| Vercel static hosting | Built assets, SPA rewrites, cache headers |
| Vercel functions | User search and username sign-in |
| Browser storage | Local preferences, caches, local-only state, offline mutation outbox |
| Service worker | App-shell precache, offline navigation, push and sync hooks |

The browser never connects to PostgreSQL directly and only holds the Supabase URL and publishable key. The service-role key exists only in Vercel's server environment and is used by username sign-in.

## 2. Technology

| Layer | Choice |
| --- | --- |
| UI | React 18, JavaScript (ES modules), Tailwind CSS 3 plus shared and feature-specific CSS, Lucide icons |
| Build | Vite 5 (emits `manifest.json` for service-worker precaching) |
| Backend | Supabase (Auth, PostgREST, PostgreSQL) |
| Hosting | Vercel (static output in `dist/`, serverless functions in `api/`) |
| Quality | Vitest, Testing Library, react-test-renderer, ESLint, Prettier (with SQL plugin), GitHub Actions |
| Runtime | Node.js 22 or newer |

## 3. Repository layout

```text
api/                 Vercel functions: search, auth/username-login
docs/                Architecture, screenshots
public/              Manifest, service worker, icons, assetlinks
scripts/             Track conversion and LeetCode link tooling
source/              Editable track text and company-question source files
  company-problems/  Company/duration CSVs and resource-link CSVs
src/
  features/
    activity/        Heatmap, sleep/activity chart, summaries
    auth/            Sign-in, onboarding, session lifecycle
    company-problems/ Practice collection, custom additions, linked progress
    daily-log/       Day editor, Full Log, Trends, timers, persistence
    dashboard/       Guest and signed-in composition, navigation, tracker screen
    people/          Username search and public profiles
    problem-tracker/ Problem tree, filters, progress persistence
    profile/         Owner profile, metrics, backup, settings
    notifications/   Web Push subscription preferences
    sheets/          Built-in and uploaded tracks
    testing/         Test-mode sample-data tools
  pwa/               Launch, share, file, sync, push integration
  shared/            Reusable UI, Supabase client, caches, offline sync, utilities
  styles/            Tokens, layout, themes, responsive layers
supabase/migrations/ Ordered schema, policy, and function history
```

Feature behavior lives in `src/features/<feature>/`. Code moves to `src/shared/` only when more than one feature uses it. Shared shell styles load from `src/main.jsx`; screen-specific styles load with their lazy screens to keep unrelated route CSS out of the initial stylesheet.

## 4. Application composition

### 4.1 Startup and authentication

`main.jsx` mounts the app under `React.StrictMode` and an error boundary, loads shared shell styles, registers the production service worker, and starts route-based preloading. Feature styles are imported by their screen modules and load with the corresponding lazy chunks. `App.jsx` lazy-loads the unauthenticated product, sign-in, onboarding, and
authenticated composition. An unauthenticated visitor starts directly in the
product; the sign-in flow is entered when an account-only action is selected.

`useAuthentication` owns session restore, Google sign-in, email/password sign-in, username sign-in, sign-up, profile lookup, and sign-out:

```text
LOADING -> UNAUTHENTICATED
        -> ONBOARDING
        -> AUTHENTICATED
```

- A cached account (`momentum:account-cache`) lets the shell render while Supabase validates the session and refreshes the profile.
- Transient session or profile failures keep the signed-in state and offer retry.
- A confirmed missing session or explicit sign-out clears account-scoped Momentum caches and the account cache while preserving explicitly guest-scoped browser data.
- Account switches clear caches too. The offline outbox and built-in sync markers are kept, because outbox entries are user-scoped and must still sync.
- Email sign-up uses Supabase Auth directly and follows the project's email-confirmation setting. Username sign-in (`/api/auth/username-login`) resolves username to email server-side and returns a session only after password authentication succeeds.
- The shared feedback control is placed in the desktop shell and mobile header. It opens Gmail's web composer with the recipient and subject prefilled; feedback is not sent through an app API.

### 4.2 Routing

The app uses the History API and a `popstate` listener instead of a router library (`useAuthenticatedNavigation`). Vercel rewrites client paths to `index.html`.

| Path | Screen |
| --- | --- |
| `/` | Tracker |
| `/practice` | Company interview question collection |
| `/companies` | Compatibility alias for Practice |
| `/daily-log` | Daily Log, Full Log, Trends |
| `/people` | Username search |
| `/user/:username`, `/u/:username` | Public profile |
| `/profile` | Owner profile |
| `/profile/edit` | Name and username settings |
| `/api/search?q=` | Username search function |
| `/api/auth/username-login` | Username sign-in |

Tracker, Practice, Daily Log, and Profile are available in both unauthenticated
and authenticated experiences. `GuestApp` and `AuthenticatedApp` compose the
shared feature screens with different data adapters. People search and
account-management actions require sign-in and show an account prompt when
selected by an unauthenticated visitor.

### 4.3 Data ownership and persistence

The UI is shared; persistence is selected by the active app composition. This
keeps feature interactions consistent without treating browser-local state as
account data.

| Data | Guest adapter | Account adapter | Authority |
| --- | --- | --- | --- |
| Built-in problem progress | `momentum:guest:progress` and `momentum:guest:completed-on` in `localStorage` | `useProgress`, local cache and offline outbox | PostgreSQL after sync |
| Practice catalog | Generated JSON asset, cached in memory after loading | Same generated JSON asset, cached in memory after loading | Versioned repository data |
| Custom Practice problems | `momentum:guest:company-problems` in `localStorage` | `user_company_problems` through Supabase | Browser or PostgreSQL |
| Practice view state | Guest-scoped `localStorage` | User-scoped `localStorage` | Browser; not synced between devices |
| Selected built-in sheet | `momentum:guest:selected-sheet` | User sheet library selection | Browser |
| Daily activity and timer | Guest Daily Log, timer, color, and view keys in `localStorage` | `useDailyLog`, per-day cache, offline outbox | `daily_logs` and activity-color records |
| Display and tracker controls | Theme and guest-prefixed tracker state | Theme and view caches; navigation visibility in `user_settings` | Browser and PostgreSQL |

Guest edits are written locally and hydrated during the next app mount. Auth
session cleanup removes account-scoped `momentum:` keys, but preserves guest
keys so refreshing while signed out cannot erase local work. Browser storage
is origin-specific and user-clearable; local-only records do not sync across
devices or migrate into an account automatically.

## 5. Features and data flows

### 5.1 Learning tracks and progress

- **Sources.** Built-in tracks are plain text in `source/`. `convert-sheets` parses every source into JSON under `src/features/sheets/data/`, preserving IDs by LeetCode number or unlinked title when rows move. DSA entries can include practice, article, YouTube, and LeetCode URLs; `create-links` generates LeetCode links and difficulty maps, and `verify-links` audits them against LeetCode.
- **Per-user copies.** On first load per manifest version, `bootstrapBuiltInSheets` calls `ensure_builtin_sheet_copies` and `sync_builtin_sheet_data`. Copies are stored in `user_sheets` with a `builtin_template_id`. The sync updates the full track using stable problem IDs and never touches progress. A completion marker per user avoids repeating the work.
- **Deletion.** Deleting a built-in copy records a tombstone in `user_deleted_builtin_sheets` so it is not recreated. `delete_user_sheet` removes the sheet and its progress. `restore_builtin_dsa_sheet` reinstates the DSA copy and resets its progress.
- **Uploads.** Users can upload `.txt` tracks up to 2 MB. `parseSheet` validates and normalizes steps, subsections, titles, and `(LC n)` numbers before the sheet is saved to `user_sheets`.
- **Progress.** States are `todo`, `done`, and `skipped`; a missing row means `todo`. Progress IDs are namespaced by sheet (`custom-<uuid>::<problemId>`).
  - `useProgress` applies changes optimistically, writes the cache and the offline outbox, then syncs.
  - Writes are serialized through a queue.
  - Completion dates (`completed_on`, `updated_at`) are stored per solved problem.
- **Tracker interaction.** A DSA problem title opens its TakeUForward practice page when available; resource links open separately, and the checkbox and skip control remain dedicated to progress. Difficulty labels and resource columns adapt to narrow screens.
- **Random picker.** Built-in tracks can suggest one problem from the currently matching set, respecting search and status/skip filters. The selected problem renders as a standalone row without its topic or subsection heading. Repeated picks avoid the current problem when alternatives exist. Clearing the pick restores the previous expanded state instead of expanding every group.
- **Rendering.** Problem, subsection, and step rows are memoized. Stable progress callbacks and memoized difficulty summaries avoid re-rendering unchanged tracker rows when one problem changes.
- **Activity counts.** A database trigger maintains `activity_log` in the same transaction as progress changes. Streaks and heatmaps derive from solved progress.
- **Backup.** Export writes `done` and `skipped` states per sheet. Import matches by namespaced ID, local ID plus title, or an unambiguous normalized title; unmatched and ambiguous records are ignored.
- **Practice library.** The source dataset is maintained under `source/company-problems/` and built by `npm run build-company-database` into `src/features/company-problems/data/company-problems.json`. The current generated snapshot contains 3,399 unique LeetCode problems, 659 companies, five duration bands, and 39,904 company/duration frequency records. The generator merges records by LeetCode identity, retains frequency by company and duration, and joins available practice, article, and YouTube URLs. The browser fetches and validates this asset once per page session; route hover/focus can preload both the screen and its data.
- **Shared Practice progress.** Practice is a flat, searchable collection with company and duration filters, frequency sorting, status/skip filters, and pagination. Matching LeetCode slugs resolve to the corresponding built-in DSA problem ID, so done/skipped state is shared with Tracker; unmatched items use Practice-scoped IDs. Guest additions stay in local storage, while signed-in additions are stored in `user_company_problems`.

### 5.2 Daily Log, Full Log, Trends

`useDailyLog` composes persistence, history, timer, activity, and color hooks. A day is keyed by `(user_id, date)` in `daily_logs` and stores `sleep_time`, `wake_time`, and `custom_tasks` (activities with timed slots). Built-in sheets appear as activities with ID `sheet:<id>` and display the current sheet title.

```text
Edit -> validate intervals -> update state and per-day cache
     -> debounce autosave (300 ms) -> queue outbox mutation
     -> compare remote updated_at -> upsert only if version matches
```

- **Validation** blocks malformed or inverted slots, incomplete sleep, and days over 24 hours. Overlaps are warnings shown beside the affected slots.
- **Conflicts.** If the cloud copy changed since it was loaded, the local edit is preserved and the user chooses "Use cloud copy" or "Replace cloud with my copy".
- **Save status** is separate from validation. A visible Save now / Retry save action is offered when a save is pending or failed. Pending saves flush before date changes, view changes, and when the page is hidden.
- **Timers** are stored per account, survive reloads, and split at local midnight. Each segment carries a stable `timerId` so replays never duplicate time.
- **Full Log** loads history in pages of ten (one extra row detects older history). Each day shows a share-of-time bar for activities, sleep, and untracked time; untracked time is derived from the uncovered part of 24 hours and is never stored. Sleep that crosses midnight is attributed to the wake date.
- **Trends** loads a bounded recent window and shows charts (7 or 30 days depending on width), averages, and weekly totals of where time went.
- **Colors.** `activity_color_assignments` maps a normalized activity name to a palette color or custom hex per user. SQL functions allocate colors, triggers assign them on save and remove unused ones, and Day, Full Log, and Trends share one mapping. Sleep has a fixed color.

### 5.3 Profiles and people

- The owner profile combines identity, per-sheet completion, streaks, recent accepted problems, a yearly heatmap, and backup controls (`useProfileMetrics`, `useProgressBackup`).
- Navigation visibility is stored per user in `user_settings` and loaded by
  `useNavigationPreferences`; the migration adds `show_tracker`,
  `show_company_problems`, `show_daily_log`, and `show_people` with enabled
  defaults.
- Search calls `GET /api/search?q=<prefix>`. The function checks the prefix (3 to 48 letters, digits, hyphens), requires a bearer token, validates it, calls `search_public_profiles` in that user's context, and returns at most five `{ username, name }` results with `private, no-store` caching.
- Public profiles are visible to signed-in users only. They use purpose-built RPCs (`get_public_profile`, `get_public_activity`) rather than broad table reads. They expose names, usernames, solved and skipped counts, sheet summaries, recent accepted items, streaks, and activity aggregates. Email addresses, raw uploaded sheet JSON, and detailed Daily Log records are not exposed.
- The client caches public profiles for 60 seconds (20 entries) and refreshes the heatmap every 15 seconds while visible.

### 5.4 Usernames

Usernames are 3 to 20 characters: lowercase letters, numbers, and hyphens. Uniqueness is case-insensitive (`profiles_username_lower_unique`). `is_username_available` supports live checks, and a trigger rejects over-length usernames. New accounts get a generated username (7-character prefix, hyphen, 12 ID characters) until onboarding replaces it.

## 6. Offline and PWA

- **Outbox.** Offline-capable writes go through `offlineMutationStore` (IndexedDB, with `localStorage` fallback) and are replayed by `offlineSync`. Entries are keyed `userId:type:entityId` and replayed idempotently. Types: `progress`, `daily-log`, `daily-log-slot`, `activity-color`, `delete-daily-logs`.
- **Sync triggers.** Sync runs on reconnect, when the tab becomes visible, after local writes, and from the header's "Sync now" action. `OfflineSyncStatus` shows connection state and pending counts. Daily-log syncs return conflicts instead of overwriting.
- **Service worker.** `sw.js` eagerly precaches the app shell, authenticated composition, and Daily Log chunk from `manifest.json`. Other successful `/assets/` requests—including the lazily loaded Practice screen and its generated database—are cached at runtime. Navigation is network-first with a cached-shell fallback; `/api/` and Supabase requests are never cached. Offline use requires prior online access on the same device.
- **Install surface.** The manifest declares shortcuts, a share target, a `.txt` file handler, and a `web+momentum` protocol handler; `pwaIntegration` consumes them. Push and background-sync handlers exist in the worker and the client helper, but push needs a sender you provide. `.well-known/assetlinks.json` supports the Android wrapper.
- **Not guaranteed.** Edits made offline are not guaranteed to survive if the browser clears storage. Sign-in, search, sheet management, and public profiles need a connection.

## 7. Data model

Migrations in `supabase/migrations/` are authoritative for exact SQL.

| Table | Contents |
| --- | --- |
| `profiles` | Identity, username, onboarding state (keyed to `auth.users`) |
| `user_sheets` | Per-user built-in copies and uploaded tracks (JSON) |
| `user_deleted_builtin_sheets` | Tombstones for deleted built-in copies |
| `progress` | Per-problem state and completion dates |
| `activity_log` | Per-date solved counts, trigger-maintained |
| `daily_logs` | Per-date sleep, wake, activity slots, `updated_at` |
| `activity_color_assignments` | Per-user activity-name to color |
| `user_company_problems` | User-created Practice entries, protected by owner-scoped RLS |
| `user_settings` | Per-user navigation visibility (`show_tracker`, `show_company_problems`, `show_daily_log`, `show_people`); older settings fields remain legacy |

Key functions: `is_username_available`, `search_public_profiles`, `get_public_profile`, `get_public_activity`, `ensure_builtin_sheet_copies`, `restore_builtin_dsa_sheet`, `delete_user_sheet`, `sync_builtin_sheet_data`, `get_or_assign_activity_color`, `set_activity_color`.

Key triggers: signup profile creation, progress to `activity_log` sync, daily-log color assign and cleanup, username length enforcement.

Account-owned rows use user IDs with cascading foreign keys. Indexes cover owner and date history, progress lookup, built-in copy uniqueness, and username prefix search.

## 8. Security and privacy

- RLS protects every owned table using the authenticated user's ID.
- Custom Practice rows are readable and insertable only by their owner; guest
  additions remain in browser storage and are not sent to Supabase.
- Cross-user reads happen only through SQL functions with explicit return shapes, `SECURITY DEFINER`, a fixed `search_path`, and grants restricted to `authenticated`.
- The frontend contains only public values: `VITE_SUPABASE_URL`, the publishable key, and (when push is configured) `VITE_VAPID_PUBLIC_KEY`. The service-role key is server-only and never uses a `VITE_` prefix.
- VAPID private keys and the scheduler secret are Supabase Edge Function/Vault secrets; they must never be exposed to the browser.
- `/api/search` forwards the caller's token and never uses a privileged key.
- Auth endpoints return generic credential errors and are `no-store`.
- Public profiles do not expose account email addresses.
- Test-data tools require Vite dev mode, `test` mode, and `VITE_ENABLE_SAMPLE_DATA_TOOLS=true`. They verify the signed-in user and write through RLS, so use a dedicated test account.

## 9. Local development and deployment

**Setup**

```powershell
Copy-Item .env.example .env
npm ci
npm run dev        # Vite on :5173
```

`.env` provides shared configuration. Test mode also loads `.env.test`, which
can contain test-specific overrides; create it from `.env.test.example` when
using sample-data controls.

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
VITE_VAPID_PUBLIC_KEY=      # public; needed only for Web Push
SUPABASE_SERVICE_ROLE_KEY=      # server-only, never VITE_-prefixed
```

**Supabase**

1. Apply every migration in filename order. Never edit an applied migration; add a new timestamped one.
2. Enable Google and Email providers; set the Site URL and allowed redirect URLs (local, production, preview).
3. Enable email confirmations, configure production email delivery, and review Supabase Auth rate limits before opening public sign-up.
4. Use `npx vercel dev` instead of `npm run dev` to exercise the API functions locally.

**Commands**

| Command | Purpose |
| --- | --- |
| `npm run dev` / `dev:test` | Dev server / test-mode server on :5174 |
| `npm run build` / `preview` | Production bundle / serve it |
| `npm test` / `npm run lint` / `npm run format` | Vitest / ESLint / Prettier |
| `npm run convert-sheet -- <name>` | Build a track's JSON from `source/` |
| `npm run convert-sheets` | Build JSON for every text source |
| `npm run create-links` / `verify-links` | Generate / audit DSA LeetCode data |

**CI.** GitHub Actions runs lint, tests, and build on every push and pull request. There is no end-to-end browser suite.

**Deploy.** Vercel runs `npm run build` and serves `dist/`. `vercel.json` rewrites client routes, makes hashed assets immutable, and sets no-cache on the shell, `sw.js`, and the manifest. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the frontend; add `VITE_VAPID_PUBLIC_KEY` when using Web Push. Set `SUPABASE_SERVICE_ROLE_KEY` only as a server-side variable, then redeploy after changing environment values.

**Built-in track changes.** Edit `source/`, run `npm run convert-sheets`, and commit the generated JSON. The converter matches existing items by LeetCode ID or title so row reordering preserves problem IDs and progress. Existing users receive the updated full track on their next sign-in. After DSA changes, run `npm run create-links` to refresh links and difficulty metadata. Apply the `sync_builtin_sheet_data` migration before deploying the frontend.

## 10. Daily Web Push

Momentum can send one progress reminder per subscribed device at 11:00 PM in
that device's local timezone. The Profile toggle manages the subscription; the
notification opens the Daily Log. On iPhone and iPad, install Momentum from
Safari's **Share → Add to Home Screen** before enabling notifications.

**Keys and function.** Generate a VAPID key pair. Put only its public key in
`VITE_VAPID_PUBLIC_KEY` in `.env` and the Vercel frontend environment. In
Supabase Dashboard, set the Edge Function secrets `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and a separate random `CRON_SECRET` for
`send-due-reminders`. Supabase supplies `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` to the function. Disable gateway JWT verification
for this function only; it validates the `x-cron-secret` header itself, so the
secret must remain private.

**Database and scheduler.** Apply
`supabase/migrations/20261212010000_daily_push_notifications.sql` in the
Supabase SQL Editor. Then enable the extensions and store the project URL and
the exact same `CRON_SECRET` value in Vault, replacing placeholders in the SQL
Editor (never commit real values):

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

SELECT vault.create_secret(
  'https://<project-ref>.supabase.co',
  'momentum_project_url'
);

SELECT vault.create_secret(
  '<same-random-cron-secret>',
  'momentum_cron_secret'
);
```

Schedule the function every five minutes:

```sql
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname IN (
  'send-due-reminders-every-minute',
  'send-due-reminders-every-five-minutes'
);

SELECT cron.schedule(
  'send-due-reminders-every-five-minutes',
  '*/5 * * * *',
  $job$
    SELECT net.http_post(
      url := (
        SELECT decrypted_secret
        FROM vault.decrypted_secrets
        WHERE name = 'momentum_project_url'
      ) || '/functions/v1/send-due-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (
          SELECT decrypted_secret
          FROM vault.decrypted_secrets
          WHERE name = 'momentum_cron_secret'
        )
      ),
      body := '{}'::jsonb
    );
  $job$
);
```

The function checks the ten-minute window after 11 PM in each device's timezone
and uses atomic claims to prevent duplicate reminders. Push requests use high
urgency and expire after ten minutes, which favors timely delivery but means an
offline device may miss the reminder. Restrict access to Vault secrets and the
`pg_net` request queue, which temporarily contains request headers.

**Verify.** Enable **Daily notification** on the main Profile page, allow the
browser permission prompt, and confirm the device has an enabled
`public.push_subscriptions` row with its IANA timezone. At the scheduled time,
confirm the notification arrives and opens the Daily Log; turn the toggle off
and verify that the subscription is removed.

## 11. Testing and troubleshooting

Vitest runs unit and component tests in jsdom (single worker). Coverage centers on time and interval logic, persistence and conflict handling, offline sync, caches, authentication, the problem tree, charts, and key components.

| Symptom | Check |
| --- | --- |
| "Supabase is not configured" | Both Vite variables set; restart dev server |
| Google sign-in fails | Provider, callback URL, Site URL, redirect list |
| Username sign-in fails | `SUPABASE_SERVICE_ROLE_KEY`; use `vercel dev` locally |
| Profile or sheet setup fails | All migrations applied; inspect the Supabase error |
| Progress or Daily Log not syncing | Sync status icon, retry, network tab, RLS policies |
| Username search fails | `vercel dev`, bearer token, prefix length, RPC grants |
| Deep link 404 after refresh | Vercel rewrite and function deployed |
| Stale track title or resource link | Deploy matching frontend and migrations, then sign in again |
| Stale app after deploy | Service worker updates on next load; a one-time chunk reload is automatic |

## 12. Maintenance rules

- Keep feature behavior in its feature; share only genuinely common code.
- Preserve account boundaries in client queries and database policies alike.
- Review public RPC return shapes and grants against the disclosure policy in section 8.
- Keep caches (disposable) separate from the outbox (durable, user-scoped, replay-safe).
- Preserve browser-storage key names unless a migration path exists.
- Preserve the shared stylesheet order in `src/main.jsx` and feature-style order where screen styles override shared rules.