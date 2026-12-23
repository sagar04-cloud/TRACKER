import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MASTER_NAV } from "@/lib/navigation";
import { AppShell } from "@/components/app-shell";
import {
  MasterReportsView,
  type ClassReportSummary,
  type LowStudentEntry,
} from "@/components/master/master-reports-view";

export default async function MasterReportsPage() {
  const profile = await requireRole("master_admin");
  const supabase = await createClient();

  const [
    classesRes,
    subjectsRes,
    teachersRes,
    studentsRes,
    ctRes,
    csRes,
    sessionsRes,
    recordsRes,
  ] = await Promise.all([
    supabase.from("classes").select("id, name, subject_id").order("name"),
    supabase.from("subjects").select("id, code, name"),
    supabase.from("profiles").select("id, full_name").eq("role", "teacher"),
    supabase
      .from("profiles")
      .select("id, full_name, roll_number, email")
      .eq("role", "student"),
    supabase.from("class_teachers").select("class_id, teacher_id"),
    supabase.from("class_students").select("class_id, student_id"),
    supabase.from("class_sessions").select("id, class_id"),
    supabase.from("attendance_records").select("session_id, student_id, status"),
  ]);

  const subjectMap = new Map(
    (subjectsRes.data ?? []).map((s) => [s.id, s])
  );
  const teacherMap = new Map(
    (teachersRes.data ?? []).map((t) => [t.id, t.full_name])
  );
  const studentMap = new Map(
    (studentsRes.data ?? []).map((s) => [s.id, s])
  );

  const sessions = sessionsRes.data ?? [];
  const records = recordsRes.data ?? [];
  const sessionToClass = new Map(sessions.map((s) => [s.id, s.class_id]));

  const totalRecords = records.length;
  const totalPresent = records.filter((r) => r.status === "present").length;
  const overallPct =
    totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 100) : 0;

  // Build per-class and per-(class, student) stats
  const classSummaries: ClassReportSummary[] = [];
  const lowStudents: LowStudentEntry[] = [];

  for (const cls of classesRes.data ?? []) {
    const subj = subjectMap.get(cls.subject_id);
    const teacherNames = (ctRes.data ?? [])
      .filter((ct) => ct.class_id === cls.id)
      .map((ct) => teacherMap.get(ct.teacher_id))
      .filter((n): n is string => Boolean(n));

    const enrolledIds = (csRes.data ?? [])
      .filter((cs) => cs.class_id === cls.id)
      .map((cs) => cs.student_id);

    const classSessionIds = new Set(
      sessions.filter((s) => s.class_id === cls.id).map((s) => s.id)
    );
    const classRecords = records.filter((r) =>
      classSessionIds.has(r.session_id)
    );
    const presentCount = classRecords.filter((r) => r.status === "present").length;
    const pct =
      classRecords.length > 0
        ? Math.round((presentCount / classRecords.length) * 100)
        : 0;

    classSummaries.push({
      classId: cls.id,
      className: cls.name,
      subjectCode: subj?.code ?? "SUBJ",
      subjectName: subj?.name ?? "Subject",
      teacherNames,
      enrolledCount: enrolledIds.length,
      sessionsCount: classSessionIds.size,
      presentCount,
      totalMarks: classRecords.length,
      percentage: pct,
    });

    for (const studentId of enrolledIds) {
      const student = studentMap.get(studentId);
      if (!student) continue;
      const studentRecs = classRecords.filter((r) => r.student_id === studentId);
      if (studentRecs.length === 0) continue;
      const held = studentRecs.length;
      const present = studentRecs.filter((r) => r.status === "present").length;
      const absent = held - present;
      const sPct = Math.round((present / held) * 100);
      if (sPct < 75) {
        lowStudents.push({
          studentId,
          studentName: student.full_name,
          rollNumber: student.roll_number,
          email: student.email,
          className: cls.name,
          subjectCode: subj?.code ?? "SUBJ",
          held,
          present,
          absent,
          percentage: sPct,
        });
      }
    }
  }

  // Sort watchlist lowest % first
  lowStudents.sort((a, b) => a.percentage - b.percentage);

  // Silence unused warning if sessionToClass isn't needed further
  void sessionToClass;

  return (
    <AppShell profile={profile} navItems={MASTER_NAV}>
      <MasterReportsView
        overallPct={overallPct}
        totalSessions={sessions.length}
        totalRecords={totalRecords}
        classSummaries={classSummaries}
        lowStudents={lowStudents}
      />
    </AppShell>
  );
}
