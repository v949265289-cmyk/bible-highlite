import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

interface DueReminder {
  reminder_user_id: string;
  push_subscription: webpush.PushSubscription;
}

interface DueOwnerEventReminder {
  event_user_id: string;
  event_title: string;
  event_details: string;
  push_subscription: webpush.PushSubscription;
}

interface DueFamilyNotification {
  notification_kind: "child-reading" | "parent-missed-reading";
  notification_child_id: string;
  notification_child_name: string;
  notification_date: string;
  target_user_id: string;
  push_subscription: webpush.PushSubscription;
}

function isTrustedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (host === "fcm.googleapis.com" ||
        host === "push.services.mozilla.com" ||
        host.endsWith(".push.services.mozilla.com") ||
        host === "web.push.apple.com" ||
        host.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

Deno.serve(async request => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const exportedVapidKeys = Deno.env.get("VAPID_KEYS");
  if (!supabaseUrl || !serviceRoleKey || !exportedVapidKeys) {
    console.error("Required reminder function secrets are missing.");
    return Response.json({ error: "Reminder service is not configured." }, { status: 500 });
  }
  if (request.headers.get("apikey") !== serviceRoleKey) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const vapidKeys = await webpush.importVapidKeys(JSON.parse(exportedVapidKeys), {
      extractable: false
    });
    const applicationServer = await webpush.ApplicationServer.new({
      contactInformation: "mailto:v949265289@gmail.com",
      vapidKeys
    });
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data, error } = await supabase.rpc("claim_due_reading_reminders");
    if (error) throw error;

    let sent = 0;
    let expired = 0;
    let failed = 0;
    for (const reminder of (data || []) as DueReminder[]) {
      if (!isTrustedPushEndpoint(reminder.push_subscription.endpoint)) {
        console.error(`Ignoring an untrusted push endpoint for user ${reminder.reminder_user_id}.`);
        const { error: deleteError } = await supabase
          .from("reading_reminders")
          .delete()
          .eq("user_id", reminder.reminder_user_id);
        if (deleteError) throw deleteError;
        failed += 1;
        continue;
      }

      try {
        await applicationServer
          .subscribe(reminder.push_subscription)
          .pushTextMessage(JSON.stringify({
            title: "Time for Bible reading",
            body: "It's time for your daily Bible reading. Open Bible Highlight to read."
          }), { ttl: 3600 });
      } catch (error) {
        if (error instanceof webpush.PushMessageError && error.isGone()) {
          const { error: deleteError } = await supabase
            .from("reading_reminders")
            .delete()
            .eq("user_id", reminder.reminder_user_id);
          if (deleteError) throw deleteError;
          expired += 1;
        } else {
          console.error(`Could not send reminder to user ${reminder.reminder_user_id}:`, error);
          const { error: releaseError } = await supabase.rpc("release_reading_reminder_claim", {
            target_user_id: reminder.reminder_user_id
          });
          if (releaseError) throw releaseError;
          failed += 1;
        }
        continue;
      }

      const { error: completionError } = await supabase.rpc("complete_reading_reminder", {
        target_user_id: reminder.reminder_user_id
      });
      if (completionError) throw completionError;
      sent += 1;
    }

    const { data: dueEvents, error: eventError } = await supabase.rpc("claim_due_owner_event_reminders");
    if (eventError) throw eventError;
    for (const reminder of (dueEvents || []) as DueOwnerEventReminder[]) {
      if (!isTrustedPushEndpoint(reminder.push_subscription.endpoint)) {
        console.error(`Ignoring an untrusted event reminder push endpoint for user ${reminder.event_user_id}.`);
        const { error: completionError } = await supabase.rpc("complete_owner_event_reminder", {
          target_user_id: reminder.event_user_id
        });
        if (completionError) throw completionError;
        failed += 1;
        continue;
      }

      try {
        const details = reminder.event_details ? ` ${reminder.event_details}` : "";
        await applicationServer
          .subscribe(reminder.push_subscription)
          .pushTextMessage(JSON.stringify({
            type: "personal-event",
            title: `Event reminder: ${reminder.event_title}`,
            body: `${reminder.event_title} is coming up.${details}`
          }), { ttl: 3600 });
      } catch (error) {
        if (error instanceof webpush.PushMessageError && error.isGone()) {
          const { error: completionError } = await supabase.rpc("complete_owner_event_reminder", {
            target_user_id: reminder.event_user_id
          });
          if (completionError) throw completionError;
          expired += 1;
        } else {
          console.error(`Could not send an event reminder to user ${reminder.event_user_id}:`, error);
          const { error: releaseError } = await supabase.rpc("release_owner_event_reminder_claim", {
            target_user_id: reminder.event_user_id
          });
          if (releaseError) throw releaseError;
          failed += 1;
        }
        continue;
      }

      const { error: completionError } = await supabase.rpc("complete_owner_event_reminder", {
        target_user_id: reminder.event_user_id
      });
      if (completionError) throw completionError;
      sent += 1;
    }

    const { data: familyNotifications, error: familyError } = await supabase.rpc("claim_due_family_notifications");
    if (familyError) throw familyError;
    for (const reminder of (familyNotifications || []) as DueFamilyNotification[]) {
      const { notification_kind: kind, notification_child_id: childId } = reminder;
      if (!isTrustedPushEndpoint(reminder.push_subscription.endpoint)) {
        console.error(`Ignoring an untrusted family reminder endpoint for child ${childId}.`);
        if (kind === "child-reading") {
          const { error: updateError } = await supabase
            .from("family_children")
            .update({ push_subscription: null })
            .eq("id", childId);
          if (updateError) throw updateError;
        } else {
          const { error: deleteError } = await supabase
            .from("family_parent_push_subscriptions")
            .delete()
            .eq("parent_user_id", reminder.target_user_id);
          if (deleteError) throw deleteError;
        }
        const { error: completionError } = await supabase.rpc("complete_family_notification", {
          target_child_id: childId,
          target_delivery_date: reminder.notification_date,
          target_notification_kind: kind,
          was_sent: true
        });
        if (completionError) throw completionError;
        failed += 1;
        continue;
      }

      const isParentAlert = kind === "parent-missed-reading";
      try {
        await applicationServer
          .subscribe(reminder.push_subscription)
          .pushTextMessage(JSON.stringify({
            type: kind,
            childId,
            title: isParentAlert ? "Bible reading not marked today" : "Time for Bible reading",
            body: isParentAlert
              ? `${reminder.notification_child_name} has not marked today's Bible reading yet.`
              : "It's time for your daily Bible reading. Open Bible Highlight to read."
          }), { ttl: 3600 });
      } catch (error) {
        if (error instanceof webpush.PushMessageError && error.isGone()) {
          if (kind === "child-reading") {
            const { error: updateError } = await supabase
              .from("family_children")
              .update({ push_subscription: null })
              .eq("id", childId);
            if (updateError) throw updateError;
          } else {
            const { error: deleteError } = await supabase
              .from("family_parent_push_subscriptions")
              .delete()
              .eq("parent_user_id", reminder.target_user_id);
            if (deleteError) throw deleteError;
          }
          const { error: completionError } = await supabase.rpc("complete_family_notification", {
            target_child_id: childId,
            target_delivery_date: reminder.notification_date,
            target_notification_kind: kind,
            was_sent: true
          });
          if (completionError) throw completionError;
          expired += 1;
        } else {
          console.error(`Could not send family notification for child ${childId}:`, error);
          const { error: releaseError } = await supabase.rpc("complete_family_notification", {
            target_child_id: childId,
            target_delivery_date: reminder.notification_date,
            target_notification_kind: kind,
            was_sent: false
          });
          if (releaseError) throw releaseError;
          failed += 1;
        }
        continue;
      }

      const { error: completionError } = await supabase.rpc("complete_family_notification", {
        target_child_id: childId,
        target_delivery_date: reminder.notification_date,
        target_notification_kind: kind,
        was_sent: true
      });
      if (completionError) throw completionError;
      sent += 1;
    }

    return Response.json({ sent, expired, failed });
  } catch (error) {
    console.error("Reading reminder delivery failed:", error);
    return Response.json({ error: "Reminder delivery failed." }, { status: 500 });
  }
});
