import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TEACHER_NAV } from "@/lib/navigation";
import { AppShell } from "@/components/app-shell";
import {
  TeacherReportsView,
  type TeacherClassReport,
} from "@/components/teacher/teacher-reports-view";

export default async function TeacherReportsPage() {
  const profile = await requireRole("teacher");
  const supabase = await createClient();

  const { data: assignments } = await supabase
    .from("class_teachers")
    .select(
      `
      class_id,
      classes (
        id,
        name,
        subjects (
          code,
          name
        )
      )
    `
    )
    .eq("teacher_id", profile.id);

  const rawClasses = (assignments ?? [])
    .map((a) => (Array.isArray(a.classes) ? a.classes[0] : a.classes))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const classIds = rawClasses.map((c) => c.id);

  const [enrollmentsRes, sessionsRes] =
    classIds.length > 0
      ? await Promise.all([
          supabase
            .from("class_students")
            .select(
              `
              class_id,
              profiles (
                id,
                full_name,
                roll_number,
                email
              )
            `
            )
            .in("class_id", classIds),
          supabase
            .from("class_sessions")
            .select("id, class_id, session_date, notes")
            .in("class_id", classIds)
            .order("session_date", { ascending: false }),
        ])
      : [{ data: [] }, { data: [] }];

  const sessionIds = (sessionsRes.data ?? []).map((s) => s.id);
  const recordsRes =
    sessionIds.length > 0
      ? await supabase
          .from("attendance_records")
          .select("session_id, student_id, status")
          .in("session_id", sessionIds)
      : { data: [] };

  const records = recordsRes.data ?? [];

  const reports: TeacherClassReport[] = rawClasses.map((cls) => {
    const subj = Array.isArray(cls.subjects) ? cls.subjects[0] : cls.subjects;
    const classSessions = (sessionsRes.data ?? []).filter(
      (s) => s.class_id === cls.id
    );
    const classSessionIds = new Set(classSessions.map((s) => s.id));
    const classRecords = records.filter((r) =>
      classSessionIds.has(r.session_id)
    );

    const presentTotal = classRecords.filter(
      (r) => r.status === "present"
    ).length;
    const averagePct =
      classRecords.length > 0
        ? Math.round((presentTotal / classRecords.length) * 100)
        : 0;

    const students = (enrollmentsRes.data ?? [])
      .filter((e) => e.class_id === cls.id)
      .map((e) => (Array.isArray(e.profiles) ? e.profiles[0] : e.profiles))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => {
        const sRecs = classRecords.filter((r) => r.student_id === p.id);
        const held = sRecs.length;
        const present = sRecs.filter((r) => r.status === "present").length;
        const absent = held - present;
        const percentage = held > 0 ? Math.round((present / held) * 100) : 0;
        return {
          id: p.id,
          fullName: p.full_name,
          rollNumber: p.roll_number,
          email: p.email,
          held,
          present,
          absent,
          percentage,
        };
      })
      .sort((a, b) => a.percentage - b.percentage);

    const sessions = classSessions.map((sess) => {
      const sRecs = classRecords.filter((r) => r.session_id === sess.id);
      const presentCount = sRecs.filter((r) => r.status === "present").length;
      return {
        id: sess.id,
        sessionDate: sess.session_date,
        notes: sess.notes,
        presentCount,
        absentCount: sRecs.length - presentCount,
      };
    });

    return {
      classId: cls.id,
      className: cls.name,
      subjectCode: subj?.code ?? "SUBJ",
      subjectName: subj?.name ?? "Subject",
      sessionsHeld: classSessions.length,
      averagePct,
      students,
      sessions,
    };
  });

  return (
    <AppShell profile={profile} navItems={TEACHER_NAV}>
      <TeacherReportsView reports={reports} />
    </AppShell>
  );
}
