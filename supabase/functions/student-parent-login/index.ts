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
    const body = await req.json();
    const schoolId = body.school_id;
    const branchId = body.branch_id;
    const loginId = String(body.login_id ?? body.parent_id ?? "").trim();
    const password = body.password;

    if (
      typeof schoolId !== "string" ||
      typeof branchId !== "string" ||
      !loginId ||
      typeof password !== "string" ||
      !password
    ) {
      return json({ error: "Branch, Parent ID and password are required." }, 400);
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

    // Confirm the requested branch belongs to the selected school and is active.
    const { data: branch, error: branchError } = await admin
      .from("branches")
      .select("id, school_id")
      .eq("id", branchId)
      .eq("school_id", schoolId)
      .eq("status", "active")
      .maybeSingle();

    if (branchError || !branch) {
      return json({ error: "The selected branch is not available." }, 401);
    }

    // The two demo parent accounts are shared across all active branches.
    // Resolve the account by Parent ID, not by the branch it was originally created under.
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id, full_name, login_id, role, branch_id, status")
      .eq("login_id", loginId)
      .eq("role", "customer")
      .eq("status", "active")
      .maybeSingle();

    if (profileError || !profile) {
      return json({ error: "Invalid Parent ID or password." }, 401);
    }

    const { data: links, error: linksError } = await admin
      .from("parent_student_links")
      .select("student_id")
      .eq("parent_user_id", profile.id);

    if (linksError || !links?.length) {
      return json({ error: "This Parent ID has no students linked to it." }, 401);
    }

    const { data: authUser, error: authUserError } =
      await admin.auth.admin.getUserById(profile.id);
    if (authUserError || !authUser.user?.email) {
      return json({ error: "Parent login is not configured." }, 401);
    }

    const publicClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: sessionData, error: signInError } =
      await publicClient.auth.signInWithPassword({
        email: authUser.user.email,
        password,
      });

    if (signInError || !sessionData.session) {
      return json({ error: "Invalid Parent ID or password." }, 401);
    }

    // Scope this demo account to the branch selected for this portal session.
    // This happens only after the password has been verified.
    if (profile.branch_id !== branchId) {
      const { error: scopeError } = await admin
        .from("profiles")
        .update({ branch_id: branchId })
        .eq("id", profile.id);
      if (scopeError) {
        console.error("Unable to apply selected branch to demo parent", scopeError);
        return json({ error: "Unable to open the selected branch portal." }, 500);
      }
    }

    return json({
      session: sessionData.session,
      user: {
        id: profile.id,
        full_name: profile.full_name,
        role: "parent",
        branch_id: branchId,
        parent_id: profile.login_id,
        login_id: profile.login_id,
        children: links.map((link: { student_id: string }) => link.student_id),
      },
    });
  } catch (error) {
    console.error("student-parent-login error", error);
    return json({ error: "Unable to sign in right now. Please try again." }, 500);
  }
});
