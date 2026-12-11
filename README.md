# Momentum

### A personal workspace for learning, daily routines, and steady progress.

Momentum brings study roadmaps, time tracking, and progress insights together in
one responsive app. Explore built-in tracks without an account, or sign in to
sync your work, manage personal tracks, and connect with other learners.

[**Open Momentum**](https://momentum-rehnx.vercel.app/) ·
[Browse screenshots](#screenshots) ·
[Developer setup](#run-momentum-locally)

[![CI](https://github.com/rehnx95/Momentum/actions/workflows/ci.yml/badge.svg)](https://github.com/rehnx95/Momentum/actions/workflows/ci.yml)

## Features

### Learning tracks and problem tracker

- Follow the **DSA roadmap** (514 problems across 18 steps) or **Backend
  roadmap** (153 problems across 14 steps), or upload your own plain-text
  learning track.
- Track each problem as to do, done, or skipped. Search and filter your list,
  and pick a random problem from the items that match your filters. DSA rows
  also link to each problem's available YouTube explanation, LeetCode page,
  practice page, or article.
- See completion and difficulty progress. Import, export, or reset progress
  for a track.

### Daily Log and timers

- Log study, work, exercise, sleep, and other activities with timed entries,
  quick-log actions, live timers, and customizable activity colors. Entries
  autosave, with validation for time ranges and warnings for overlaps.

### Full Log and Trends

- **Full Log** reviews each day's activities, sleep, and untracked time.
- **Trends** compares recent 7- or 30-day periods, averages, and weekly totals.

### Profile and personalization

- Review learning progress, streaks, recent activity, and a yearly heatmap.
- Back up and restore track progress, update your name and username, and choose
  which app sections appear in navigation.
- Customize the theme and activity colors. When Web Push is configured, enable
  a daily reminder from Profile; it arrives at 11:00 PM in each subscribed
  device's local timezone and opens the Daily Log.

### People search and public profiles

Signed-in users can find learners by username and view their learning summaries
and activity insights. Public profiles do not expose email addresses or private
Daily Log entries.

### Guest mode, accounts, and offline access

Explore tracks as a guest and save work in the current browser, or sign in with
Google or email and password to sync across devices. Existing accounts can also
sign in by username; guest data is not synced to an account.

Install Momentum as a **Progressive Web App** on desktop or mobile. After
signing in online, the app shell and key screens remain available offline, and
offline edits are queued for sync when connectivity returns. The feedback
shortcut opens a pre-addressed email draft.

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

| Command            | Purpose                                 |
| ------------------ | --------------------------------------- |
| `npm run dev`      | Start the frontend development server   |
| `npm run dev:test` | Start the test-mode server on port 5174 |
| `npm run build`    | Create the production bundle in `dist/` |
| `npm run preview`  | Preview the production bundle           |
| `npm test`         | Run the Vitest suite                    |
| `npm run lint`     | Check JavaScript and JSX with ESLint    |
| `npm run format`   | Format the repository with Prettier     |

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

React, Vite, Tailwind CSS, Supabase Auth and PostgreSQL, Vercel, and a custom
service worker. Tests use Vitest and Testing Library; GitHub Actions runs the
project checks on pushes and pull requests.

## More information

- [Architecture, security, and deployment](./docs/architecture.md)
- [Built-in track sources](./source/)
- [Development history](./docs/archive/commit-history.md)

## License

No license is declared in this repository. Contact the repository owner before
redistributing or reusing the code.
