import Link from "next/link";
import { BookOpen } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type {
  AttendanceStatus,
  ClassEntity,
  Profile,
  Subject,
} from "@/types/database";
import {
  AttendanceMarker,
  type InitialSessionSnapshot,
  type TeacherClassOption,
} from "@/components/teacher/attendance-marker";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function MasterAttendancePage({
  searchParams,
}: {
  searchParams?: Promise<{ classId?: string; date?: string }>;
}) {
  const profile = await requireRole("master_admin");
  const supabase = await createClient();
  const params = (await searchParams) ?? {};
  const today = new Date().toISOString().slice(0, 10);
  const selectedDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;

  const [{ data: classesRaw }, { data: subjectsRaw }] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, semester, subject_id")
      .order("name"),
    supabase.from("subjects").select("id, code, name"),
  ]);

  const subjectMap = new Map(
    ((subjectsRaw ?? []) as Pick<Subject, "id" | "code" | "name">[]).map(
      (s) => [s.id, s]
    )
  );
  const classRows = (classesRaw ?? []) as Pick<
    ClassEntity,
    "id" | "name" | "semester" | "subject_id"
  >[];

  if (classRows.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Institution Attendance
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Inspect, mark, or update attendance for any class.
          </p>
        </div>

        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <BookOpen className="h-10 w-10 text-muted-foreground mx-auto" />
            <p className="font-heading font-semibold">No classes found</p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Create subjects and classes first, then enroll students to begin
              marking attendance.
            </p>
            <Link
              href="/master/academics"
              className={buttonVariants({ size: "sm" })}
            >
              Go to Classes
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const classIds = classRows.map((c) => c.id);

  const [{ data: enrollmentsRaw }, { data: recentSessionsRaw }] =
    await Promise.all([
      supabase
        .from("class_students")
        .select("class_id, student_id")
        .in("class_id", classIds),
      supabase
        .from("class_sessions")
        .select("class_id, session_date")
        .in("class_id", classIds)
        .order("session_date", { ascending: false })
        .limit(600),
    ]);

  const enrollments = (enrollmentsRaw ?? []) as {
    class_id: string;
    student_id: string;
  }[];
  const studentIds = Array.from(new Set(enrollments.map((e) => e.student_id)));

  const { data: studentsRaw } =
    studentIds.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, email, roll_number")
          .in("id", studentIds)
          .eq("is_active", true)
      : { data: [] };

  const studentById = new Map(
    (
      (studentsRaw ?? []) as Pick<
        Profile,
        "id" | "full_name" | "email" | "roll_number"
      >[]
    ).map((s) => [s.id, s])
  );

  const recentDatesByClass = new Map<string, string[]>();
  for (const row of (recentSessionsRaw ?? []) as {
    class_id: string;
    session_date: string;
  }[]) {
    const arr = recentDatesByClass.get(row.class_id) ?? [];
    if (!arr.includes(row.session_date) && arr.length < 10) {
      arr.push(row.session_date);
      recentDatesByClass.set(row.class_id, arr);
    }
  }

  const classes: TeacherClassOption[] = classRows.map((cls) => {
    const subj = subjectMap.get(cls.subject_id);
    const students = enrollments
      .filter((e) => e.class_id === cls.id)
      .map((e) => studentById.get(e.student_id))
      .filter(
        (
          s
        ): s is Pick<
          Profile,
          "id" | "full_name" | "email" | "roll_number"
        > => Boolean(s)
      )
      .map((s) => ({
        id: s.id,
        fullName: s.full_name,
        rollNumber: s.roll_number,
        email: s.email,
      }))
      .sort((a, b) =>
        (a.rollNumber ?? a.fullName).localeCompare(b.rollNumber ?? b.fullName)
      );

    return {
      id: cls.id,
      name: cls.name,
      semester: cls.semester,
      subjectCode: subj?.code ?? "SUBJ",
      subjectName: subj?.name ?? "Subject",
      students,
      recentDates: recentDatesByClass.get(cls.id) ?? [],
    };
  });

  const initialClassId =
    params.classId && classes.some((c) => c.id === params.classId)
      ? params.classId
      : classes[0].id;

  const { data: sessionRow } = await supabase
    .from("class_sessions")
    .select("id, notes, updated_at")
    .eq("class_id", initialClassId)
    .eq("session_date", selectedDate)
    .maybeSingle();

  let initialSession: InitialSessionSnapshot | null = null;
  if (sessionRow) {
    const { data: recRows } = await supabase
      .from("attendance_records")
      .select("student_id, status")
      .eq("session_id", sessionRow.id);

    const statuses: Record<string, AttendanceStatus> = {};
    for (const r of (recRows ?? []) as {
      student_id: string;
      status: AttendanceStatus;
    }[]) {
      statuses[r.student_id] = r.status;
    }

    initialSession = {
      classId: initialClassId,
      date: selectedDate,
      sessionId: sessionRow.id,
      notes: sessionRow.notes ?? "",
      updatedAt: sessionRow.updated_at,
      statuses,
    };
  }

  return (
    <AttendanceMarker
      teacherId={profile.id}
      classes={classes}
      initialClassId={initialClassId}
      initialDate={selectedDate}
      initialSession={initialSession}
      heading="Institution Attendance"
      subtitle="Inspect, mark, or update attendance for any class."
    />
  );
}
