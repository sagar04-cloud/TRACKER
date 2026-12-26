import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  GraduationCap,
  History,
  UserPlus,
  Users,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function MasterOverviewPage() {
  const profile = await requireRole("master_admin");
  const supabase = await createClient();

  const [rpcRes, auditRes] = await Promise.all([
    supabase.rpc("get_master_overview_stats"),
    supabase
      .from("audit_logs")
      .select("id, actor_name, action, entity_type, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  let teachersCount = 0;
  let studentsCount = 0;
  let subjectsCount = 0;
  let classesCount = 0;
  let sessionsCount = 0;
  let overallPct = 0;

  if (!rpcRes.error && rpcRes.data) {
    const d = rpcRes.data as {
      teachers: number;
      students: number;
      subjects: number;
      classes: number;
      sessions: number;
      overall_pct: number;
    };
    teachersCount = d.teachers ?? 0;
    studentsCount = d.students ?? 0;
    subjectsCount = d.subjects ?? 0;
    classesCount = d.classes ?? 0;
    sessionsCount = d.sessions ?? 0;
    overallPct = d.overall_pct ?? 0;
  } else {
    // Graceful fallback if 003_clerk_auth.sql RPC hasn't been applied yet
    const [tRes, sRes, subRes, clsRes, sessRes, recRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "teacher"),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "student"),
      supabase.from("subjects").select("id", { count: "exact", head: true }),
      supabase.from("classes").select("id", { count: "exact", head: true }),
      supabase
        .from("class_sessions")
        .select("id", { count: "exact", head: true }),
      supabase.from("attendance_records").select("status"),
    ]);
    teachersCount = tRes.count ?? 0;
    studentsCount = sRes.count ?? 0;
    subjectsCount = subRes.count ?? 0;
    classesCount = clsRes.count ?? 0;
    sessionsCount = sessRes.count ?? 0;
    const records = recRes.data ?? [];
    const present = records.filter((r) => r.status === "present").length;
    overallPct =
      records.length > 0 ? Math.round((present / records.length) * 100) : 0;
  }

  const firstName = profile.full_name.split(/\s+/)[0] || profile.full_name;
  const stats = [
    {
      label: "Overall Rate",
      value: `${overallPct}%`,
      accent:
        overallPct >= 90
          ? "text-emerald-700 dark:text-[#4ADE80]"
          : overallPct >= 75
          ? "text-amber-700 dark:text-[#FBBF24]"
          : "text-[#be123c] dark:text-[#FF5C7A]",
    },
    { label: "Teachers", value: teachersCount, accent: "text-primary" },
    {
      label: "Students",
      value: studentsCount,
      accent: "text-emerald-700 dark:text-[#4ADE80]",
    },
    { label: "Subjects", value: subjectsCount, accent: "text-foreground" },
    { label: "Classes", value: classesCount, accent: "text-foreground" },
    { label: "Sessions Held", value: sessionsCount, accent: "text-primary" },
  ];

  const quickActions = [
    {
      title: "Add & Manage Teachers",
      desc: "Create teacher accounts, update details, or reset passwords.",
      href: "/master/users?tab=teachers&action=add",
      Icon: UserPlus,
      iconBg: "bg-emerald-500/15 border-emerald-500/35",
      accent: "text-emerald-700 dark:text-[#4ADE80]",
    },
    {
      title: "Add & Modify Students",
      desc: "Create student accounts, edit roll numbers, or import CSV.",
      href: "/master/users?tab=students&action=add",
      Icon: GraduationCap,
      iconBg: "bg-primary/15 border-primary/35",
      accent: "text-primary",
    },
    {
      title: "Assign Teachers to Classes",
      desc: "Pick which teacher goes to which class and enroll students.",
      href: "/master/academics",
      Icon: BookOpen,
      iconBg: "bg-primary/15 border-primary/35",
      accent: "text-primary",
    },
    {
      title: "Institution Reports",
      desc: "Inspect campus-wide attendance & low-attendance alerts.",
      href: "/master/reports",
      Icon: BarChart3,
      iconBg: "bg-emerald-500/15 border-emerald-500/35",
      accent: "text-emerald-700 dark:text-[#4ADE80]",
    },
    {
      title: "Teachers & Students Directory",
      desc: "Search all faculty & student accounts or bulk import CSV.",
      href: "/master/users",
      Icon: Users,
      iconBg: "bg-secondary border-border",
      accent: "text-foreground",
    },
    {
      title: "Audit Edit History",
      desc: "See who changed what, and when across the system.",
      href: "/master/history",
      Icon: History,
      iconBg: "bg-amber-500/15 border-amber-500/30",
      accent: "text-amber-500 dark:text-amber-400",
    },
  ];

  const recentLogs = auditRes.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold">
              Welcome, {firstName}!
            </h1>
            <Badge>Master Admin</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage teachers, students, class assignments, reports, and audit
            logs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/master/users?tab=teachers&action=add"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2C2E] text-white dark:bg-[#4ADE80] dark:text-[#062022] px-4 py-2 text-xs font-semibold hover:opacity-90 transition-opacity shadow-sm"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Teacher
          </Link>
          <Link
            href="/master/users?tab=students&action=add"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/65 dark:bg-white/12 px-4 py-2 text-xs font-semibold hover:bg-white/85 dark:hover:bg-white/20 transition-colors"
          >
            <GraduationCap className="h-3.5 w-3.5" />
            Add Student
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((item) => (
          <Card key={item.label} className="hover:border-primary/40">
            <CardHeader className="pb-1.5">
              <CardDescription className="text-[11px] uppercase tracking-wider">
                {item.label}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p
                className={`font-heading text-2xl sm:text-3xl font-bold ${item.accent}`}
              >
                {item.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {quickActions.map((act) => {
          const Icon = act.Icon;
          return (
            <Link key={act.href} href={act.href} className="group">
              <Card className="h-full hover:border-primary/50 hover:shadow-[0_12px_32px_-14px_rgba(11,44,46,0.35)]">
                <CardContent className="p-5 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${act.iconBg}`}
                    >
                      <Icon className={`h-5 w-5 ${act.accent}`} />
                    </div>
                    <div>
                      <h2 className="font-heading font-semibold text-sm sm:text-base group-hover:text-primary transition-colors">
                        {act.title}
                      </h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {act.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Audit History</CardTitle>
            <CardDescription>
              Latest database mutations captured by Postgres audit triggers.
            </CardDescription>
          </div>
          <Link
            href="/master/history"
            className="text-xs font-medium text-primary hover:underline"
          >
            View full log →
          </Link>
        </CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No audit events recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {log.summary}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      By {log.actor_name ?? "System"} · {log.entity_type} (
                      {log.action})
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
