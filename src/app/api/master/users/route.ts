import { NextResponse } from "next/server";
import { requireMasterAdminApi } from "@/lib/master-auth";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

const VALID_ROLES: UserRole[] = ["master_admin", "teacher", "student"];

export async function POST(request: Request) {
  const auth = await requireMasterAdminApi();
  if (!auth.ok) return auth.response;

  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "Server admin key (SUPABASE_SERVICE_ROLE_KEY) is not configured." },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const fullName = String(body.full_name ?? "").trim();
  const role = String(body.role ?? "") as UserRole;
  const rollNumber = body.roll_number ? String(body.roll_number).trim() : null;
  const department = body.department ? String(body.department).trim() : null;

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "A valid email is required." }, { status: 400 });
  }
  if (!fullName) {
    return NextResponse.json({ error: "Full name is required." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 }
    );
  }
  if (!VALID_ROLES.includes(role)) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role },
  });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "Failed to create auth user." },
      { status: 400 }
    );
  }

  // Insert profile via authenticated master_admin client so auth.uid() populates audit_logs
  const { data: profile, error: profileError } = await auth.supabase
    .from("profiles")
    .insert({
      id: created.user.id,
      email,
      full_name: fullName,
      role,
      roll_number: role === "student" ? rollNumber : null,
      department,
      is_active: true,
    })
    .select("*")
    .single();

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ profile }, { status: 201 });
}
