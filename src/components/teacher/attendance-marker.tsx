"use client";

import * as React from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Save,
  UserX,
  X,
} from "lucide-react";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { AttendanceStatus } from "@/types/database";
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

export interface TeacherClassOption {
  id: string;
  name: string;
  semester: string | null;
  subjectCode: string;
  subjectName: string;
  students: {
    id: string;
    fullName: string;
    rollNumber: string | null;
    email: string;
  }[];
  recentDates: string[];
}

export interface InitialSessionSnapshot {
  classId: string;
  date: string;
  sessionId: string | null;
  notes: string;
  updatedAt: string | null;
  statuses: Record<string, AttendanceStatus>;
}

export function AttendanceMarker({
  teacherId,
  classes,
  initialClassId,
  initialDate,
  initialSession,
}: {
  teacherId: string;
  classes: TeacherClassOption[];
  initialClassId?: string;
  initialDate: string;
  initialSession?: InitialSessionSnapshot | null;
}) {
  const supabase = useSupabase();
  const [selectedClassId, setSelectedClassId] = React.useState<string>(() => {
    if (initialClassId && classes.some((c) => c.id === initialClassId)) {
      return initialClassId;
    }
    return classes[0]?.id ?? "";
  });
  const [sessionDate, setSessionDate] = React.useState<string>(initialDate);
  const [notes, setNotes] = React.useState<string>(
    initialSession?.notes ?? ""
  );
  const [existingSessionId, setExistingSessionId] = React.useState<
    string | null
  >(initialSession?.sessionId ?? null);
  const [lastUpdatedAt, setLastUpdatedAt] = React.useState<string | null>(
    initialSession?.updatedAt ?? null
  );
  const [statuses, setStatuses] = React.useState<
    Record<string, AttendanceStatus | undefined>
  >(initialSession?.statuses ?? {});
  const sessionCacheRef = React.useRef<Map<string, InitialSessionSnapshot>>(
    new Map(
      initialSession
        ? [[`${initialSession.classId}:${initialSession.date}`, initialSession]]
        : []
    )
  );
  const [recentDatesByClass, setRecentDatesByClass] = React.useState<
    Record<string, string[]>
  >(() => {
    const map: Record<string, string[]> = {};
    for (const c of classes) map[c.id] = c.recentDates;
    return map;
  });

  const [loadingSession, setLoadingSession] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedClass =
    classes.find((c) => c.id === selectedClassId) ?? null;

  React.useEffect(() => {
    if (!selectedClassId || !sessionDate) return;
    const cacheKey = `${selectedClassId}:${sessionDate}`;
    const cached = sessionCacheRef.current.get(cacheKey);
    if (cached) {
      setExistingSessionId(cached.sessionId);
      setLastUpdatedAt(cached.updatedAt);
      setNotes(cached.notes);
      setStatuses(cached.statuses);
      setLoadingSession(false);
      return;
    }

    let cancelled = false;

    async function loadSession() {
      setLoadingSession(true);
      setBanner(null);
      try {
        const { data: sessionRow, error: sErr } = await supabase
          .from("class_sessions")
          .select("id, notes, updated_at")
          .eq("class_id", selectedClassId)
          .eq("session_date", sessionDate)
          .maybeSingle();

        if (sErr) throw sErr;
        if (cancelled) return;

        if (!sessionRow) {
          const emptySnap: InitialSessionSnapshot = {
            classId: selectedClassId,
            date: sessionDate,
            sessionId: null,
            notes: "",
            updatedAt: null,
            statuses: {},
          };
          sessionCacheRef.current.set(cacheKey, emptySnap);
          setExistingSessionId(null);
          setLastUpdatedAt(null);
          setNotes("");
          setStatuses({});
          return;
        }

        const { data: records, error: rErr } = await supabase
          .from("attendance_records")
          .select("student_id, status")
          .eq("session_id", sessionRow.id);

        if (rErr) throw rErr;
        if (cancelled) return;

        const nextStatuses: Record<string, AttendanceStatus> = {};
        for (const rec of records ?? []) {
          nextStatuses[rec.student_id] = rec.status as AttendanceStatus;
        }
        const snap: InitialSessionSnapshot = {
          classId: selectedClassId,
          date: sessionDate,
          sessionId: sessionRow.id,
          notes: sessionRow.notes ?? "",
          updatedAt: sessionRow.updated_at,
          statuses: nextStatuses,
        };
        sessionCacheRef.current.set(cacheKey, snap);
        setExistingSessionId(snap.sessionId);
        setLastUpdatedAt(snap.updatedAt);
        setNotes(snap.notes);
        setStatuses(snap.statuses);
      } catch (err) {
        if (!cancelled) {
          setBanner({
            type: "error",
            text:
              err instanceof Error
                ? err.message
                : "Failed to load session records.",
          });
        }
      } finally {
        if (!cancelled) setLoadingSession(false);
      }
    }

    loadSession();
    return () => {
      cancelled = true;
    };
  }, [selectedClassId, sessionDate, supabase]);

  function markAllPresent() {
    if (!selectedClass) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const s of selectedClass.students) {
      next[s.id] = "present";
    }
    setStatuses(next);
    setBanner(null);
  }

  function markAllAbsent() {
    if (!selectedClass) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const s of selectedClass.students) {
      next[s.id] = "absent";
    }
    setStatuses(next);
    setBanner(null);
  }

  function toggleStudentStatus(studentId: string) {
    setStatuses((prev) => {
      const current = prev[studentId];
      const nextStatus: AttendanceStatus =
        current === "present" ? "absent" : "present";
      return { ...prev, [studentId]: nextStatus };
    });
    setBanner(null);
  }

  async function handleSave() {
    if (!selectedClass) return;
    if (selectedClass.students.length === 0) {
      setBanner({
        type: "error",
        text: "No students are enrolled in this class yet.",
      });
      return;
    }

    const unmarked = selectedClass.students.filter((s) => !statuses[s.id]);
    if (unmarked.length > 0) {
      setBanner({
        type: "error",
        text: `${unmarked.length} student(s) unmarked. Tap "Mark all present" first, then tap absentees.`,
      });
      return;
    }

    setSaving(true);
    setBanner(null);

    try {
      const { data: savedSession, error: sessionError } = await supabase
        .from("class_sessions")
        .upsert(
          {
            class_id: selectedClass.id,
            session_date: sessionDate,
            marked_by: teacherId,
            notes: notes.trim() || null,
          },
          { onConflict: "class_id,session_date" }
        )
        .select("id, updated_at")
        .single();

      if (sessionError || !savedSession) {
        throw sessionError ?? new Error("Failed to save session.");
      }

      const payload = selectedClass.students.map((s) => ({
        session_id: savedSession.id,
        student_id: s.id,
        status: statuses[s.id]!,
        marked_by: teacherId,
      }));

      const { error: recError } = await supabase
        .from("attendance_records")
        .upsert(payload, { onConflict: "session_id,student_id" });

      if (recError) throw recError;

      const wasEdit = Boolean(existingSessionId);
      setExistingSessionId(savedSession.id);
      setLastUpdatedAt(savedSession.updated_at);

      const savedStatuses: Record<string, AttendanceStatus> = {};
      for (const p of payload) savedStatuses[p.student_id] = p.status;
      sessionCacheRef.current.set(`${selectedClass.id}:${sessionDate}`, {
        classId: selectedClass.id,
        date: sessionDate,
        sessionId: savedSession.id,
        notes: notes.trim(),
        updatedAt: savedSession.updated_at,
        statuses: savedStatuses,
      });

      setRecentDatesByClass((prev) => {
        const existing = prev[selectedClass.id] ?? [];
        if (existing.includes(sessionDate)) return prev;
        return {
          ...prev,
          [selectedClass.id]: [sessionDate, ...existing].sort().reverse(),
        };
      });

      const presentNum = payload.filter((p) => p.status === "present").length;
      const absentNum = payload.length - presentNum;

      setBanner({
        type: "success",
        text: `${wasEdit ? "Updated" : "Saved"} attendance for ${selectedClass.name} (${sessionDate}): ${presentNum} present, ${absentNum} absent.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to save attendance.",
      });
    } finally {
      setSaving(false);
    }
  }

  if (classes.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-2">
          <p className="font-heading text-lg font-semibold">
            No Assigned Classes
          </p>
          <p className="text-sm text-muted-foreground">
            Ask your Master Admin to assign you to one or more classes.
          </p>
        </CardContent>
      </Card>
    );
  }

  const students = selectedClass?.students ?? [];
  const presentCount = students.filter(
    (s) => statuses[s.id] === "present"
  ).length;
  const absentCount = students.filter(
    (s) => statuses[s.id] === "absent"
  ).length;
  const unmarkedCount = students.length - presentCount - absentCount;
  const recentDates = recentDatesByClass[selectedClassId] ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Mark Attendance
          </h1>
          <p className="text-sm text-muted-foreground">
            Pick class &amp; date, tap <strong>Mark all present</strong>, then
            tap absentees and save.
          </p>
        </div>
        <Badge variant="lime" className="self-start sm:self-center">
          Assigned Classes Only
        </Badge>
      </div>

      {/* Balanced 2-Column Workspace on Desktop, Single Column on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Rail: Class Picker & Session Details */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Assigned Classes</CardTitle>
              <CardDescription>Select a class to mark</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {classes.map((cls) => {
                const active = cls.id === selectedClassId;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                      active
                        ? "border-primary bg-primary/12 shadow-[0_6px_18px_-8px_rgba(124,92,255,0.5)]"
                        : "border-border bg-background/60 dark:bg-[#0E0E15] hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={active ? "default" : "secondary"}>
                        {cls.subjectCode}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {cls.students.length} students
                      </span>
                    </div>
                    <p className="font-heading font-semibold text-sm mt-2">
                      {cls.name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {cls.subjectName}
                    </p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Session Details
              </CardTitle>
              <CardDescription>
                {existingSessionId ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-[#FBBF24] font-medium">
                    <Clock className="h-3.5 w-3.5" />
                    Editing saved session
                    {lastUpdatedAt
                      ? ` · ${new Date(lastUpdatedAt).toLocaleDateString()}`
                      : ""}
                  </span>
                ) : (
                  "New session for this date."
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="session-date">Date</Label>
                <Input
                  id="session-date"
                  name="session_date"
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                />
              </div>

              {recentDates.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] text-muted-foreground block">
                    Recent sessions
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {recentDates.slice(0, 6).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSessionDate(d)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-mono transition-colors cursor-pointer ${
                          d === sessionDate
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="session-notes">Topic / Note (optional)</Label>
                <Input
                  id="session-notes"
                  name="session_notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Lecture 12: Graphs"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Workspace: Roll Call */}
        <Card className="lg:col-span-8">
          <CardHeader className="pb-4 border-b border-border space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>{selectedClass?.name} Roll Call</CardTitle>
                <CardDescription>
                  {selectedClass?.subjectCode} · {selectedClass?.subjectName}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="lime">{presentCount} Present</Badge>
                <Badge variant="red">{absentCount} Absent</Badge>
                {unmarkedCount > 0 && (
                  <Badge variant="secondary">{unmarkedCount} Unmarked</Badge>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="lime"
                onClick={markAllPresent}
                disabled={loadingSession || students.length === 0}
              >
                <CheckCheck className="h-4 w-4" />
                Mark all present
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={markAllAbsent}
                disabled={loadingSession || students.length === 0}
              >
                <UserX className="h-4 w-4 text-[#FF5C7A]" />
                Mark all absent
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            {banner && (
              <div
                role="status"
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                  banner.type === "success"
                    ? "border-[#65a30d]/40 dark:border-[#C6F432]/40 bg-[#C6F432]/12 text-[#3f6212] dark:text-[#C6F432]"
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
                  aria-label="Dismiss"
                  className="cursor-pointer opacity-70 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {loadingSession ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading roster...
              </div>
            ) : students.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No students enrolled in {selectedClass?.name}.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {students.map((student) => {
                  const status = statuses[student.id];
                  const isPresent = status === "present";
                  const isAbsent = status === "absent";

                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => toggleStudentStatus(student.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 active:scale-[0.99] cursor-pointer ${
                        isPresent
                          ? "border-[#65a30d]/40 dark:border-[#C6F432]/40 bg-[#C6F432]/10"
                          : isAbsent
                          ? "border-[#FF5C7A]/45 bg-[#FF5C7A]/10"
                          : "border-border bg-background/60 dark:bg-[#0E0E15] hover:border-primary/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">
                          {student.fullName}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground truncate">
                          {student.rollNumber ?? student.email}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {isPresent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C6F432] text-[#0B0B12] px-2.5 py-1 text-xs font-semibold">
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                            Present
                          </span>
                        ) : isAbsent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5C7A] text-white px-2.5 py-1 text-xs font-semibold">
                            <X className="h-3.5 w-3.5 stroke-[2.5]" />
                            Absent
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-border bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
                            Tap
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="pt-2 flex justify-end border-t border-border">
              <Button
                type="button"
                size="lg"
                className="w-full sm:w-auto min-w-[200px]"
                disabled={saving || loadingSession || students.length === 0}
                onClick={handleSave}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {existingSessionId ? "Update Attendance" : "Save Attendance"}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
