# Daily push notification

Momentum sends one fixed progress reminder to each subscribed device every day
at 11:00 PM in that device's local timezone. The notification opens the Daily
Log. The app uses its existing custom `public/sw.js`; no email is sent.

## 1. Generate VAPID keys and configure the frontend

```powershell
npx.cmd web-push generate-vapid-keys
```

Set `VITE_VAPID_PUBLIC_KEY` to the generated public key in the local `.env.local`
and in the frontend hosting provider's build environment. The public key is
safe to expose. Never put the VAPID private key in a `VITE_` variable or
frontend file.

## 2. Configure and deploy the Edge Function

Generate a separate random scheduler secret (for example, 32 random bytes) and
use the exact same value in the Edge Function secret and Supabase Vault. Link
the Supabase CLI to the intended project first. Keep the generated value private
and copy it for the Vault step:

```powershell
npx.cmd supabase link --project-ref <project-ref>
$cronSecret = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
Write-Output $cronSecret
npx.cmd supabase secrets set "VAPID_PUBLIC_KEY=<public-key>" "VAPID_PRIVATE_KEY=<private-key>" "VAPID_SUBJECT=mailto:<contact-email>" "CRON_SECRET=$cronSecret"
npx.cmd supabase functions deploy send-due-reminders --no-verify-jwt
```

Supabase provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the
function. The function uses the service-role key for database access and checks
the `x-cron-secret` header itself. JWT verification is disabled for this
function only; do not omit the secret check or expose the secret to the client.

## 3. Apply the migration

Apply the schema to the linked project:

```powershell
npx.cmd supabase db push
```

The migration creates the per-device push subscription table, RLS policies,
timezone-aware daily claims, and service-role-only claim/finish functions.

## 4. Set up the daily scheduler with Vault

In the Supabase SQL Editor, enable the extensions and store the project URL
and scheduler secret in Vault. Replace the placeholders in the SQL editor;
never commit the real values:

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron
WITH
  SCHEMA pg_catalog;

CREATE EXTENSION IF NOT EXISTS pg_net
WITH
  SCHEMA extensions;

SELECT
  vault.create_secret (
    'https://<project-ref>.supabase.co',
    'momentum_project_url'
  );

SELECT
  vault.create_secret (
    '<same-random-scheduler-secret>',
    'momentum_cron_secret'
  );
```

Schedule the Edge Function once per minute:

```sql
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'send-due-reminders-every-minute';

SELECT cron.schedule(
  'send-due-reminders-every-minute',
  '* * * * *',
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

Only database administrators should have access to the Vault scheduler secret.
The `pg_net` request queue includes request headers until the request is sent, so
limit access to database roles that can inspect that queue as well.

## 5. Test

1. Sign in and open the main Profile page.
2. Turn on **Daily notification** and allow the browser permission prompt.
3. Confirm this device has an enabled row in `public.push_subscriptions` with
   its IANA timezone.
4. Close the app tab and leave the device connected to the internet.
5. At 11:00 PM in that device's timezone, confirm the fixed Momentum reminder
   arrives and opens the Daily Log when clicked.
6. Turn the profile toggle off and confirm the device's subscription row is
   removed.

On iPhone/iPad, first use Safari's **Share → Add to Home Screen**, then open
Momentum from the Home Screen and enable the toggle.

The scheduler checks every minute during the first ten minutes after 11 PM.
Atomic per-device claims prevent overlapping runs from sending duplicates;
transient failures release the claim for another attempt during that window.
Push requests use high urgency and expire after ten minutes to favor timely
delivery; a device offline beyond that may miss the reminder.
