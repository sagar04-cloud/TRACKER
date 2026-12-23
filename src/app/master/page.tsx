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
import { MASTER_NAV } from "@/lib/navigation";
import { AppShell } from "@/components/app-shell";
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

  const [
    teachersRes,
    studentsRes,
    subjectsRes,
    classesRes,
    sessionsRes,
    recordsRes,
    auditRes,
  ] = await Promise.all([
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
    supabase
      .from("audit_logs")
      .select("id, actor_name, action, entity_type, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const records = recordsRes.data ?? [];
  const presentCount = records.filter((r) => r.status === "present").length;
  const overallPct =
    records.length > 0 ? Math.round((presentCount / records.length) * 100) : 0;

  const stats = [
    {
      label: "Overall Rate",
      value: `${overallPct}%`,
      accent:
        overallPct >= 90
          ? "text-[#5A8C00] dark:text-[#C6F432]"
          : overallPct >= 75
          ? "text-primary"
          : "text-[#FF5C7A]",
    },
    { label: "Teachers", value: teachersRes.count ?? 0, accent: "text-primary" },
    {
      label: "Students",
      value: studentsRes.count ?? 0,
      accent: "text-[#5A8C00] dark:text-[#C6F432]",
    },
    { label: "Subjects", value: subjectsRes.count ?? 0, accent: "text-foreground" },
    { label: "Classes", value: classesRes.count ?? 0, accent: "text-foreground" },
    {
      label: "Sessions Held",
      value: sessionsRes.count ?? 0,
      accent: "text-primary",
    },
  ];

  const quickActions = [
    {
      title: "Add & Manage Teachers",
      desc: "Create teacher accounts, update details, or reset passwords.",
      href: "/master/users?tab=teachers&action=add",
      Icon: UserPlus,
      iconBg: "bg-[#C6F432]/15 border-[#C6F432]/30",
      accent: "text-[#5A8C00] dark:text-[#C6F432]",
    },
    {
      title: "Add & Modify Students",
      desc: "Create student accounts, edit roll numbers, or import CSV.",
      href: "/master/users?tab=students&action=add",
      Icon: GraduationCap,
      iconBg: "bg-primary/15 border-primary/30",
      accent: "text-primary",
    },
    {
      title: "Assign Teachers to Classes",
      desc: "Pick which teacher goes to which class and enroll students.",
      href: "/master/academics",
      Icon: BookOpen,
      iconBg: "bg-primary/15 border-primary/30",
      accent: "text-primary",
    },
    {
      title: "Institution Reports",
      desc: "Inspect campus-wide attendance & low-attendance alerts.",
      href: "/master/reports",
      Icon: BarChart3,
      iconBg: "bg-[#C6F432]/15 border-[#C6F432]/30",
      accent: "text-[#5A8C00] dark:text-[#C6F432]",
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
    <AppShell profile={profile} navItems={MASTER_NAV}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading text-2xl sm:text-3xl font-bold">
                Master Admin Console
              </h1>
              <Badge>Full Institution Control</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Welcome, {profile.full_name}. Manage teachers, students, class
              assignments, reports, and audit logs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/master/users?tab=teachers&action=add"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6F432] text-[#0B0B12] px-3.5 py-2 text-xs font-semibold hover:bg-[#b8e625] transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Teacher
            </Link>
            <Link
              href="/master/users?tab=students&action=add"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-3.5 py-2 text-xs font-semibold hover:bg-primary/90 transition-colors shadow-[0_6px_18px_-4px_rgba(124,92,255,0.45)]"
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

        {/* Quick Navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((act) => {
            const Icon = act.Icon;
            return (
              <Link key={act.href} href={act.href} className="group">
                <Card className="h-full hover:border-primary/50 hover:shadow-[0_12px_32px_-14px_rgba(124,92,255,0.45)]">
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
    </AppShell>
  );
}
