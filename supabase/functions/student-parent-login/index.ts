import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const { school_id, branch_id, login_id, password } = await req.json();

    if (
      typeof school_id !== "string" ||
      typeof branch_id !== "string" ||
      typeof login_id !== "string" ||
      typeof password !== "string" ||
      !login_id.trim() ||
      !password
    ) {
      return json({ error: "Branch, ID and password are required." }, 400);
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!url || !serviceKey || !anonKey) {
      console.error("Missing Supabase function configuration");
      return json({ error: "Authentication service is not configured." }, 500);
    }

    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Prefer a branch-specific profile. For the demo, allow the same
    // customer account to enter another selected school's branch as well.
    let { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, full_name, role, branch_id, status")
      .eq("branch_id", branch_id)
      .eq("login_id", login_id.trim())
      .maybeSingle();

    if (!profile && !profileError) {
      const { data: matches, error: lookupError } = await admin
        .from("profiles")
        .select("id, full_name, role, branch_id, status")
        .eq("login_id", login_id.trim())
        .eq("role", "customer")
        .eq("status", "active")
        .limit(2);
      profileError = lookupError;
      if (!lookupError && matches?.length === 1) profile = matches[0];
    }

    if (profileError || !profile || profile.status !== "active" || profile.role !== "customer") {
      return json({ error: "Invalid branch, ID, or password." }, 401);
    }

    const { data: branch } = await admin
      .from("branches")
      .select("id,school_id")
      .eq("id", branch_id)
      .eq("school_id", school_id)
      .eq("status", "active")
      .maybeSingle();

    if (!branch) {
      return json({ error: "Invalid school, branch, ID, or password." }, 401);
    }

    const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(profile.id);

    if (authUserError || !authUser.user?.email) {
      return json({ error: "Invalid school, branch, ID, or password." }, 401);
    }

    const publicClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: sessionData, error: signInError } = await publicClient.auth.signInWithPassword({
      email: authUser.user.email,
      password,
    });

    if (signInError || !sessionData.session) {
      return json({ error: "Invalid school, branch, ID, or password." }, 401);
    }

    // Demo-only convenience: re-scope the single demo customer profile to
    // the branch selected on the homepage/login flow after credentials pass.
    if (profile.branch_id !== branch_id) {
      const { error: scopeError } = await admin
        .from("profiles")
        .update({ branch_id })
        .eq("id", profile.id);
      if (scopeError) {
        console.error("Unable to apply selected demo branch", scopeError);
        return json({ error: "Unable to open the selected school's portal." }, 500);
      }
    }

    return json({
      session: sessionData.session,
      user: {
        id: profile.id,
        full_name: profile.full_name,
        role: profile.role,
        branch_id: profile.branch_id,
        login_id: login_id.trim(),
      },
    });
  } catch (error) {
    console.error("student-parent-login error", error);
    return json({ error: "Unable to sign in right now. Please try again." }, 500);
  }
});
