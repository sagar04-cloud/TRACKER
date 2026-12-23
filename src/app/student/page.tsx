import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "@/lib/navigation";
import type { AttendanceStatus } from "@/types/database";
import { AppShell } from "@/components/app-shell";
import {
  StudentDashboard,
  type SubjectScoreCardData,
} from "@/components/student/student-dashboard";
import type { StudentSessionEvent } from "@/components/student/attendance-calendar";

export default async function StudentOverviewPage() {
  const profile = await requireRole("student");
  const supabase = await createClient();

  const [enrollmentsRes, recordsRes] = await Promise.all([
    supabase
      .from("class_students")
      .select(
        `
        class_id,
        classes (
          id,
          name,
          subjects (
            id,
            code,
            name
          )
        )
      `
      )
      .eq("student_id", profile.id),
    supabase
      .from("attendance_records")
      .select(
        `
        id,
        status,
        class_sessions (
          session_date,
          classes (
            id,
            name,
            subjects (
              id,
              code,
              name
            )
          )
        )
      `
      )
      .eq("student_id", profile.id),
  ]);

  // Seed subject map from enrolled classes so subjects with 0 sessions still render
  const subjectStats = new Map<
    string,
    { code: string; name: string; held: number; present: number; absent: number }
  >();

  for (const enr of enrollmentsRes.data ?? []) {
    const cls = Array.isArray(enr.classes) ? enr.classes[0] : enr.classes;
    if (!cls) continue;
    const subj = Array.isArray(cls.subjects) ? cls.subjects[0] : cls.subjects;
    if (!subj) continue;
    if (!subjectStats.has(subj.id)) {
      subjectStats.set(subj.id, {
        code: subj.code,
        name: subj.name,
        held: 0,
        present: 0,
        absent: 0,
      });
    }
  }

  const events: StudentSessionEvent[] = [];
  let totalHeld = 0;
  let totalPresent = 0;

  for (const rec of recordsRes.data ?? []) {
    const sess = Array.isArray(rec.class_sessions)
      ? rec.class_sessions[0]
      : rec.class_sessions;
    if (!sess) continue;
    const cls = Array.isArray(sess.classes) ? sess.classes[0] : sess.classes;
    if (!cls) continue;
    const subj = Array.isArray(cls.subjects) ? cls.subjects[0] : cls.subjects;
    if (!subj) continue;

    const status = rec.status as AttendanceStatus;
    totalHeld += 1;
    if (status === "present") totalPresent += 1;

    const existing = subjectStats.get(subj.id) ?? {
      code: subj.code,
      name: subj.name,
      held: 0,
      present: 0,
      absent: 0,
    };
    existing.held += 1;
    if (status === "present") existing.present += 1;
    else existing.absent += 1;
    subjectStats.set(subj.id, existing);

    events.push({
      date: sess.session_date,
      subjectCode: subj.code,
      subjectName: subj.name,
      className: cls.name,
      status,
    });
  }

  events.sort((a, b) => b.date.localeCompare(a.date));

  const subjects: SubjectScoreCardData[] = Array.from(subjectStats.entries())
    .map(([subjectId, stat]) => ({
      subjectId,
      subjectCode: stat.code,
      subjectName: stat.name,
      held: stat.held,
      present: stat.present,
      absent: stat.absent,
      percentage:
        stat.held > 0 ? Math.round((stat.present / stat.held) * 100) : 0,
    }))
    .sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));

  const totalAbsent = totalHeld - totalPresent;
  const overallPct =
    totalHeld > 0 ? Math.round((totalPresent / totalHeld) * 100) : 0;

  return (
    <AppShell profile={profile} navItems={STUDENT_NAV}>
      <StudentDashboard
        fullName={profile.full_name}
        rollNumber={profile.roll_number}
        department={profile.department}
        overall={{
          held: totalHeld,
          present: totalPresent,
          absent: totalAbsent,
          percentage: overallPct,
        }}
        subjects={subjects}
        events={events}
      />
    </AppShell>
  );
}
