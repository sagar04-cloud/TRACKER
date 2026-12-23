import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MASTER_NAV } from "@/lib/navigation";
import type { ClassEntity, Profile, Subject } from "@/types/database";
import { AppShell } from "@/components/app-shell";
import {
  AcademicsManager,
  type ClassStudentLink,
  type ClassTeacherLink,
} from "@/components/master/academics-manager";

export default async function MasterAcademicsPage() {
  const profile = await requireRole("master_admin");
  const supabase = await createClient();

  const [subjectsRes, classesRes, profilesRes, teachersLinkRes, studentsLinkRes] =
    await Promise.all([
      supabase.from("subjects").select("*").order("code"),
      supabase.from("classes").select("*").order("name"),
      supabase
        .from("profiles")
        .select("*")
        .in("role", ["teacher", "student"])
        .eq("is_active", true)
        .order("full_name"),
      supabase.from("class_teachers").select("class_id, teacher_id"),
      supabase.from("class_students").select("class_id, student_id"),
    ]);

  const allProfiles = (profilesRes.data ?? []) as Profile[];
  const teachers = allProfiles.filter((p) => p.role === "teacher");
  const students = allProfiles.filter((p) => p.role === "student");

  return (
    <AppShell profile={profile} navItems={MASTER_NAV}>
      <AcademicsManager
        initialSubjects={(subjectsRes.data ?? []) as Subject[]}
        initialClasses={(classesRes.data ?? []) as ClassEntity[]}
        teachers={teachers}
        students={students}
        initialClassTeachers={(teachersLinkRes.data ?? []) as ClassTeacherLink[]}
        initialClassStudents={(studentsLinkRes.data ?? []) as ClassStudentLink[]}
      />
    </AppShell>
  );
}
