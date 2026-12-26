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

function formatClerkError(err: unknown): string {
  if (
    err &&
    typeof err === "object" &&
    "errors" in err &&
    Array.isArray((err as { errors?: unknown[] }).errors)
  ) {
    const first = (err as { errors: { longMessage?: string; message?: string }[] })
      .errors[0];
    if (first?.longMessage) return first.longMessage;
    if (first?.message) return first.message;
  }
  return err instanceof Error ? err.message : "Clerk user operation failed.";
}

export async function POST(request: Request) {
  const auth = await requireMasterAdminApi();
  if (!auth.ok) return auth.response;

  if (!process.env.CLERK_SECRET_KEY) {
    return NextResponse.json(
      { error: "CLERK_SECRET_KEY is not configured." },
      { status: 500 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const fullName = String(body.full_name ?? "").trim();
  const role = String(body.role ?? "") as UserRole;
  const rollNumber = body.roll_number ? String(body.roll_number).trim() : null;
  const department = body.department ? String(body.department).trim() : null;

  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "A valid email is required." },
      { status: 400 }
    );
  }
  if (!fullName) {
    return NextResponse.json(
      { error: "Full name is required." },
      { status: 400 }
    );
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

  const clerk = await clerkClient();
  const { firstName, lastName } = splitName(fullName);

  let clerkUserId: string;
  try {
    const clerkUser = await clerk.users.createUser({
      emailAddress: [email],
      password,
      firstName,
      lastName,
      publicMetadata: { role },
    });
    clerkUserId = clerkUser.id;
  } catch (err) {
    return NextResponse.json(
      { error: formatClerkError(err) },
      { status: 400 }
    );
  }

  const { data: profile, error: profileError } = await auth.supabase
    .from("profiles")
    .insert({
      clerk_user_id: clerkUserId,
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
    await clerk.users.deleteUser(clerkUserId).catch(() => null);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ profile }, { status: 201 });
}
