import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  GraduationCap,
  History,
  TrendingUp,
  Users,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getAttendanceGrade } from "@/lib/attendance";
import { createClient } from "@/lib/supabase/server";
import type {
  AuditLog,
  ClassEntity,
  Profile,
  Subject,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function MasterOverviewPage() {
  await requireRole("master_admin");
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [
    { data: statsRows },
    { data: subjectsRaw },
    { data: classesRaw },
    { data: todaySessionsRaw },
    { data: profilesRaw },
    { data: recordsRaw },
    { data: auditRaw },
  ] = await Promise.all([
    supabase.rpc("get_master_overview_stats"),
    supabase.from("subjects").select("id, code, name"),
    supabase.from("classes").select("id, name, section, semester, subject_id").order("name"),
    supabase
      .from("class_sessions")
      .select("id, class_id, session_date")
      .eq("session_date", today),
    supabase
      .from("profiles")
      .select("id, full_name, email, roll_number, role, is_active")
      .eq("is_active", true),
    supabase.from("attendance_records").select("student_id, status"),
    supabase
      .from("audit_logs")
      .select("id, actor_name, actor_role, action, entity_type, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const subjects = (subjectsRaw ?? []) as Pick<Subject, "id" | "code" | "name">[];
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const classes = (classesRaw ?? []) as Pick<
    ClassEntity,
    "id" | "name" | "section" | "semester" | "subject_id"
  >[];
  const todaySessions = (todaySessionsRaw ?? []) as {
    id: string;
    class_id: string;
    session_date: string;
  }[];
  const markedClassIds = new Set(todaySessions.map((s) => s.class_id));

  const profiles = (profilesRaw ?? []) as Pick<
    Profile,
    "id" | "full_name" | "email" | "roll_number" | "role" | "is_active"
  >[];
  const students = profiles.filter((p) => p.role === "student");
  const teachersCount = profiles.filter((p) => p.role === "teacher").length;

  const records = (recordsRaw ?? []) as {
    student_id: string;
    status: "present" | "absent";
  }[];

  const statsRow = Array.isArray(statsRows) ? statsRows[0] : statsRows;
  const totalSessions = Number(statsRow?.total_sessions ?? 0);

  const studentCounts = new Map<string, { present: number; held: number }>();
  let totalPresent = 0;
  for (const rec of records) {
    if (rec.status === "present") totalPresent += 1;
    const prev = studentCounts.get(rec.student_id) ?? { present: 0, held: 0 };
    prev.held += 1;
    if (rec.status === "present") prev.present += 1;
    studentCounts.set(rec.student_id, prev);
  }

  const overallPct =
    statsRow?.overall_attendance_pct !== undefined &&
    statsRow?.overall_attendance_pct !== null
      ? Number(statsRow.overall_attendance_pct)
      : records.length > 0
      ? Number(((totalPresent / records.length) * 100).toFixed(1))
      : 0;

  const lowWatchlist = students
    .map((stu) => {
      const c = studentCounts.get(stu.id) ?? { present: 0, held: 0 };
      const pct = c.held > 0 ? Math.round((c.present / c.held) * 100) : null;
      return {
        ...stu,
        present: c.present,
        held: c.held,
        pct,
      };
    })
    .filter((item) => item.pct !== null && item.pct < 75)
    .sort((a, b) => (a.pct ?? 0) - (b.pct ?? 0));

  const recentLogs = (auditRaw ?? []) as Pick<
    AuditLog,
    "id" | "actor_name" | "actor_role" | "action" | "entity_type" | "summary" | "created_at"
  >[];

  const overallGrade = getAttendanceGrade(overallPct);
  const markedTodayCount = classes.filter((c) => markedClassIds.has(c.id)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Institution Overview
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Daily marking coverage, attendance alerts, and recent database activity.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/master/reports"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View Reports
          </Link>
          <Link
            href={`/master/attendance?date=${today}`}
            className={buttonVariants({ size: "sm" })}
          >
            <CalendarCheck2 className="h-4 w-4" />
            Mark Attendance
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Institution Rate</span>
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <p
              className={`font-heading text-2xl sm:text-3xl font-bold mt-2 tabular-nums ${overallGrade.textClass}`}
            >
              {records.length > 0 ? `${overallPct}%` : "—"}
            </p>
            <p className="text-xs text-muted-foreground mt-1 tabular-nums">
              {totalSessions} recorded session{totalSessions === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Today&apos;s Coverage</span>
              <CalendarCheck2 className="h-4 w-4 text-[#4D7C0F]" />
            </div>
            <p className="font-heading text-2xl sm:text-3xl font-bold mt-2 tabular-nums">
              {markedTodayCount}/{classes.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Classes marked today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Active People</span>
              <Users className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="font-heading text-2xl sm:text-3xl font-bold mt-2 tabular-nums">
              {students.length + teachersCount}
            </p>
            <p className="text-xs text-muted-foreground mt-1 tabular-nums">
              {teachersCount} teachers · {students.length} students
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Below 75% Alert</span>
              <AlertTriangle className="h-4 w-4 text-[#be123c]" />
            </div>
            <p
              className={`font-heading text-2xl sm:text-3xl font-bold mt-2 tabular-nums ${
                lowWatchlist.length > 0
                  ? "text-[#be123c]"
                  : "text-[#4D7C0F]"
              }`}
            >
              {lowWatchlist.length}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Students requiring follow-up
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Operational Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Session Coverage */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base">Today&apos;s Session Coverage</CardTitle>
              <CardDescription>
                {today} · Track which classes have completed roll call.
              </CardDescription>
            </div>
            <Link
              href="/master/academics"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 shrink-0"
            >
              Manage Classes
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {classes.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground space-y-2">
                <p>No classes configured yet.</p>
                <Link
                  href="/master/academics"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Create First Class
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {classes.map((cls) => {
                  const subj = subjectMap.get(cls.subject_id);
                  const marked = markedClassIds.has(cls.id);
                  return (
                    <div
                      key={cls.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-muted-foreground">
                            {subj?.code ?? "SUBJ"}
                          </span>
                          <span className="font-medium text-sm truncate">
                            {cls.name}
                          </span>
                          {cls.semester && (
                            <span className="text-xs text-muted-foreground">
                              · {cls.semester}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {subj?.name ?? "Subject"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {marked ? (
                          <Badge variant="lime" className="gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Marked
                          </Badge>
                        ) : (
                          <Badge variant="amber" className="gap-1">
                            <Clock className="h-3 w-3" />
                            Pending
                          </Badge>
                        )}
                        <Link
                          href={`/master/attendance?classId=${cls.id}&date=${today}`}
                          className={buttonVariants({
                            variant: "ghost",
                            size: "sm",
                          })}
                        >
                          {marked ? "Edit" : "Mark"}
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Low Attendance Watchlist */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#be123c]" />
                Below-75% Watchlist
              </CardTitle>
              <CardDescription>
                Students needing immediate attendance recovery.
              </CardDescription>
            </div>
            <Link
              href="/master/reports"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 shrink-0"
            >
              All Reports
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {lowWatchlist.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Every student with recorded sessions is at or above 75%.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {lowWatchlist.slice(0, 6).map((stu) => (
                  <div
                    key={stu.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {stu.full_name}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono truncate">
                        {stu.roll_number ?? stu.email}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-heading text-sm font-bold text-[#be123c] tabular-nums">
                        {stu.pct}%
                      </span>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {stu.present}/{stu.held}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Audit Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              Recent Audit Activity
            </CardTitle>
            <CardDescription>
              Latest database edits recorded automatically via audit triggers.
            </CardDescription>
          </div>
          <Link
            href="/master/history"
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Full History
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No audit events logged yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Badge
                      variant={
                        log.action === "INSERT"
                          ? "lime"
                          : log.action === "UPDATE"
                          ? "amber"
                          : "red"
                      }
                    >
                      {log.action}
                    </Badge>
                    <span className="text-sm truncate">{log.summary}</span>
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0 tabular-nums">
                    {log.actor_name ?? "System"} ·{" "}
                    {new Date(log.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
