import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { requireMasterAdminApi } from "@/lib/master-auth";
import type { Profile, UserRole } from "@/types/database";

const VALID_ROLES: UserRole[] = ["master_admin", "teacher", "student"];

interface CsvUserInput {
  full_name: string;
  email: string;
  role: UserRole;
  password?: string;
  roll_number?: string | null;
  department?: string | null;
}

function splitName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] || fullName;
  const lastName = parts.slice(1).join(" ") || undefined;
  return { firstName, lastName };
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
  const rows: CsvUserInput[] = Array.isArray(body?.rows) ? body.rows : [];

  if (rows.length === 0) {
    return NextResponse.json(
      { error: "Provide at least one row to import." },
      { status: 400 }
    );
  }

  if (rows.length > 200) {
    return NextResponse.json(
      { error: "Maximum 200 rows per CSV import." },
      { status: 400 }
    );
  }

  const clerk = await clerkClient();
  const results: {
    email: string;
    status: "created" | "skipped" | "error";
    message: string;
  }[] = [];
  const createdProfiles: Profile[] = [];

  for (const row of rows) {
    const email = String(row.email ?? "").trim().toLowerCase();
    const fullName = String(row.full_name ?? "").trim();
    const role = String(row.role ?? "").trim().toLowerCase() as UserRole;
    const password = String(row.password ?? "").trim() || "Presently@2026!#";
    const rollNumber = row.roll_number ? String(row.roll_number).trim() : null;
    const department = row.department ? String(row.department).trim() : null;

    if (
      !email ||
      !email.includes("@") ||
      !fullName ||
      !VALID_ROLES.includes(role)
    ) {
      results.push({
        email: email || "(blank)",
        status: "error",
        message: "Missing or invalid email, full_name, or role.",
      });
      continue;
    }

    if (password.length < 8) {
      results.push({
        email,
        status: "error",
        message: "Password must be at least 8 characters.",
      });
      continue;
    }

    const { data: existing } = await auth.supabase
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (existing) {
      results.push({
        email,
        status: "skipped",
        message: "Account already exists.",
      });
      continue;
    }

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
      results.push({
        email,
        status: "error",
        message:
          err instanceof Error ? err.message : "Clerk creation failed.",
      });
      continue;
    }

    const { data: createdProfile, error: profileError } = await auth.supabase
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

    if (profileError || !createdProfile) {
      await clerk.users.deleteUser(clerkUserId).catch(() => null);
      results.push({
        email,
        status: "error",
        message: profileError?.message ?? "Profile creation failed.",
      });
      continue;
    }

    createdProfiles.push(createdProfile as Profile);
    results.push({
      email,
      status: "created",
      message: `Created ${role}`,
    });
  }

  return NextResponse.json({
    createdCount: results.filter((r) => r.status === "created").length,
    skippedCount: results.filter((r) => r.status === "skipped").length,
    failedCount: results.filter((r) => r.status === "error").length,
    createdProfiles,
    results,
  });
}
