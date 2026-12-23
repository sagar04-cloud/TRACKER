import { NextResponse } from "next/server";
import { requireMasterAdminApi } from "@/lib/master-auth";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

const VALID_ROLES: UserRole[] = ["master_admin", "teacher", "student"];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireMasterAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (id === auth.profile.id && body.is_active === false) {
    return NextResponse.json(
      { error: "You cannot deactivate your own Master Admin account." },
      { status: 400 }
    );
  }

  if (id === auth.profile.id && body.role && body.role !== "master_admin") {
    return NextResponse.json(
      { error: "You cannot demote your own Master Admin role." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.full_name === "string" && body.full_name.trim()) {
    updates.full_name = body.full_name.trim();
  }
  if (typeof body.role === "string") {
    if (!VALID_ROLES.includes(body.role as UserRole)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }
    updates.role = body.role;
  }
  if ("roll_number" in body) {
    updates.roll_number = body.roll_number
      ? String(body.roll_number).trim()
      : null;
  }
  if ("department" in body) {
    updates.department = body.department ? String(body.department).trim() : null;
  }
  if (typeof body.is_active === "boolean") {
    updates.is_active = body.is_active;
  }

  if (typeof body.password === "string" && body.password.length > 0) {
    if (body.password.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      );
    }
    if (!isAdminConfigured()) {
      return NextResponse.json(
        { error: "Server admin key is not configured." },
        { status: 500 }
      );
    }
    const admin = createAdminClient();
    const { error: pwErr } = await admin.auth.admin.updateUserById(id, {
      password: body.password,
    });
    if (pwErr) {
      return NextResponse.json({ error: pwErr.message }, { status: 400 });
    }
  }

  const { data: profile, error } = await auth.supabase
    .from("profiles")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ profile });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireMasterAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await params;

  if (id === auth.profile.id) {
    return NextResponse.json(
      { error: "You cannot delete your own account." },
      { status: 400 }
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "Server admin key is not configured." },
      { status: 500 }
    );
  }

  // Delete profile first via master_admin client so audit_logs records the actor
  const { error: profileDeleteError } = await auth.supabase
    .from("profiles")
    .delete()
    .eq("id", id);

  if (profileDeleteError) {
    return NextResponse.json(
      { error: profileDeleteError.message },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { error: authDeleteError } = await admin.auth.admin.deleteUser(id);

  if (authDeleteError) {
    return NextResponse.json(
      { error: authDeleteError.message },
      { status: 400 }
    );
  }

  return NextResponse.json({ deleted: true });
}
