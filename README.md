# Momentum

### A focused workspace for learning and the habits that support it.

Momentum brings coding roadmaps, daily time tracking, and progress insights into
one responsive application. Explore built-in tracks without an account, or sign
in to sync your work, manage personal tracks, and connect with other learners.

[**Try Momentum**](https://momentum-rehnx.vercel.app/) ·
[Explore the features](#what-momentum-does) ·
[Read the architecture guide](./docs/architecture.md)

[![CI](https://github.com/rehnx95/Momentum/actions/workflows/ci.yml/badge.svg)](https://github.com/rehnx95/Momentum/actions/workflows/ci.yml)

## What Momentum does

### Structured learning

Choose the built-in **DSA roadmap (514 problems across 18 steps)** or
**Backend roadmap (153 problems across 14 steps)**, or create a personal track
from a text file. Progress is tracked per problem and per sheet.

- Use available practice, article, YouTube, and LeetCode links directly from
  problem rows; difficulty is labeled Easy, Medium, or Hard.
- Search and filter by status, hide skipped items, and focus on one random
  matching problem without losing the current roadmap context.
- Review completion totals and difficulty-level progress; import, export, or
  reset track progress.

### Daily routines and time

Record study, work, exercise, sleep, and other activities with timed entries,
live timers, quick-log actions, and customizable colors. The editor validates
time ranges, warns about overlaps, and autosaves changes.

### History and insight

- **Full Log** shows a daily breakdown of activities, sleep, and untracked time.
- **Trends** compares recent 7- or 30-day periods with averages and weekly
  totals.
- **Profile** combines completion metrics, streaks, recent activity, and a
  yearly heatmap.

### One product, two ways to use it

The Tracker, Daily Log, and Profile share the same interface. Work without an
account is saved in the current browser; signing in enables account sync,
personal tracks, navigation preferences, and username search with public
profiles. Authentication supports Google and email/password, with username
sign-in for existing accounts.

Install Momentum as a PWA on desktop or mobile. Signed-in changes made offline
are queued for sync when connectivity returns. Choose a theme and activity
colors, and use the feedback control to open a pre-addressed Gmail draft.

## Product screenshots

| DSA tracker (light) | Expanded track (dark) |
| --- | --- |
| ![DSA tracker in light theme](./docs/screenshots/tracker-dashboard-light.png) | ![Expanded DSA tracker in dark theme](./docs/screenshots/tracker-expanded-category.png) |

| Backend track (dark) | Daily Log (light) |
| --- | --- |
| ![Backend tracker in dark theme](./docs/screenshots/backend-tracker.png) | ![Daily Log in light theme](./docs/screenshots/daily-log-light.png) |

| Full Log (dark) | Trends (dark) |
| --- | --- |
| ![Full Log in dark theme](./docs/screenshots/full-log.png) | ![Trends in dark theme](./docs/screenshots/trends.png) |

| Profile (light) | People search (dark) |
| --- | --- |
| ![Profile in light theme](./docs/screenshots/profile-light.png) | ![People search in dark theme](./docs/screenshots/people-search.png) |

More views and light/dark variants are in [`docs/screenshots/`](./docs/screenshots/).

## Engineering

- **React 18 + Vite** feature modules, shared UI primitives, lazy route chunks,
  and responsive design tokens.
- **Supabase Auth + PostgreSQL** account identity and persistent data, with
  row-level security and narrowly scoped SQL functions.
- **Resilient writes** use browser caches, an IndexedDB-backed offline outbox,
  idempotent replay, and explicit conflict handling.
- **Progressive Web App** app-shell caching and install support, with API and
  database traffic kept out of the service-worker cache.
- **Tested behavior** with Vitest, Testing Library, and ESLint; GitHub Actions
  runs the project checks on pushes and pull requests.

The [architecture guide](./docs/architecture.md) details application
composition, data ownership, sync behavior, security boundaries, and deployment.

## Technology
 
| Layer | Technologies |
| --- | --- |
| Web app | React 18, JavaScript (ES modules), Tailwind CSS, shared and feature-specific CSS |
| Build | Vite 5 |
| Identity and database | Supabase Auth, PostgreSQL, PostgREST, row-level security, SQL functions |
| Hosting and API | Vercel static hosting and serverless functions |
| Offline | Service worker, IndexedDB outbox, `localStorage` caches, web app manifest |
| Quality checks | Vitest, Testing Library, ESLint, Prettier, GitHub Actions |
| Icons | Lucide React |
 
## Run locally
 
**Requirements:** Node.js 22 or newer and npm. A Supabase project is required
for authentication and account-backed features.
 
```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```
 
Fill in `.env`:
 
```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
# Server-side only (Vercel username-login API). Never prefix this key with VITE_.
SUPABASE_SERVICE_ROLE_KEY=
```
 
Open the URL Vite prints (normally `http://localhost:5173`). Then:
 
1. Apply every SQL file in `supabase/migrations/` in filename order.
2. Enable the **Google** and **Email** providers in Supabase Auth and add your
   local and deployed origins to the allowed redirect URLs. Enable email
   confirmations and configure production email delivery before public launch.
Vite serves only the frontend. Email/password sign-up uses Supabase Auth
directly. Username sign-in and search need Vercel functions, so run
`npx vercel dev` locally to use them; only username sign-in needs
`SUPABASE_SERVICE_ROLE_KEY`.
The [architecture guide](./docs/architecture.md#9-local-development-and-deployment)
has the full setup and deployment steps.
 
## Commands
 
| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run dev:test` | Start the test-mode server on port 5174 (sample-data tools) |
| `npm run build` | Create the production bundle in `dist/` |
| `npm run preview` | Serve the production bundle locally |
| `npm test` | Run the Vitest suite |
| `npm run lint` | Check JavaScript and JSX with ESLint |
| `npm run format` | Format the repository with Prettier |
| `npm run convert-sheet -- dsa` | Convert `source/dsa.txt` into its bundled JSON track |
| `npm run convert-sheets` | Convert every `.txt` track in `source/` into JSON |
| `npm run create-links` | Refresh DSA LeetCode links and difficulty metadata after DSA changes |
| `npm run verify-links` | Check every LeetCode link and difficulty against LeetCode and write `link_review.txt` |
 
## Built-in tracks
 
Built-in tracks are plain text in `source/`. Edit one or both sources, then run
one command to regenerate every bundled JSON:
 
```powershell
npm run convert-sheets
npm run create-links     # DSA only: refresh links and difficulty metadata
npm run verify-links     # optional: audit the links
```
 
The converter keeps existing IDs matched to LeetCode problem IDs (or titles for
unlinked items), so reordering source rows does not move saved progress. Commit
the updated JSON with its source. See the [architecture guide](./docs/architecture.md#9-local-development-and-deployment)
for deployment and existing-user sync details.

## Install as an app
 
Momentum is an installable PWA. Use your browser's **Install** option (or add it
to the home screen on mobile). After one online sign-in on a device, the app
shell opens offline and your changes queue locally until the connection returns.
Sign-in, search, sheet management, and public profiles need a connection.
 
## Sample-data mode
 
Sample-data controls exist only in the local test-mode development server. Use a
**dedicated test account** and check the signed-in email before seeding or
removing data. Test mode uses the Supabase project in `.env`; it does not create
an isolated database.
 
```powershell
Copy-Item .env.test.example .env.test.local
npm run dev:test
```
 
Sign in at `http://localhost:5174` (add that origin to Supabase's allowed
redirect URLs if you use Google). Seeding writes Daily Log, problem-progress,
and activity rows; removing deletes those rows for the signed-in account and
leaves its profile and tracks intact.
 
## Project structure
 
```text
api/                       Vercel functions: username search and username sign-in
docs/
  architecture.md          System design, data flows, security, and operations
  screenshots/             Product screenshots
  archive/                 Development history
public/                    Manifest, service worker, icons, offline assets
scripts/                   Track conversion and LeetCode link tooling
source/                    Editable text sources for built-in tracks
src/
  features/
    activity/              Heatmap and sleep/activity charts
    auth/                  Sign-in, onboarding, session lifecycle
    daily-log/             Daily Log, Full Log, Trends, timers, persistence
    dashboard/             Signed-in app composition and tracker screen
    people/                Username search and public profiles
    problem-tracker/       Problem tree, filters, progress persistence
    profile/               Owner profile, metrics, backup, settings
    sheets/                Built-in and uploaded tracks
    testing/               Test-mode sample-data tools
  pwa/                     Install, launch, and sync integration
  shared/                  Reusable UI, Supabase client, caches, offline sync, utilities
  styles/                  Shared styles; route-specific styles load with screens
supabase/migrations/       Ordered PostgreSQL schema, policy, and function changes
```
 
Feature behavior lives under `src/features/<feature>/`; code moves to
`src/shared/` only when more than one feature uses it.
 
## Documentation
 
- [Architecture and operations](./docs/architecture.md)
- [Learning-track sources](./source/)
- [Development history](./docs/archive/commit-history.md)
## License
 
No license is declared in this repository. Contact the repository owner before
redistributing or reusing the code.
 