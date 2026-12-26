"use client";

import * as React from "react";
import {
  AlertCircle,
  BookOpen,
  BookOpenCheck,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { ClassEntity, Profile, Subject } from "@/types/database";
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

export interface ClassTeacherLink {
  class_id: string;
  teacher_id: string;
}

export interface ClassStudentLink {
  class_id: string;
  student_id: string;
}

export function AcademicsManager({
  initialSubjects,
  initialClasses,
  teachers,
  students,
  initialClassTeachers,
  initialClassStudents,
}: {
  initialSubjects: Subject[];
  initialClasses: ClassEntity[];
  teachers: Profile[];
  students: Profile[];
  initialClassTeachers: ClassTeacherLink[];
  initialClassStudents: ClassStudentLink[];
}) {
  const supabase = useSupabase();
  const [subjects, setSubjects] = React.useState<Subject[]>(initialSubjects);
  const [classes, setClasses] = React.useState<ClassEntity[]>(initialClasses);
  const [classTeachers, setClassTeachers] =
    React.useState<ClassTeacherLink[]>(initialClassTeachers);
  const [classStudents, setClassStudents] =
    React.useState<ClassStudentLink[]>(initialClassStudents);

  const [selectedClassId, setSelectedClassId] = React.useState<string>(
    initialClasses[0]?.id ?? ""
  );
  const [assignMode, setAssignMode] = React.useState<"by_class" | "by_teacher">(
    "by_teacher"
  );
  const [selectedTeacherId, setSelectedTeacherId] = React.useState<string>(
    teachers[0]?.id ?? ""
  );
  const [studentSearch, setStudentSearch] = React.useState("");
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Subject form
  const [showSubjectForm, setShowSubjectForm] = React.useState(false);
  const [subjCode, setSubjCode] = React.useState("");
  const [subjName, setSubjName] = React.useState("");
  const [subjDept, setSubjDept] = React.useState("Computer Science");
  const [savingSubject, setSavingSubject] = React.useState(false);

  // Class form
  const [showClassForm, setShowClassForm] = React.useState(false);
  const [clsName, setClsName] = React.useState("");
  const [clsSection, setClsSection] = React.useState("A");
  const [clsSemester, setClsSemester] = React.useState("Sem 4");
  const [clsYear, setClsYear] = React.useState("2026-27");
  const [clsSubjectId, setClsSubjectId] = React.useState(
    initialSubjects[0]?.id ?? ""
  );
  const [savingClass, setSavingClass] = React.useState(false);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const subjectById = React.useMemo(() => {
    const m = new Map<string, Subject>();
    for (const s of subjects) m.set(s.id, s);
    return m;
  }, [subjects]);

  const teacherById = React.useMemo(() => {
    const m = new Map<string, Profile>();
    for (const t of teachers) m.set(t.id, t);
    return m;
  }, [teachers]);

  const selectedClass = classes.find((c) => c.id === selectedClassId) ?? null;
  const selectedTeacher =
    teachers.find((t) => t.id === selectedTeacherId) ?? null;

  const assignedTeacherIdsForClass = React.useMemo(() => {
    return new Set(
      classTeachers
        .filter((ct) => ct.class_id === selectedClassId)
        .map((ct) => ct.teacher_id)
    );
  }, [classTeachers, selectedClassId]);

  const assignedClassIdsForTeacher = React.useMemo(() => {
    return new Set(
      classTeachers
        .filter((ct) => ct.teacher_id === selectedTeacherId)
        .map((ct) => ct.class_id)
    );
  }, [classTeachers, selectedTeacherId]);

  const enrolledStudentIds = React.useMemo(() => {
    return new Set(
      classStudents
        .filter((cs) => cs.class_id === selectedClassId)
        .map((cs) => cs.student_id)
    );
  }, [classStudents, selectedClassId]);

  const filteredStudents = React.useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.roll_number ?? "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    setSavingSubject(true);
    setBanner(null);
    try {
      const { data, error } = await supabase
        .from("subjects")
        .insert({
          code: subjCode.trim().toUpperCase(),
          name: subjName.trim(),
          department: subjDept.trim() || null,
        })
        .select("*")
        .single();
      if (error) throw error;

      const created = data as Subject;
      setSubjects((prev) => [...prev, created]);
      if (!clsSubjectId) setClsSubjectId(created.id);
      setSubjCode("");
      setSubjName("");
      setShowSubjectForm(false);
      setBanner({
        type: "success",
        text: `Added subject ${created.code} · ${created.name}.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create subject.",
      });
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleDeleteSubject(subj: Subject) {
    if (
      !window.confirm(
        `Delete subject ${subj.code} (${subj.name}) and its linked classes?`
      )
    ) {
      return;
    }
    setBusyKey(`subj-${subj.id}`);
    setBanner(null);
    try {
      const { error } = await supabase
        .from("subjects")
        .delete()
        .eq("id", subj.id);
      if (error) throw error;

      setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
      setClasses((prev) => prev.filter((c) => c.subject_id !== subj.id));
      setBanner({ type: "success", text: `Deleted subject ${subj.code}.` });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    if (!clsSubjectId) return;
    setSavingClass(true);
    setBanner(null);
    try {
      const { data, error } = await supabase
        .from("classes")
        .insert({
          name: clsName.trim(),
          section: clsSection.trim() || null,
          semester: clsSemester.trim() || null,
          academic_year: clsYear.trim() || null,
          subject_id: clsSubjectId,
        })
        .select("*")
        .single();
      if (error) throw error;

      const created = data as ClassEntity;
      setClasses((prev) => [...prev, created]);
      setSelectedClassId(created.id);
      setClsName("");
      setShowClassForm(false);
      setBanner({ type: "success", text: `Created class ${created.name}.` });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to create class.",
      });
    } finally {
      setSavingClass(false);
    }
  }

  async function handleDeleteClass(cls: ClassEntity) {
    if (
      !window.confirm(
        `Delete class ${cls.name}? All its attendance sessions will also be removed.`
      )
    ) {
      return;
    }
    setBusyKey(`cls-${cls.id}`);
    setBanner(null);
    try {
      const { error } = await supabase.from("classes").delete().eq("id", cls.id);
      if (error) throw error;

      const nextClasses = classes.filter((c) => c.id !== cls.id);
      setClasses(nextClasses);
      if (selectedClassId === cls.id) {
        setSelectedClassId(nextClasses[0]?.id ?? "");
      }
      setBanner({ type: "success", text: `Deleted class ${cls.name}.` });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  // Optimistic toggle for any (classId, teacherId) pair
  async function toggleTeacherClassPair(classId: string, teacherId: string) {
    const exists = classTeachers.some(
      (ct) => ct.class_id === classId && ct.teacher_id === teacherId
    );
    const key = `pair-${classId}-${teacherId}`;
    setBusyKey(key);
    setBanner(null);

    // Apply optimistically
    if (exists) {
      setClassTeachers((prev) =>
        prev.filter(
          (ct) => !(ct.class_id === classId && ct.teacher_id === teacherId)
        )
      );
    } else {
      setClassTeachers((prev) => [
        ...prev,
        { class_id: classId, teacher_id: teacherId },
      ]);
    }

    try {
      if (exists) {
        const { error } = await supabase
          .from("class_teachers")
          .delete()
          .eq("class_id", classId)
          .eq("teacher_id", teacherId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("class_teachers")
          .insert({ class_id: classId, teacher_id: teacherId });
        if (error) throw error;
      }
    } catch (err) {
      // Rollback optimistic change on failure
      if (exists) {
        setClassTeachers((prev) => [
          ...prev,
          { class_id: classId, teacher_id: teacherId },
        ]);
      } else {
        setClassTeachers((prev) =>
          prev.filter(
            (ct) => !(ct.class_id === classId && ct.teacher_id === teacherId)
          )
        );
      }
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to update assignment.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  // Optimistic toggle for student enrollment
  async function toggleStudent(studentId: string) {
    if (!selectedClassId) return;
    const isEnrolled = enrolledStudentIds.has(studentId);
    setBusyKey(`s-${studentId}`);
    setBanner(null);

    if (isEnrolled) {
      setClassStudents((prev) =>
        prev.filter(
          (cs) =>
            !(cs.class_id === selectedClassId && cs.student_id === studentId)
        )
      );
    } else {
      setClassStudents((prev) => [
        ...prev,
        { class_id: selectedClassId, student_id: studentId },
      ]);
    }

    try {
      if (isEnrolled) {
        const { error } = await supabase
          .from("class_students")
          .delete()
          .eq("class_id", selectedClassId)
          .eq("student_id", studentId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("class_students")
          .insert({ class_id: selectedClassId, student_id: studentId });
        if (error) throw error;
      }
    } catch (err) {
      if (isEnrolled) {
        setClassStudents((prev) => [
          ...prev,
          { class_id: selectedClassId, student_id: studentId },
        ]);
      } else {
        setClassStudents((prev) =>
          prev.filter(
            (cs) =>
              !(cs.class_id === selectedClassId && cs.student_id === studentId)
          )
        );
      }
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to update enrollment.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Classes & Teacher Assignments
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage subjects and classes, assign which teacher goes to which
            class, and enroll students.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowSubjectForm((p) => !p);
              setShowClassForm(false);
            }}
          >
            <Plus className="h-4 w-4" />
            New Subject
          </Button>
          <Button
            type="button"
            onClick={() => {
              setShowClassForm((p) => !p);
              setShowSubjectForm(false);
            }}
            disabled={subjects.length === 0}
          >
            <Plus className="h-4 w-4" />
            New Class
          </Button>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-800 dark:text-[#4ADE80]"
              : "border-[#FF5C7A]/40 bg-[#FF5C7A]/12 text-[#be123c] dark:text-[#FF7A93]"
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
            aria-label="Dismiss message"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* New Subject Form */}
      {showSubjectForm && (
        <Card className="border-primary/45 shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Create Subject</CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowSubjectForm(false)}
              aria-label="Close subject form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateSubject}
              className="grid grid-cols-1 sm:grid-cols-3 gap-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="subj-code">Subject Code</Label>
                <Input
                  id="subj-code"
                  name="subject_code"
                  value={subjCode}
                  onChange={(e) => setSubjCode(e.target.value)}
                  placeholder="CS402"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="subj-name">Subject Name</Label>
                <Input
                  id="subj-name"
                  name="subject_name"
                  value={subjName}
                  onChange={(e) => setSubjName(e.target.value)}
                  placeholder="Machine Learning"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="subj-dept">Department</Label>
                <Input
                  id="subj-dept"
                  name="subject_department"
                  value={subjDept}
                  onChange={(e) => setSubjDept(e.target.value)}
                  placeholder="Computer Science"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowSubjectForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingSubject}>
                  {savingSubject && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Save Subject
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* New Class Form */}
      {showClassForm && (
        <Card className="border-primary/45 shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Create Class</CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowClassForm(false)}
              aria-label="Close class form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleCreateClass}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="cls-subject">Subject</Label>
                <select
                  id="cls-subject"
                  name="subject_id"
                  value={clsSubjectId}
                  onChange={(e) => setClsSubjectId(e.target.value)}
                  className="flex h-11 w-full rounded-full border border-input bg-white/75 dark:bg-[#0B1C1E]/80 px-4 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  required
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cls-name">Class Name</Label>
                <Input
                  id="cls-name"
                  name="class_name"
                  value={clsName}
                  onChange={(e) => setClsName(e.target.value)}
                  placeholder="CS-4B · ML"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cls-section">Section</Label>
                <Input
                  id="cls-section"
                  name="section"
                  value={clsSection}
                  onChange={(e) => setClsSection(e.target.value)}
                  placeholder="A"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cls-sem">Semester</Label>
                <Input
                  id="cls-sem"
                  name="semester"
                  value={clsSemester}
                  onChange={(e) => setClsSemester(e.target.value)}
                  placeholder="Sem 4"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cls-year">Academic Year</Label>
                <Input
                  id="cls-year"
                  name="academic_year"
                  value={clsYear}
                  onChange={(e) => setClsYear(e.target.value)}
                  placeholder="2026-27"
                />
              </div>
              <div className="lg:col-span-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowClassForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingClass}>
                  {savingClass && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Save Class
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Section 1: Subjects Strip */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            Subjects ({subjects.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2.5">
          {subjects.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-2 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-xs"
            >
              <Badge variant="default">{s.code}</Badge>
              <span className="font-medium">{s.name}</span>
              <button
                type="button"
                disabled={busyKey === `subj-${s.id}`}
                onClick={() => handleDeleteSubject(s)}
                aria-label={`Delete ${s.code}`}
                className="text-muted-foreground hover:text-[#FF5C7A] transition-colors cursor-pointer ml-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Section 2: Dedicated Teacher-to-Class Assignment Board */}
      <Card className="border-primary/30">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-emerald-700 dark:text-[#4ADE80]" />
              Assign Teachers to Classes
            </CardTitle>
            <CardDescription>
              Choose where each teacher goes — switch between{" "}
              <strong>By Teacher</strong> and <strong>By Class</strong> view.
            </CardDescription>
          </div>

          <div className="inline-flex rounded-full border border-border bg-white/50 dark:bg-white/8 p-1 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setAssignMode("by_teacher")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                assignMode === "by_teacher"
                  ? "bg-[#0B2C2E] text-white dark:bg-white dark:text-[#0B2C2E] font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              By Teacher
            </button>
            <button
              type="button"
              onClick={() => setAssignMode("by_class")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                assignMode === "by_class"
                  ? "bg-[#0B2C2E] text-white dark:bg-white dark:text-[#0B2C2E] font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              By Class
            </button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {assignMode === "by_teacher" ? (
            teachers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No active teachers available. Add a teacher in Teachers &
                Students first.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    1. Pick a Teacher
                  </p>
                  {teachers.map((t) => {
                    const active = t.id === selectedTeacherId;
                    const count = classTeachers.filter(
                      (ct) => ct.teacher_id === t.id
                    ).length;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTeacherId(t.id)}
                        className={`w-full text-left rounded-2xl border px-3.5 py-3 transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "border-[#0B2C2E] bg-[#0B2C2E]/10 dark:border-[#2DD4BF] dark:bg-[#2DD4BF]/15"
                            : "border-border bg-white/45 dark:bg-white/6 hover:border-primary/45"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">
                            {t.full_name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {t.department ?? t.email}
                          </p>
                        </div>
                        <Badge variant={count > 0 ? "lime" : "secondary"}>
                          {count} class{count === 1 ? "" : "es"}
                        </Badge>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-7 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    2. Classes{" "}
                    {selectedTeacher ? `for ${selectedTeacher.full_name}` : ""}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {classes.map((cls) => {
                      const subj = subjectById.get(cls.subject_id);
                      const assigned = assignedClassIdsForTeacher.has(cls.id);
                      const busy =
                        busyKey === `pair-${cls.id}-${selectedTeacherId}`;

                      return (
                        <button
                          key={cls.id}
                          type="button"
                          disabled={!selectedTeacher || busy}
                          onClick={() =>
                            selectedTeacher &&
                            toggleTeacherClassPair(cls.id, selectedTeacher.id)
                          }
                          className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                            assigned
                              ? "border-emerald-500/50 bg-emerald-500/12"
                              : "border-border bg-white/45 dark:bg-white/6 hover:border-primary/45"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Badge variant="secondary">
                                {subj?.code ?? "SUBJ"}
                              </Badge>
                              {cls.semester && (
                                <span className="text-[11px] text-muted-foreground">
                                  {cls.semester}
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-medium truncate mt-1">
                              {cls.name}
                            </p>
                          </div>
                          <div
                            className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                              assigned
                                ? "bg-[#0B2C2E] text-white dark:bg-[#4ADE80] dark:text-[#062022]"
                                : "border border-border text-transparent"
                            }`}
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Showing teachers for{" "}
                <strong>{selectedClass?.name ?? "selected class"}</strong>{" "}
                (choose a class in the roster section below):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {teachers.map((t) => {
                  const assigned = assignedTeacherIdsForClass.has(t.id);
                  const busy = busyKey === `pair-${selectedClassId}-${t.id}`;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!selectedClassId || busy}
                      onClick={() =>
                        selectedClassId &&
                        toggleTeacherClassPair(selectedClassId, t.id)
                      }
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        assigned
                          ? "border-emerald-500/50 bg-emerald-500/12"
                          : "border-border bg-white/45 dark:bg-white/6 hover:border-primary/45"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {t.full_name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {t.department ?? t.email}
                        </p>
                      </div>
                      <div
                        className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                          assigned
                            ? "bg-[#0B2C2E] text-white dark:bg-[#4ADE80] dark:text-[#062022]"
                            : "border border-border text-transparent"
                        }`}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 3: Classes & Student Enrollment Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="font-heading text-base font-semibold flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Classes Overview ({classes.length})
          </h2>
          {classes.map((cls) => {
            const subj = subjectById.get(cls.subject_id);
            const assignedTeachers = classTeachers
              .filter((ct) => ct.class_id === cls.id)
              .map((ct) => teacherById.get(ct.teacher_id)?.full_name)
              .filter((n): n is string => Boolean(n));
            const sCount = classStudents.filter(
              (cs) => cs.class_id === cls.id
            ).length;
            const active = cls.id === selectedClassId;

            return (
              <div
                key={cls.id}
                onClick={() => setSelectedClassId(cls.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedClassId(cls.id);
                  }
                }}
                className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                  active
                    ? "border-primary bg-primary/10 shadow-[0_6px_22px_-8px_rgba(124,92,255,0.45)]"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={active ? "default" : "secondary"}>
                        {subj?.code ?? "SUBJ"}
                      </Badge>
                      {cls.semester && (
                        <span className="text-[11px] text-muted-foreground">
                          {cls.semester}
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading font-semibold mt-1.5">
                      {cls.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {subj?.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClass(cls);
                    }}
                    disabled={busyKey === `cls-${cls.id}`}
                    aria-label={`Delete class ${cls.name}`}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-[#FF5C7A] hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 pt-2.5 border-t border-border/60 space-y-1 text-xs">
                  <div className="text-muted-foreground">
                    <span className="font-medium text-foreground">
                      Teachers:{" "}
                    </span>
                    {assignedTeachers.length > 0
                      ? assignedTeachers.join(", ")
                      : "Unassigned"}
                  </div>
                  <div className="text-muted-foreground">
                    {sCount} enrolled student(s)
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          {selectedClass ? (
            <Card>
              <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    Enroll Students in {selectedClass.name} (
                    {enrolledStudentIds.size})
                  </CardTitle>
                  <CardDescription>
                    Tap any student to add or remove them from this class.
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-60">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="academics-student-search"
                    name="student_search"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Filter students..."
                    aria-label="Filter students for class enrollment"
                    className="h-9 pl-8 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto">
                {filteredStudents.map((s) => {
                  const enrolled = enrolledStudentIds.has(s.id);
                  const busy = busyKey === `s-${s.id}`;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={busy}
                      onClick={() => toggleStudent(s.id)}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        enrolled
                          ? "border-[#0B2C2E]/45 bg-[#0B2C2E]/10 dark:border-[#2DD4BF]/55 dark:bg-[#2DD4BF]/15"
                          : "border-border bg-white/45 dark:bg-white/6 hover:border-primary/45"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {s.full_name}
                        </p>
                        <p className="text-xs text-muted-foreground font-mono truncate">
                          {s.roll_number ?? s.email}
                        </p>
                      </div>
                      <div
                        className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                          enrolled
                            ? "bg-primary text-primary-foreground"
                            : "border border-border text-transparent"
                        }`}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Create a class to assign teachers and enroll students.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
