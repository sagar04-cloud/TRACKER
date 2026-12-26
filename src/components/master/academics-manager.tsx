"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  BookOpenCheck,
  CalendarCheck2,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Pencil,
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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

  // Subject form (create / edit)
  const [showSubjectForm, setShowSubjectForm] = React.useState(false);
  const [editingSubject, setEditingSubject] = React.useState<Subject | null>(
    null
  );
  const [subjCode, setSubjCode] = React.useState("");
  const [subjName, setSubjName] = React.useState("");
  const [subjDept, setSubjDept] = React.useState("Computer Science");
  const [savingSubject, setSavingSubject] = React.useState(false);

  // Class form (create / edit)
  const [showClassForm, setShowClassForm] = React.useState(false);
  const [editingClass, setEditingClass] = React.useState<ClassEntity | null>(
    null
  );
  const [clsName, setClsName] = React.useState("");
  const [clsSection, setClsSection] = React.useState("A");
  const [clsSemester, setClsSemester] = React.useState("Sem 4");
  const [clsYear, setClsYear] = React.useState("2026-27");
  const [clsSubjectId, setClsSubjectId] = React.useState(
    initialSubjects[0]?.id ?? ""
  );
  const [savingClass, setSavingClass] = React.useState(false);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<
    | { kind: "subject"; item: Subject }
    | { kind: "class"; item: ClassEntity }
    | null
  >(null);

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

  function openNewSubjectForm() {
    setEditingSubject(null);
    setSubjCode("");
    setSubjName("");
    setSubjDept("Computer Science");
    setShowSubjectForm(true);
    setShowClassForm(false);
  }

  function openEditSubjectForm(subj: Subject) {
    setEditingSubject(subj);
    setSubjCode(subj.code);
    setSubjName(subj.name);
    setSubjDept(subj.department ?? "");
    setShowSubjectForm(true);
    setShowClassForm(false);
  }

  function openNewClassForm() {
    setEditingClass(null);
    setClsName("");
    setClsSection("A");
    setClsSemester("Sem 4");
    setClsYear("2026-27");
    setClsSubjectId(subjects[0]?.id ?? "");
    setShowClassForm(true);
    setShowSubjectForm(false);
  }

  function openEditClassForm(cls: ClassEntity) {
    setEditingClass(cls);
    setClsName(cls.name);
    setClsSection(cls.section ?? "");
    setClsSemester(cls.semester ?? "");
    setClsYear(cls.academic_year ?? "");
    setClsSubjectId(cls.subject_id);
    setShowClassForm(true);
    setShowSubjectForm(false);
  }

  async function handleSaveSubject(e: React.FormEvent) {
    e.preventDefault();
    setSavingSubject(true);
    setBanner(null);
    try {
      const payload = {
        code: subjCode.trim().toUpperCase(),
        name: subjName.trim(),
        department: subjDept.trim() || null,
      };

      if (editingSubject) {
        const { data, error } = await supabase
          .from("subjects")
          .update(payload)
          .eq("id", editingSubject.id)
          .select("*")
          .single();
        if (error) throw error;

        const updated = data as Subject;
        setSubjects((prev) =>
          prev.map((s) => (s.id === updated.id ? updated : s))
        );
        setEditingSubject(null);
        setShowSubjectForm(false);
        setBanner({
          type: "success",
          text: `Updated subject ${updated.code} · ${updated.name}.`,
        });
      } else {
        const { data, error } = await supabase
          .from("subjects")
          .insert(payload)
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
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save subject.",
      });
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleSaveClass(e: React.FormEvent) {
    e.preventDefault();
    if (!clsSubjectId) return;
    setSavingClass(true);
    setBanner(null);
    try {
      const payload = {
        name: clsName.trim(),
        section: clsSection.trim() || null,
        semester: clsSemester.trim() || null,
        academic_year: clsYear.trim() || null,
        subject_id: clsSubjectId,
      };

      if (editingClass) {
        const { data, error } = await supabase
          .from("classes")
          .update(payload)
          .eq("id", editingClass.id)
          .select("*")
          .single();
        if (error) throw error;

        const updated = data as ClassEntity;
        setClasses((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        setEditingClass(null);
        setShowClassForm(false);
        setBanner({
          type: "success",
          text: `Updated class ${updated.name}.`,
        });
      } else {
        const { data, error } = await supabase
          .from("classes")
          .insert(payload)
          .select("*")
          .single();
        if (error) throw error;

        const created = data as ClassEntity;
        setClasses((prev) => [...prev, created]);
        setSelectedClassId(created.id);
        setClsName("");
        setShowClassForm(false);
        setBanner({ type: "success", text: `Created class ${created.name}.` });
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save class.",
      });
    } finally {
      setSavingClass(false);
    }
  }

  async function confirmPendingDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "subject") {
      const subj = pendingDelete.item;
      setBusyKey(`subj-${subj.id}`);
      setBanner(null);
      try {
        const { error } = await supabase
          .from("subjects")
          .delete()
          .eq("id", subj.id);
        if (error) throw error;

        setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
        const nextClasses = classes.filter((c) => c.subject_id !== subj.id);
        setClasses(nextClasses);
        if (!nextClasses.some((c) => c.id === selectedClassId)) {
          setSelectedClassId(nextClasses[0]?.id ?? "");
        }
        setPendingDelete(null);
        setBanner({ type: "success", text: `Deleted subject ${subj.code}.` });
      } catch (err) {
        setBanner({
          type: "error",
          text: err instanceof Error ? err.message : "Delete failed.",
        });
      } finally {
        setBusyKey(null);
      }
      return;
    }

    const cls = pendingDelete.item;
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
      setPendingDelete(null);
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

  async function handleBulkEnroll(enroll: boolean) {
    if (!selectedClassId || filteredStudents.length === 0) return;

    const targetStudents = enroll
      ? filteredStudents.filter((s) => !enrolledStudentIds.has(s.id))
      : filteredStudents.filter((s) => enrolledStudentIds.has(s.id));

    if (targetStudents.length === 0) return;

    const targetIds = targetStudents.map((s) => s.id);
    const targetIdSet = new Set(targetIds);
    const previousSnapshot = classStudents;

    setBusyKey("bulk-enroll");
    setBanner(null);

    if (enroll) {
      setClassStudents((prev) => [
        ...prev,
        ...targetStudents.map((s) => ({
          class_id: selectedClassId,
          student_id: s.id,
        })),
      ]);
    } else {
      setClassStudents((prev) =>
        prev.filter(
          (cs) =>
            !(cs.class_id === selectedClassId && targetIdSet.has(cs.student_id))
        )
      );
    }

    try {
      if (enroll) {
        const { error } = await supabase.from("class_students").upsert(
          targetStudents.map((s) => ({
            class_id: selectedClassId,
            student_id: s.id,
          })),
          { onConflict: "class_id,student_id" }
        );
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("class_students")
          .delete()
          .eq("class_id", selectedClassId)
          .in("student_id", targetIds);
        if (error) throw error;
      }
      setBanner({
        type: "success",
        text: enroll
          ? `Enrolled ${targetStudents.length} student(s) in ${selectedClass?.name ?? "class"}.`
          : `Removed ${targetStudents.length} student(s) from ${selectedClass?.name ?? "class"}.`,
      });
    } catch (err) {
      setClassStudents(previousSnapshot);
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Bulk enrollment update failed.",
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
            onClick={() =>
              showSubjectForm && !editingSubject
                ? setShowSubjectForm(false)
                : openNewSubjectForm()
            }
          >
            <Plus className="h-4 w-4" />
            New Subject
          </Button>
          <Button
            type="button"
            onClick={() =>
              showClassForm && !editingClass
                ? setShowClassForm(false)
                : openNewClassForm()
            }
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
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            banner.type === "success"
              ? "border-[#65a30d]/40 bg-[#84cc16]/12 text-[#3f6212]"
              : "border-[#FF5C7A]/40 bg-[#FF5C7A]/12 text-[#be123c]"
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

      {/* Subject Form (Create / Edit) */}
      {showSubjectForm && (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>
              {editingSubject ? `Edit ${editingSubject.code}` : "Create Subject"}
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setShowSubjectForm(false);
                setEditingSubject(null);
              }}
              aria-label="Close subject form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveSubject}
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
                  onClick={() => {
                    setShowSubjectForm(false);
                    setEditingSubject(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingSubject}>
                  {savingSubject && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {editingSubject ? "Update Subject" : "Save Subject"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Class Form (Create / Edit) */}
      {showClassForm && (
        <Card className="border-primary/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>
              {editingClass ? `Edit ${editingClass.name}` : "Create Class"}
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setShowClassForm(false);
                setEditingClass(null);
              }}
              aria-label="Close class form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveClass}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="cls-subject">Subject</Label>
                <select
                  id="cls-subject"
                  name="subject_id"
                  value={clsSubjectId}
                  onChange={(e) => setClsSubjectId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                  onClick={() => {
                    setShowClassForm(false);
                    setEditingClass(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingClass}>
                  {savingClass && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {editingClass ? "Update Class" : "Save Class"}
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
                onClick={() => openEditSubjectForm(s)}
                aria-label={`Edit ${s.code}`}
                title="Edit subject"
                className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer ml-1"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={busyKey === `subj-${s.id}`}
                onClick={() => setPendingDelete({ kind: "subject", item: s })}
                aria-label={`Delete ${s.code}`}
                title="Delete subject"
                className="text-muted-foreground hover:text-[#FF5C7A] transition-colors cursor-pointer"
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
              <BookOpenCheck className="h-5 w-5 text-[#4D7C0F]" />
              Assign Teachers to Classes
            </CardTitle>
            <CardDescription>
              Choose where each teacher goes — switch between{" "}
              <strong>By Teacher</strong> and <strong>By Class</strong> view.
            </CardDescription>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-background p-1 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setAssignMode("by_teacher")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                assignMode === "by_teacher"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              By Teacher
            </button>
            <button
              type="button"
              onClick={() => setAssignMode("by_class")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                assignMode === "by_class"
                  ? "bg-primary text-primary-foreground"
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
                        className={`w-full text-left rounded-xl border px-3.5 py-3 transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "border-primary bg-primary/12"
                            : "border-border bg-background hover:border-primary/40"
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
                          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                            assigned
                              ? "border-[#65a30d]/45 bg-[#84cc16]/12"
                              : "border-border bg-background hover:border-primary/40"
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
                            className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 ${
                              assigned
                                ? "bg-[#65A30D] text-white"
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
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        assigned
                          ? "border-[#65a30d]/45 bg-[#84cc16]/12"
                          : "border-border bg-background hover:border-primary/40"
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
                        className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 ${
                          assigned
                            ? "bg-[#65A30D] text-white"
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
                    ? "border-primary bg-primary/10"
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
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditClassForm(cls);
                      }}
                      aria-label={`Edit class ${cls.name}`}
                      title="Edit class"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/70 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPendingDelete({ kind: "class", item: cls });
                      }}
                      disabled={busyKey === `cls-${cls.id}`}
                      aria-label={`Delete class ${cls.name}`}
                      title="Delete class"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-[#FF5C7A] hover:bg-destructive/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-border/60 flex items-end justify-between gap-2 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="text-muted-foreground truncate">
                      <span className="font-medium text-foreground">
                        Teachers:{" "}
                      </span>
                      {assignedTeachers.length > 0
                        ? assignedTeachers.join(", ")
                        : "Unassigned"}
                    </div>
                    <div className="text-muted-foreground tabular-nums">
                      {sCount} enrolled student{sCount === 1 ? "" : "s"}
                    </div>
                  </div>
                  <Link
                    href={`/master/attendance?classId=${cls.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary/50 shrink-0"
                  >
                    <CalendarCheck2 className="h-3 w-3 text-primary" />
                    Attendance
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          {selectedClass ? (
            <Card>
              <CardHeader className="pb-3 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-primary" />
                      Enroll Students in {selectedClass.name} (
                      {enrolledStudentIds.size})
                    </CardTitle>
                    <CardDescription>
                      Tap any student or batch-enroll filtered students.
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
                </div>
                {filteredStudents.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      Showing {filteredStudents.length} student
                      {filteredStudents.length === 1 ? "" : "s"}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={
                          busyKey === "bulk-enroll" ||
                          filteredStudents.every((s) =>
                            enrolledStudentIds.has(s.id)
                          )
                        }
                        onClick={() => handleBulkEnroll(true)}
                      >
                        {busyKey === "bulk-enroll" && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        Enroll All Filtered
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={
                          busyKey === "bulk-enroll" ||
                          filteredStudents.every(
                            (s) => !enrolledStudentIds.has(s.id)
                          )
                        }
                        onClick={() => handleBulkEnroll(false)}
                      >
                        Remove Filtered
                      </Button>
                    </div>
                  </div>
                )}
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
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        enrolled
                          ? "border-primary/50 bg-primary/12"
                          : "border-border bg-background hover:border-primary/40"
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
                        className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 ${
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

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === "subject"
            ? `Delete subject ${pendingDelete.item.code}?`
            : pendingDelete
            ? `Delete class ${pendingDelete.item.name}?`
            : ""
        }
        description={
          pendingDelete?.kind === "subject"
            ? `Deleting ${pendingDelete.item.code} (${pendingDelete.item.name}) also removes all linked classes and their sessions.`
            : pendingDelete
            ? `Deleting ${pendingDelete.item.name} permanently removes all its attendance sessions and records.`
            : ""
        }
        confirmLabel={
          pendingDelete?.kind === "subject" ? "Delete Subject" : "Delete Class"
        }
        destructive
        busy={Boolean(
          pendingDelete &&
            busyKey ===
              (pendingDelete.kind === "subject"
                ? `subj-${pendingDelete.item.id}`
                : `cls-${pendingDelete.item.id}`)
        )}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmPendingDelete}
      />
    </div>
  );
}
