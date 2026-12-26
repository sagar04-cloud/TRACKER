"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Loader2,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import type { Profile, UserRole } from "@/types/database";
import { downloadCsv } from "@/lib/attendance";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface ParsedCsvRow {
  full_name: string;
  email: string;
  role: string;
  password: string;
  roll_number: string;
  department: string;
  valid: boolean;
  reason?: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseUsersCsv(text: string): ParsedCsvRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstCells = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCells.includes("email") || firstCells.includes("full_name");

  const headerIndex = new Map<string, number>();
  if (hasHeader) {
    firstCells.forEach((h, i) => headerIndex.set(h, i));
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.map((line) => {
    const cells = parseCsvLine(line);
    const get = (key: string, fallbackIdx: number) => {
      const idx = headerIndex.has(key) ? headerIndex.get(key)! : fallbackIdx;
      return (cells[idx] ?? "").trim();
    };

    const full_name = get("full_name", 0);
    const email = get("email", 1).toLowerCase();
    const role = get("role", 2).toLowerCase();
    const password = get("password", 3) || "Presently@2026!#";
    const roll_number = get("roll_number", 4);
    const department = get("department", 5);

    let reason: string | undefined;
    if (!full_name) reason = "Missing name";
    else if (!email.includes("@")) reason = "Invalid email";
    else if (!["teacher", "student", "master_admin"].includes(role))
      reason = "Role must be teacher, student, or master_admin";
    else if (password.length < 8) reason = "Password < 8 chars";

    return {
      full_name,
      email,
      role,
      password,
      roll_number,
      department,
      valid: !reason,
      reason,
    };
  });
}

type FilterTab = "all" | "teachers" | "students" | "admins";

function resolveInitialTab(tab?: string): FilterTab {
  if (tab === "teachers") return "teachers";
  if (tab === "students") return "students";
  if (tab === "admins") return "admins";
  return "all";
}

export function UsersManager({
  initialUsers,
  currentAdminId,
  userClassesMap,
  initialTab,
  initialAction,
}: {
  initialUsers: Profile[];
  currentAdminId: string;
  userClassesMap: Record<string, string[]>;
  initialTab?: string;
  initialAction?: string;
}) {
  const [users, setUsers] = React.useState<Profile[]>(initialUsers);
  const [tab, setTab] = React.useState<FilterTab>(() =>
    resolveInitialTab(initialTab)
  );
  const [search, setSearch] = React.useState("");
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Create / Edit form state (supports pre-selected teacher or student creation)
  const [showForm, setShowForm] = React.useState<boolean>(
    initialAction === "add"
  );
  const [editingUser, setEditingUser] = React.useState<Profile | null>(null);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<UserRole>(() =>
    initialTab === "teachers" ? "teacher" : "student"
  );
  const [password, setPassword] = React.useState("");
  const [rollNumber, setRollNumber] = React.useState("");
  const [department, setDepartment] = React.useState("Computer Science");
  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<Profile | null>(
    null
  );

  // CSV import state
  const [showCsv, setShowCsv] = React.useState(false);
  const [csvText, setCsvText] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [importSummary, setImportSummary] = React.useState<{
    createdCount: number;
    skippedCount: number;
    failedCount: number;
    results: { email: string; status: string; message: string }[];
  } | null>(null);

  const parsedCsv = React.useMemo(() => parseUsersCsv(csvText), [csvText]);

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.roll_number ?? "").toLowerCase().includes(q) ||
        (u.department ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, search]);

  const teachers = React.useMemo(
    () => filteredUsers.filter((u) => u.role === "teacher"),
    [filteredUsers]
  );
  const students = React.useMemo(
    () => filteredUsers.filter((u) => u.role === "student"),
    [filteredUsers]
  );
  const admins = React.useMemo(
    () => filteredUsers.filter((u) => u.role === "master_admin"),
    [filteredUsers]
  );

  function openCreateForRole(targetRole: UserRole) {
    setEditingUser(null);
    setFullName("");
    setEmail("");
    setRole(targetRole);
    setPassword("");
    setRollNumber("");
    setDepartment(
      targetRole === "master_admin" ? "Administration" : "Computer Science"
    );
    setShowForm(true);
    setShowCsv(false);
    setBanner(null);
  }

  function openEdit(u: Profile) {
    setEditingUser(u);
    setFullName(u.full_name);
    setEmail(u.email);
    setRole(u.role);
    setPassword("");
    setRollNumber(u.roll_number ?? "");
    setDepartment(u.department ?? "");
    setShowForm(true);
    setShowCsv(false);
    setBanner(null);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);

    try {
      if (editingUser) {
        const res = await fetch(`/api/master/users/${editingUser.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            role,
            roll_number: role === "student" ? rollNumber : null,
            department,
            ...(password.trim() ? { password } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to update account.");

        setUsers((prev) =>
          prev.map((u) => (u.id === editingUser.id ? data.profile : u))
        );
        setBanner({
          type: "success",
          text: `Updated ${data.profile.full_name}.`,
        });
        setShowForm(false);
      } else {
        const res = await fetch("/api/master/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName,
            email,
            password,
            role,
            roll_number: role === "student" ? rollNumber : null,
            department,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to create account.");

        setUsers((prev) => [data.profile, ...prev]);
        setBanner({
          type: "success",
          text: `Created ${data.profile.role.replace("_", " ")} account for ${data.profile.full_name}.`,
        });
        setShowForm(false);
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Operation failed.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(u: Profile) {
    // Optimistic flip for instant responsiveness
    const previous = u.is_active;
    setUsers((prev) =>
      prev.map((item) =>
        item.id === u.id ? { ...item, is_active: !previous } : item
      )
    );
    setBusyId(u.id);
    setBanner(null);

    try {
      const res = await fetch(`/api/master/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !previous }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update status.");

      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? data.profile : item))
      );
      setBanner({
        type: "success",
        text: `${u.full_name} is now ${data.profile.is_active ? "active" : "inactive"}.`,
      });
    } catch (err) {
      // Rollback on failure
      setUsers((prev) =>
        prev.map((item) =>
          item.id === u.id ? { ...item, is_active: previous } : item
        )
      );
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update status.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeleteUser() {
    if (!pendingDelete) return;
    const u = pendingDelete;
    setBusyId(u.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/master/users/${u.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete user.");

      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      setPendingDelete(null);
      setBanner({ type: "success", text: `Deleted ${u.full_name}.` });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setImportSummary(null);
  }

  async function handleCsvImport() {
    const validRows = parsedCsv.filter((r) => r.valid);
    if (validRows.length === 0) return;

    setImporting(true);
    setBanner(null);
    setImportSummary(null);
    try {
      const res = await fetch("/api/master/users/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: validRows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "CSV import failed.");

      if (Array.isArray(data.createdProfiles) && data.createdProfiles.length > 0) {
        setUsers((prev) => [...data.createdProfiles, ...prev]);
      }
      setImportSummary(data);
      setBanner({
        type: "success",
        text: `Imported ${data.createdCount} account(s), skipped ${data.skippedCount}, failed ${data.failedCount}.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "CSV import failed.",
      });
    } finally {
      setImporting(false);
    }
  }

  function downloadTemplate() {
    downloadCsv(
      "presently-users-template.csv",
      ["full_name", "email", "role", "password", "roll_number", "department"],
      [
        [
          "Ananya Rao",
          "ananya.rao@presently.edu",
          "student",
          "Presently@2026!#",
          "CS2026-007",
          "Computer Science",
        ],
        [
          "Prof. Vikram Singh",
          "vikram.singh@presently.edu",
          "teacher",
          "Presently@2026!#",
          "",
          "Computer Science",
        ],
      ]
    );
  }

  function renderUserCard(u: Profile) {
    const isSelf = u.id === currentAdminId;
    const isBusy = busyId === u.id;
    const classes = userClassesMap[u.id] ?? [];

    return (
      <Card
        key={u.id}
        className={`hover:border-primary/40 ${!u.is_active ? "opacity-65" : ""}`}
      >
        <CardContent className="p-4 sm:p-5 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-heading font-semibold text-base truncate">
                {u.full_name}
              </span>
              <Badge
                variant={
                  u.role === "master_admin"
                    ? "default"
                    : u.role === "teacher"
                    ? "lime"
                    : "secondary"
                }
              >
                {u.role === "master_admin"
                  ? "Master Admin"
                  : u.role === "teacher"
                  ? "Teacher"
                  : "Student"}
              </Badge>
              {!u.is_active && <Badge variant="red">Inactive</Badge>}
            </div>

            <p className="text-xs text-muted-foreground truncate">{u.email}</p>

            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              {u.roll_number && (
                <span className="font-mono text-foreground/90 bg-secondary/80 px-2 py-0.5 rounded-md">
                  {u.roll_number}
                </span>
              )}
              {u.department && <span>{u.department}</span>}
            </div>

            {u.role !== "master_admin" && (
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {classes.length > 0 ? (
                  classes.map((cname) => (
                    <span
                      key={cname}
                      className="text-[11px] rounded-lg border border-border bg-background px-2.5 py-0.5 text-muted-foreground"
                    >
                      {cname}
                    </span>
                  ))
                ) : (
                  <Link
                    href="/master/academics"
                    className="text-[11px] text-primary hover:underline"
                  >
                    + Assign to class
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => openEdit(u)}
              aria-label={`Modify ${u.full_name}`}
              title="Modify user"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            {!isSelf && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isBusy}
                  onClick={() => toggleActive(u)}
                  aria-label={
                    u.is_active
                      ? `Deactivate ${u.full_name}`
                      : `Activate ${u.full_name}`
                  }
                  title={u.is_active ? "Deactivate" : "Activate"}
                >
                  {u.is_active ? (
                    <UserX className="h-4 w-4 text-amber-600" />
                  ) : (
                    <UserCheck className="h-4 w-4 text-[#4D7C0F]" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isBusy}
                  onClick={() => setPendingDelete(u)}
                  aria-label={`Delete ${u.full_name}`}
                  title="Delete user"
                >
                  <Trash2 className="h-4 w-4 text-[#FF5C7A]" />
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  function renderUsersTable(list: Profile[], showRoll: boolean) {
    return (
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-xs text-muted-foreground">
              <tr>
                <th className="text-left font-medium px-4 py-3">Name</th>
                <th className="text-left font-medium px-4 py-3">Email</th>
                {showRoll && (
                  <th className="text-left font-medium px-4 py-3">Roll No.</th>
                )}
                <th className="text-left font-medium px-4 py-3">Department</th>
                <th className="text-left font-medium px-4 py-3">Classes</th>
                <th className="text-left font-medium px-4 py-3">Status</th>
                <th className="text-right font-medium px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((u) => {
                const isSelf = u.id === currentAdminId;
                const isBusy = busyId === u.id;
                const classes = userClassesMap[u.id] ?? [];

                return (
                  <tr
                    key={u.id}
                    className={`hover:bg-secondary/25 transition-colors ${
                      !u.is_active ? "opacity-65" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-medium">
                      <span className="font-heading">{u.full_name}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {u.email}
                    </td>
                    {showRoll && (
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {u.roll_number ?? "—"}
                      </td>
                    )}
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {u.department ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {u.role === "master_admin" ? (
                        <span className="text-xs text-muted-foreground">
                          All access
                        </span>
                      ) : classes.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {classes.map((cname) => (
                            <span
                              key={cname}
                              className="text-[11px] rounded-md border border-border bg-background px-2 py-0.5 text-muted-foreground"
                            >
                              {cname}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <Link
                          href="/master/academics"
                          className="text-xs text-primary hover:underline"
                        >
                          + Assign
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {u.is_active ? (
                        <Badge variant="lime">Active</Badge>
                      ) : (
                        <Badge variant="red">Inactive</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(u)}
                          aria-label={`Modify ${u.full_name}`}
                          title="Modify user"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {!isSelf && (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isBusy}
                              onClick={() => toggleActive(u)}
                              aria-label={
                                u.is_active
                                  ? `Deactivate ${u.full_name}`
                                  : `Activate ${u.full_name}`
                              }
                              title={u.is_active ? "Deactivate" : "Activate"}
                            >
                              {u.is_active ? (
                                <UserX className="h-4 w-4 text-amber-600" />
                              ) : (
                                <UserCheck className="h-4 w-4 text-[#4D7C0F]" />
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={isBusy}
                              onClick={() => setPendingDelete(u)}
                              aria-label={`Delete ${u.full_name}`}
                              title="Delete user"
                            >
                              <Trash2 className="h-4 w-4 text-[#FF5C7A]" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Teachers & Students
          </h1>
          <p className="text-sm text-muted-foreground">
            Dedicated sections to add teachers, add or modify students, and
            bulk-import accounts via CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="lime"
            onClick={() => openCreateForRole("teacher")}
          >
            <UserPlus className="h-4 w-4" />
            Add Teacher
          </Button>
          <Button type="button" onClick={() => openCreateForRole("student")}>
            <GraduationCap className="h-4 w-4" />
            Add Student
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowCsv((prev) => !prev);
              setShowForm(false);
              setImportSummary(null);
            }}
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-[#65a30d]/40 bg-[#84cc16]/12 text-[#3f6212]"
              : "border-[#FF5C7A]/40 bg-[#FF5C7A]/12 text-[#be123c]"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Create / Modify Teacher or Student Form */}
      {showForm && (
        <Card className="border-primary/45 shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                {editingUser
                  ? `Modify ${editingUser.role === "teacher" ? "Teacher" : editingUser.role === "student" ? "Student" : "Admin"}: ${editingUser.full_name}`
                  : role === "teacher"
                  ? "Add New Teacher"
                  : role === "student"
                  ? "Add New Student"
                  : "Add Master Admin"}
              </CardTitle>
              <CardDescription>
                {editingUser
                  ? "Update name, role, roll number, department, or reset password."
                  : "Creates a verified institutional login immediately."}
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowForm(false)}
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveUser}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="user-name">Full Name</Label>
                <Input
                  id="user-name"
                  name="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={
                    role === "teacher" ? "Prof. Marcus Chen" : "Aarav Sharma"
                  }
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-email">Email</Label>
                <Input
                  id="user-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@presently.edu"
                  disabled={Boolean(editingUser)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-role">Account Role</Label>
                <select
                  id="user-role"
                  name="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="teacher">Teacher (Admin)</option>
                  <option value="student">Student</option>
                  <option value="master_admin">Master Admin</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="user-password">
                  {editingUser ? "New Password (optional)" : "Initial Password"}
                </Label>
                <Input
                  id="user-password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    editingUser ? "Leave blank to keep current" : "Min 8 characters"
                  }
                  required={!editingUser}
                  minLength={password ? 8 : undefined}
                />
              </div>

              {role === "student" && (
                <div className="space-y-1.5">
                  <Label htmlFor="user-roll">Roll Number</Label>
                  <Input
                    id="user-roll"
                    name="roll_number"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="CS2026-007"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="user-dept">Department</Label>
                <Input
                  id="user-dept"
                  name="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Computer Science"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingUser
                    ? "Save Changes"
                    : role === "teacher"
                    ? "Create Teacher"
                    : role === "student"
                    ? "Create Student"
                    : "Create Admin"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* CSV Bulk Import */}
      {showCsv && (
        <Card className="border-primary/40 shadow-lg">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                Bulk CSV Account Import
              </CardTitle>
              <CardDescription>
                Columns:{" "}
                <code>
                  full_name, email, role, password, roll_number, department
                </code>
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={downloadTemplate}
              >
                <Download className="h-3.5 w-3.5" />
                Template CSV
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowCsv(false)}
                aria-label="Close CSV import"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <Input
                id="csv-file-upload"
                name="csv_file"
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFile}
                aria-label="Upload CSV file"
                className="max-w-sm"
              />
              <span className="text-xs text-muted-foreground">
                Or paste CSV lines directly below
              </span>
            </div>

            <textarea
              id="csv-paste-input"
              name="csv_text"
              aria-label="CSV content"
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setImportSummary(null);
              }}
              placeholder={
                "full_name,email,role,password,roll_number,department\nAnanya Rao,ananya@presently.edu,student,Presently@2026!#,CS2026-007,Computer Science"
              }
              className="w-full rounded-xl border border-input bg-background p-3 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            {parsedCsv.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">
                    Preview ({parsedCsv.filter((r) => r.valid).length} valid /{" "}
                    {parsedCsv.length} total rows)
                  </span>
                  <Button
                    type="button"
                    variant="lime"
                    size="sm"
                    disabled={
                      importing ||
                      parsedCsv.filter((r) => r.valid).length === 0
                    }
                    onClick={handleCsvImport}
                  >
                    {importing && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Import Valid Rows
                  </Button>
                </div>

                <div className="max-h-52 overflow-auto rounded-xl border border-border">
                  <table className="w-full text-xs">
                    <thead className="bg-secondary/70 text-muted-foreground">
                      <tr>
                        <th className="text-left px-3 py-2">Name</th>
                        <th className="text-left px-3 py-2">Email</th>
                        <th className="text-left px-3 py-2">Role</th>
                        <th className="text-left px-3 py-2">Roll No</th>
                        <th className="text-left px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parsedCsv.map((r, i) => (
                        <tr key={`${r.email}-${i}`}>
                          <td className="px-3 py-2 font-medium">
                            {r.full_name}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {r.email}
                          </td>
                          <td className="px-3 py-2">{r.role}</td>
                          <td className="px-3 py-2 font-mono">
                            {r.roll_number || "—"}
                          </td>
                          <td className="px-3 py-2">
                            {r.valid ? (
                              <Badge variant="lime">Ready</Badge>
                            ) : (
                              <Badge variant="red">{r.reason}</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {importSummary && (
              <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-1.5 text-xs">
                <p className="font-semibold">Import Results</p>
                {importSummary.results.map((res, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span className="font-mono">{res.email}</span>
                    <Badge
                      variant={
                        res.status === "created"
                          ? "lime"
                          : res.status === "skipped"
                          ? "amber"
                          : "red"
                      }
                    >
                      {res.message}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              {
                key: "all",
                label: `All Sections (${filteredUsers.length})`,
              },
              { key: "teachers", label: `Teachers (${teachers.length})` },
              { key: "students", label: `Students (${students.length})` },
              { key: "admins", label: `Admins (${admins.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium transition-all cursor-pointer ${
                tab === item.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            id="users-search"
            name="users_search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, roll no..."
            aria-label="Search teachers and students"
            className="pl-9"
          />
        </div>
      </div>

      {/* Section 1: Teachers */}
      {(tab === "all" || tab === "teachers") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-[#4D7C0F]" />
              <h2 className="font-heading text-lg font-semibold">
                Teachers ({teachers.length})
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openCreateForRole("teacher")}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Teacher
            </Button>
          </div>
          {teachers.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No teachers match your search.
              </CardContent>
            </Card>
          ) : (
            <>
              {renderUsersTable(teachers, false)}
              <div className="md:hidden grid grid-cols-1 gap-3">
                {teachers.map(renderUserCard)}
              </div>
            </>
          )}
        </section>
      )}

      {/* Section 2: Students */}
      {(tab === "all" || tab === "students") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              <h2 className="font-heading text-lg font-semibold">
                Students ({students.length})
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openCreateForRole("student")}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Add Student
            </Button>
          </div>
          {students.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No students match your search.
              </CardContent>
            </Card>
          ) : (
            <>
              {renderUsersTable(students, true)}
              <div className="md:hidden grid grid-cols-1 gap-3">
                {students.map(renderUserCard)}
              </div>
            </>
          )}
        </section>
      )}

      {/* Section 3: Master Admins */}
      {(tab === "all" || tab === "admins") && admins.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="font-heading text-lg font-semibold">
              Master Admins ({admins.length})
            </h2>
          </div>
          {renderUsersTable(admins, false)}
          <div className="md:hidden grid grid-cols-1 gap-3">
            {admins.map(renderUserCard)}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete user account?"
        description={
          pendingDelete
            ? `Permanently delete ${pendingDelete.full_name} (${pendingDelete.email})? This removes their access and cannot be undone.`
            : ""
        }
        confirmLabel="Delete Account"
        destructive
        busy={Boolean(pendingDelete && busyId === pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDeleteUser}
      />
    </div>
  );
}
