# Supabase owner panel and notifications setup

Shared owner tools and push notifications need a Supabase project. If Supabase is not configured or the `site_updates` table is missing, the app offers a local-only announcement editor instead. Those posts are stored in the current browser only, are not sent as notifications, and can be changed by anyone using that browser. Clearing the browser's site data removes them.

1. Create a Supabase project and run [`setup.sql`](./setup.sql) in its SQL Editor. Re-run it after pulling updates so the latest announcement, 2027 progress, and family features are configured; the script is safe to run again. It removes the unused visitor-count RPC but preserves any historical count data. The end of the script reloads PostgREST's schema cache. After it finishes, hard-refresh the site and sign in again.
2. In Authentication → Providers, enable **Google** sign-in and configure a Google OAuth client for the owner account `v949265289@gmail.com`. Enable the **Email** provider so parents can sign in with a passwordless email link. In Authentication → URL Configuration, add the deployed site URL, `https://v949265289-cmyk.github.io/bible-highlite/?family_auth=1`, and local testing URLs to Redirect URLs. Enable **Anonymous Sign-Ins** for existing reading and announcement notifications.
3. In Project Settings → API, copy the Project URL and the public anon/publishable key into `supabase-config.js`:

   ```js
   window.BIBLE_SUPABASE_CONFIG = {
     url: "https://YOUR-PROJECT.supabase.co",
     anonKey: "YOUR-PUBLIC-ANON-OR-PUBLISHABLE-KEY"
   };
   ```

4. In Authentication URL configuration, add your deployed site URL to the allowed redirect URLs. For local testing, add the local HTTP URL you use to serve the app.
5. To deploy the push functions, install the Supabase CLI and link the project. Deploy the reminder function with JWT verification disabled; the announcement function keeps JWT verification enabled and checks the signed-in owner email. The child-device link function keeps JWT verification enabled and accepts only anonymous child-device sessions:

   ```text
   supabase link --project-ref YOUR_PROJECT_REF
   supabase functions deploy send-reading-reminders --no-verify-jwt
   supabase functions deploy send-announcement-notifications
   supabase functions deploy track-announcement-click --no-verify-jwt
   supabase functions deploy link-family-child-device
   ```

6. Generate a VAPID key pair with Deno:

   ```text
   deno run -A https://raw.githubusercontent.com/negrel/webpush/master/cmd/generate-vapid-keys.ts
   ```

   Save the JSON key pair printed by the command as the `VAPID_KEYS` secret in Supabase **Project Settings → Edge Functions → Secrets**. Copy only the separate `application server key` printed by the command into `vapidPublicKey` in `site-config.js`. Both daily reminders and announcement notifications use this key pair. The private JWK must stay in the Supabase secret and must never be added to the website files.

7. Schedule `send-reading-reminders` once per minute. It also checks private event reminders, child reading reminders, and missed-reading alerts. In the Supabase SQL Editor, enable the `pg_cron` and `pg_net` extensions if needed:

   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net;
   ```

   Then save the project URL and service-role key in Supabase Vault:

   ```sql
   select vault.create_secret('https://YOUR-PROJECT.supabase.co', 'bible_reminder_project_url');
   select vault.create_secret('YOUR_SERVICE_ROLE_KEY', 'bible_reminder_service_role_key');
   ```

   Then create the recurring job:

   ```sql
   select cron.schedule(
     'send-reading-reminders-every-minute',
     '* * * * *',
     $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'bible_reminder_project_url')
         || '/functions/v1/send-reading-reminders',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'bible_reminder_service_role_key')
       ),
       body := '{}'::jsonb
     );
     $$
   );
   ```

   Keep the service-role key in Vault only. Do not put it in `supabase-config.js`, `site-config.js`, or any other public website file. The job checks each reminder in its local timezone, retries transient delivery failures, and sends at most once per local day. If you need to create the job again, remove the existing job with `select cron.unschedule(jobid) from cron.job where jobname = 'send-reading-reminders-every-minute';` first.

8. Deploy the site over HTTPS. In Reading Settings, select **Enable announcement notifications** on each device and allow notifications when prompted. Parents can open **Parent dashboard**, request a passwordless email link, create child profiles, set a daily reading time, and generate a one-time child-device code. Enter that code in **Child device setup** on the child's device; the code expires after 30 minutes and can be used once. This keeps the parent account off the child's device. The parent can enable missed-reading alerts on their own device. One alert is sent if no completed narrated reading is recorded within one hour of the schedule. A linked child profile records app-reported completed narrated Bible references, approximate elapsed minutes, and app-setting changes; verse text is not stored. This reports app playback, not proof that a person read or understood the passage. Explain this monitoring to children. Kids Mode uses a separate 4–8 digit parent PIN on each device to open settings or turn Kids Mode off. The PIN is stored on that device and is a casual-use lock, not a substitute for supervision or secure parental controls. iPhone web push requires iOS 16.4 or newer and the site added to the Home Screen from Safari. Samsung support depends on the Android and browser versions. Notifications are opt-in per device; the site cannot force notification sounds.
9. Daily reminders remain optional and can be enabled separately in Reading Settings. With Supabase configured, open Owner panel and sign in with Google using `v949265289@gmail.com`; only that authenticated email can see shared owner tools, publish shared announcements, and send push notifications. Under **2027 update progress**, the owner can save a whole-number percentage from 0 to 100; publishing an announcement adds 10 points, capped at 100%. The owner can also save one private event reminder at a time and choose its lead time. The owner panel counts unique subscribed devices that clicked a push notification; it cannot confirm individual people or count notifications merely received. Local-only announcements don't use this authenticated owner workflow.

Never put a Supabase service-role key, VAPID private key, or other server secret in this app. The public key is safe to expose because SQL policies restrict announcement publishing and management to the confirmed owner email. Click counts use one-time anonymous device tokens and do not identify people. Family activity and child profiles are private to the signed-in parent account; child names, completed references, approximate reading time, and setting changes are stored until the parent deletes the child profile. Child-device codes are stored only as hashes and expire after 30 minutes.
