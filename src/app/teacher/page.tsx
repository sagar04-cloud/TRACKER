import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/types/database";
import {
  AttendanceMarker,
  type InitialSessionSnapshot,
  type TeacherClassOption,
} from "@/components/teacher/attendance-marker";

export default async function TeacherPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string; date?: string }>;
}) {
  const profile = await requireRole("teacher");
  const supabase = await createClient();
  const params = await searchParams;

  const { data: assignments } = await supabase
    .from("class_teachers")
    .select(
      `
      class_id,
      classes (
        id,
        name,
        semester,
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
  const today = new Date().toISOString().slice(0, 10);
  const initialDate = params.date || today;
  const initialClassId =
    params.classId && classIds.includes(params.classId)
      ? params.classId
      : classIds[0] ?? "";

  const [enrollmentsRes, sessionsRes, initialSessionRes] =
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
            .select("class_id, session_date")
            .in("class_id", classIds)
            .order("session_date", { ascending: false }),
          initialClassId
            ? supabase
                .from("class_sessions")
                .select("id, notes, updated_at")
                .eq("class_id", initialClassId)
                .eq("session_date", initialDate)
                .maybeSingle()
            : Promise.resolve({ data: null }),
        ])
      : [{ data: [] }, { data: [] }, { data: null }];

  let initialSession: InitialSessionSnapshot | null = null;
  if (initialClassId) {
    const sess = initialSessionRes.data;
    if (sess) {
      const { data: recs } = await supabase
        .from("attendance_records")
        .select("student_id, status")
        .eq("session_id", sess.id);

      const statuses: Record<string, AttendanceStatus> = {};
      for (const r of recs ?? []) {
        statuses[r.student_id] = r.status as AttendanceStatus;
      }

      initialSession = {
        classId: initialClassId,
        date: initialDate,
        sessionId: sess.id,
        notes: sess.notes ?? "",
        updatedAt: sess.updated_at,
        statuses,
      };
    } else {
      initialSession = {
        classId: initialClassId,
        date: initialDate,
        sessionId: null,
        notes: "",
        updatedAt: null,
        statuses: {},
      };
    }
  }

  const classOptions: TeacherClassOption[] = rawClasses.map((cls) => {
    const subj = Array.isArray(cls.subjects) ? cls.subjects[0] : cls.subjects;

    const students = (enrollmentsRes.data ?? [])
      .filter((e) => e.class_id === cls.id)
      .map((e) => (Array.isArray(e.profiles) ? e.profiles[0] : e.profiles))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({
        id: p.id,
        fullName: p.full_name,
        rollNumber: p.roll_number,
        email: p.email,
      }))
      .sort((a, b) =>
        (a.rollNumber ?? a.fullName).localeCompare(b.rollNumber ?? b.fullName)
      );

    const recentDates = (sessionsRes.data ?? [])
      .filter((s) => s.class_id === cls.id)
      .map((s) => s.session_date);

    return {
      id: cls.id,
      name: cls.name,
      semester: cls.semester,
      subjectCode: subj?.code ?? "SUBJ",
      subjectName: subj?.name ?? "Subject",
      students,
      recentDates,
    };
  });

  return (
    <AttendanceMarker
      teacherId={profile.id}
      classes={classOptions}
      initialClassId={initialClassId}
      initialDate={initialDate}
      initialSession={initialSession}
    />
  );
}
