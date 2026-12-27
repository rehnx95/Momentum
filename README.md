# Momentum

### Your workspace for interview prep, daily focus, and visible progress.

Built for students preparing for interviews and learners who want to make
steady progress without juggling a roadmap, timer, and activity log across
separate tools, Momentum brings the whole routine into one responsive app.
Start exploring as a guest, then sign in when you want your work synced across
devices.

[Open the live app](https://momentum-rehnx.vercel.app/) ·
[Explore screenshots](#screenshots) ·
[Read the architecture](./docs/architecture.md) ·
[Run it locally](#run-momentum-locally)

[![CI](https://github.com/rehnx95/Momentum/actions/workflows/ci.yml/badge.svg)](https://github.com/rehnx95/Momentum/actions/workflows/ci.yml)

> **Plan your learning. Protect your focus. Make progress you can see.**

## What you can do

### Learn with a plan

Work through the **DSA roadmap** (514 problems across 18 steps), the **Backend
roadmap** (153 problems across 14 steps), or bring your own plain-text track.
Mark problems to do, done, or skipped; search, filter, and pick a random
problem from the set you are currently studying. Track completion and
difficulty progress, and back up or restore progress when you need to.

### Prepare with company questions

The **Practice** library brings company interview questions into one searchable
collection: **3,399 unique problems across 659 companies**, five duration
ranges, and company-specific frequency records. Filter by company and duration,
sort by frequency, and open available LeetCode, practice, article, and YouTube
resources.

Practice and Tracker share solve/skip progress for matching DSA problems.
Add your own problems as a guest or signed-in user; guest additions stay in
your browser, while signed-in additions are saved to your account.

### Build a consistent routine

- **Daily Log:** Record study, work, exercise, sleep, and other activities with
  timed entries, quick-log actions, live timers, and customizable colors.
  Entries autosave, time ranges are validated, and overlapping activities are
  flagged.
- **Full Log:** Review past days, activity distribution, sleep, and untracked
  time.
- **Trends:** Compare recent 7- or 30-day periods, averages, and weekly totals.
- **Profile:** Follow streaks, review a yearly activity heatmap and recent
  progress, manage backups, customize the theme and activity colors, and
  choose which sections appear in navigation. When Web Push is configured,
  opt in to a daily reminder at 11 PM in the device's local timezone that
  opens the Daily Log.
- **People and public profiles:** Signed-in learners can find people by
  username and view public progress. Email addresses and private Daily Log
  entries are not exposed.

### Keep your work yours

Explore built-in tracks without an account. Sign in with Google or email and
password to sync progress, manage personal tracks, and use community features.
Existing accounts can also sign in by username; guest data stays in the current
browser and does not silently migrate into an account.
Momentum is installable as a **Progressive Web App**; its app shell and
previously loaded assets remain available offline, and supported offline edits
are queued for sync when connectivity returns. The feedback shortcut opens a
pre-addressed email draft.

## Engineering highlights

- **One product for guests and accounts:** shared screens use separate local
  and cloud persistence adapters, keeping the experience consistent without
  mixing guest and account data.
- **Reliable progress:** stable problem IDs preserve progress as built-in
  tracks evolve; shared IDs keep Tracker and Practice aligned.
- **Offline-aware data flows:** queued writes replay safely, and Daily Log
  saves detect conflicts rather than silently overwriting newer data.
- **Thoughtful access boundaries:** Supabase Auth and row-level security protect
  account data; public profile reads use purpose-built database functions.
- **An integrated interview-prep library:** structured learning tracks and
  company questions are part of the same searchable experience.
- **Automated quality checks:** Vitest, Testing Library, ESLint, and GitHub
  Actions cover important behavior and production builds.

## Screenshots

| DSA tracker (light)                                                           | Expanded track (dark)                                                                   |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| ![DSA tracker in light theme](./docs/screenshots/tracker-dashboard-light.png) | ![Expanded DSA tracker in dark theme](./docs/screenshots/tracker-expanded-category.png) |

| Backend track (dark)                                                     | Daily Log (light)                                                   |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| ![Backend tracker in dark theme](./docs/screenshots/backend-tracker.png) | ![Daily Log in light theme](./docs/screenshots/daily-log-light.png) |

| Full Log (dark)                                            | Trends (dark)                                          |
| ---------------------------------------------------------- | ------------------------------------------------------ |
| ![Full Log in dark theme](./docs/screenshots/full-log.png) | ![Trends in dark theme](./docs/screenshots/trends.png) |

| Profile (light)                                                 | People search (dark)                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Profile in light theme](./docs/screenshots/profile-light.png) | ![People search in dark theme](./docs/screenshots/people-search.png) |

More views and light/dark variants are available in
[`docs/screenshots/`](./docs/screenshots/).

## Run Momentum locally

**Requirements:** Node.js 22 or newer and npm. A Supabase project is needed for
authentication and account-backed features.

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

Set your project values in `.env`:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
VITE_VAPID_PUBLIC_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

The Supabase URL, publishable key, and optional VAPID public key are used by the
frontend. The service-role key is server-only: never prefix it with `VITE_` or
commit a real key. Push private keys and the scheduler secret belong in Supabase,
not in frontend environment variables.

Then:

1. Apply the SQL files in `supabase/migrations/` in filename order.
2. Enable Google and Email providers in Supabase Auth and add your local and
   deployed origins to the allowed redirect URLs.
3. Configure email confirmation and production email delivery before public
   launch.

Vite serves the frontend. To run the username sign-in and search functions
locally, use `npx vercel dev`; username sign-in also requires the server-only
`SUPABASE_SERVICE_ROLE_KEY`. For deployment, push notifications, and complete
Supabase configuration, see the [architecture guide](./docs/architecture.md).

## Development commands

| Command                          | Purpose                                    |
| -------------------------------- | ------------------------------------------ |
| `npm run dev`                    | Start the frontend development server      |
| `npm run dev:test`               | Start the test-mode server on port 5174    |
| `npm run build`                  | Create the production bundle in `dist/`    |
| `npm run preview`                | Preview the production bundle              |
| `npm test`                       | Run the Vitest suite                       |
| `npm run lint`                   | Check JavaScript and JSX with ESLint       |
| `npm run format`                 | Format the repository with Prettier        |

Sample-data controls are available only in the test-mode server. Test mode uses
the Supabase project configured in `.env`; it does not create an isolated
database. Use a dedicated test account and verify the signed-in email before
seeding or removing data:

```powershell
Copy-Item .env.test.example .env.test
npm run dev:test
```

## Update built-in learning tracks

Edit the text files in `source/`, then regenerate the bundled track data:

```powershell
npm run convert-sheets
npm run create-links     # Refresh DSA links and difficulty metadata
npm run verify-links     # Optional: audit LeetCode links
```

Commit the generated JSON with its source. Existing IDs are preserved when
problems are reordered, so saved progress stays attached to the right problem.

## Built with

| Area | Technology |
| --- | --- |
| Interface | React 18, JavaScript, Tailwind CSS, shared responsive CSS, Lucide |
| Build | Vite |
| Authentication and data | Supabase Auth, PostgREST, PostgreSQL, row-level security |
| Hosting and APIs | Vercel static hosting and serverless functions |
| Offline support | Service worker, browser storage, IndexedDB mutation queue |
| Quality | Vitest, Testing Library, ESLint, GitHub Actions |

## More information

- [System architecture, data flows, security, and deployment](./docs/architecture.md)
- [Built-in learning-track sources](./source/)
- [Company-question source files](./source/company-problems/)

## License

No license is declared in this repository. Contact the repository owner before
redistributing or reusing the code.
