import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

interface AnnouncementSubscription {
  user_id: string;
  click_token: string;
  subscription: webpush.PushSubscription;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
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
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const exportedVapidKeys = Deno.env.get("VAPID_KEYS");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !exportedVapidKeys) {
    console.error("Required announcement notification secrets are missing.");
    return jsonResponse({ error: "Announcement notifications are not configured." }, 500);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    return jsonResponse({ error: "Sign in as the owner to send announcements." }, 401);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } }
  });
  const { data: userData, error: authError } = await authClient.auth.getUser();
  const user = userData.user;
  if (authError || !user || user.email?.toLowerCase() !== "v949265289@gmail.com" || !user.email_confirmed_at) {
    return jsonResponse({ error: "Only the confirmed owner can send announcement notifications." }, 403);
  }

  let announcement: { id?: unknown; title?: unknown; body?: unknown };
  try {
    announcement = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid announcement request." }, 400);
  }
  if (
    typeof announcement.id !== "string" ||
    typeof announcement.title !== "string" ||
    announcement.title.trim().length < 1 ||
    announcement.title.length > 120 ||
    typeof announcement.body !== "string" ||
    announcement.body.trim().length < 1 ||
    announcement.body.length > 3000
  ) {
    return jsonResponse({ error: "The announcement title or details are invalid." }, 400);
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
    const { data, error } = await supabase
      .from("announcement_subscriptions")
      .select("user_id,click_token,subscription");
    if (error) throw error;

    let sent = 0;
    let expired = 0;
    let failed = 0;
    for (const subscriber of (data || []) as AnnouncementSubscription[]) {
      if (!isTrustedPushEndpoint(subscriber.subscription.endpoint)) {
        console.error(`Ignoring an untrusted announcement push endpoint for user ${subscriber.user_id}.`);
        const { error: deleteError } = await supabase
          .from("announcement_subscriptions")
          .delete()
          .eq("user_id", subscriber.user_id);
        if (deleteError) throw deleteError;
        failed += 1;
        continue;
      }

      try {
        const { error: receiptError } = await supabase
          .from("announcement_notification_receipts")
          .insert({
            announcement_id: announcement.id,
            click_token: subscriber.click_token
          });
        if (receiptError) throw receiptError;

        await applicationServer
          .subscribe(subscriber.subscription)
          .pushTextMessage(JSON.stringify({
            type: "announcement",
            id: announcement.id,
            title: announcement.title.trim(),
            body: announcement.body.trim(),
            clickTracking: {
              url: `${supabaseUrl}/functions/v1/track-announcement-click`,
              apiKey: anonKey,
              announcementId: announcement.id,
              clickToken: subscriber.click_token
            }
          }), { ttl: 86400 });
        sent += 1;
      } catch (error) {
        const { error: receiptDeleteError } = await supabase
          .from("announcement_notification_receipts")
          .delete()
          .eq("announcement_id", announcement.id)
          .eq("click_token", subscriber.click_token);
        if (receiptDeleteError) throw receiptDeleteError;
        if (error instanceof webpush.PushMessageError && error.isGone()) {
          const { error: deleteError } = await supabase
            .from("announcement_subscriptions")
            .delete()
            .eq("user_id", subscriber.user_id);
          if (deleteError) throw deleteError;
          expired += 1;
        } else {
          console.error(`Could not send an announcement notification to user ${subscriber.user_id}:`, error);
          failed += 1;
        }
      }
    }

    return jsonResponse({ sent, expired, failed });
  } catch (error) {
    console.error("Announcement notification delivery failed:", error);
    return jsonResponse({ error: "Announcement notification delivery failed." }, 500);
  }
});
