import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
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
  const authorization = request.headers.get("Authorization");
  const accessToken = authorization && authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !accessToken) {
    console.error("Required child-device linking configuration is missing.");
    return jsonResponse({ error: "Child-device linking is not configured." }, 500);
  }

  try {
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
    const { data: userData, error: userError } = await userClient.auth.getUser(accessToken);
    if (userError || !userData.user || userData.user.is_anonymous !== true) {
      return jsonResponse({ error: "A child device session is required." }, 401);
    }

    const requestBody = await request.json();
    const code = typeof requestBody.code === "string" ? requestBody.code.trim().toUpperCase() : "";
    if (!/^[0-9A-F]{12}$/.test(code)) {
      return jsonResponse({ error: "Enter the 12-character child-device code." }, 400);
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
    const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: linkedProfiles, error: linkError } = await serviceClient.rpc("claim_family_device_link", {
      target_token_hash: tokenHash,
      target_device_user_id: userData.user.id
    });
    if (linkError) {
      return jsonResponse({ error: linkError.message }, 400);
    }
    const linkedProfile = linkedProfiles && linkedProfiles[0];
    if (!linkedProfile) {
      return jsonResponse({ error: "The child profile could not be linked." }, 500);
    }
    return jsonResponse({
      child: { id: linkedProfile.linked_child_id, name: linkedProfile.linked_child_name }
    });
  } catch (error) {
    console.error("Child-device linking failed:", error);
    return jsonResponse({ error: "Child-device linking failed." }, 500);
  }
});
