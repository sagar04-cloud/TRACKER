import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { requireMasterAdminApi } from "@/lib/master-auth";
import type { UserRole } from "@/types/database";

const VALID_ROLES: UserRole[] = ["master_admin", "teacher", "student"];

function splitName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] || fullName;
  const lastName = parts.slice(1).join(" ") || undefined;
  return { firstName, lastName };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireMasterAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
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

  const { data: existing, error: fetchErr } = await auth.supabase
    .from("profiles")
    .select("id, clerk_user_id")
    .eq("id", id)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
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

  if (
    existing.clerk_user_id &&
    process.env.CLERK_SECRET_KEY &&
    (updates.full_name ||
      updates.role ||
      (typeof body.password === "string" && body.password.length > 0))
  ) {
    const clerk = await clerkClient();
    const clerkPayload: Record<string, unknown> = {};

    if (typeof updates.full_name === "string") {
      const { firstName, lastName } = splitName(updates.full_name);
      clerkPayload.firstName = firstName;
      if (lastName !== undefined) clerkPayload.lastName = lastName;
    }
    if (typeof updates.role === "string") {
      clerkPayload.publicMetadata = { role: updates.role };
    }
    if (typeof body.password === "string" && body.password.length > 0) {
      if (body.password.length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters." },
          { status: 400 }
        );
      }
      clerkPayload.password = body.password;
    }

    try {
      await clerk.users.updateUser(existing.clerk_user_id, clerkPayload);
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Failed to update Clerk user.",
        },
        { status: 400 }
      );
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

  const { data: existing } = await auth.supabase
    .from("profiles")
    .select("clerk_user_id")
    .eq("id", id)
    .maybeSingle();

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

  if (existing?.clerk_user_id && process.env.CLERK_SECRET_KEY) {
    const clerk = await clerkClient();
    await clerk.users.deleteUser(existing.clerk_user_id).catch(() => null);
  }

  return NextResponse.json({ deleted: true });
}
