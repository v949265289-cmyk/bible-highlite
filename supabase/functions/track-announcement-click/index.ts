import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders });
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
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Required announcement click tracking configuration is missing.");
    return jsonResponse({ error: "Announcement click tracking is not configured." }, 500);
  }
  if (request.headers.get("apikey") !== anonKey) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }

  let click: { announcementId?: unknown; clickToken?: unknown };
  try {
    click = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid click request." }, 400);
  }
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (
    typeof click.announcementId !== "string" ||
    !uuidPattern.test(click.announcementId) ||
    typeof click.clickToken !== "string" ||
    !uuidPattern.test(click.clickToken)
  ) {
    return jsonResponse({ error: "Invalid click request." }, 400);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const { error } = await supabase
    .from("announcement_notification_receipts")
    .update({ clicked_at: new Date().toISOString() })
    .eq("announcement_id", click.announcementId)
    .eq("click_token", click.clickToken)
    .is("clicked_at", null);
  if (error) {
    console.error("Announcement click could not be recorded:", error);
    return jsonResponse({ error: "Announcement click could not be recorded." }, 500);
  }
  return jsonResponse({ recorded: true });
});
