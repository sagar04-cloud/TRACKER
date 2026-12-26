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

  // Load existing session & records when class or date changes (using cache first)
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
      // 1. Upsert the single class_session for (class_id, session_date)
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

      // 2. Upsert exactly one record per enrolled student for this session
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
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Mark Attendance
          </h1>
          <Badge variant="lime">Assigned Classes Only</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Pick a class and date, tap <strong>Mark all present</strong>, then tap
          any absentees and save.
        </p>
      </div>

      {/* Step 1: Class Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {classes.map((cls) => {
          const active = cls.id === selectedClassId;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => setSelectedClassId(cls.id)}
              className={`text-left rounded-3xl border p-4 backdrop-blur-xl transition-all duration-200 cursor-pointer ${
                active
                  ? "border-[#0B2C2E] bg-white/75 dark:border-[#2DD4BF] dark:bg-[#2DD4BF]/18 shadow-lg"
                  : "border-border bg-card hover:border-primary/45"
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
              <p className="font-heading font-semibold text-base mt-2">
                {cls.name}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {cls.subjectName}
              </p>
            </button>
          );
        })}
      </div>

      {/* Step 2: Date & Session Status */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Session Date & Details
              </CardTitle>
              <CardDescription>
                {existingSessionId ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-500 dark:text-amber-400 font-medium">
                    <Clock className="h-3.5 w-3.5" />
                    Editing saved session
                    {lastUpdatedAt
                      ? ` · Updated ${new Date(lastUpdatedAt).toLocaleString()}`
                      : ""}
                  </span>
                ) : (
                  "New session — no attendance saved for this date yet."
                )}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <Input
                id="session-date"
                name="session_date"
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                aria-label="Session date"
                className="w-44"
              />
            </div>
          </div>

          {recentDates.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-2">
              <span className="text-[11px] text-muted-foreground mr-1">
                Recent sessions:
              </span>
              {recentDates.slice(0, 5).map((d) => (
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
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center sm:justify-between">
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

            <div className="flex items-center gap-2 flex-wrap text-xs">
              <Badge variant="lime">{presentCount} Present</Badge>
              <Badge variant="red">{absentCount} Absent</Badge>
              {unmarkedCount > 0 && (
                <Badge variant="secondary">{unmarkedCount} Unmarked</Badge>
              )}
            </div>
          </div>

          <Input
            id="session-notes"
            name="session_notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional session topic or note (e.g. Lab 4: Trees)"
            aria-label="Session topic or notes"
            className="text-sm"
          />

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
                aria-label="Dismiss"
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Student Roster Cards */}
          {loadingSession ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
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
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 sm:p-4 text-left transition-all duration-150 active:scale-[0.99] cursor-pointer ${
                      isPresent
                        ? "border-emerald-500/45 bg-emerald-500/12"
                        : isAbsent
                        ? "border-[#FF5C7A]/55 bg-[#FF5C7A]/12"
                        : "border-border bg-white/45 dark:bg-white/6 hover:border-primary/45"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm sm:text-base truncate">
                        {student.fullName}
                      </p>
                      <p className="text-xs font-mono text-muted-foreground truncate">
                        {student.rollNumber ?? student.email}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {isPresent ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B2C2E] text-white dark:bg-[#4ADE80] dark:text-[#062022] px-3 py-1 text-xs font-semibold">
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          Present
                        </span>
                      ) : isAbsent ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5C7A] text-white px-3 py-1 text-xs font-semibold">
                          <X className="h-3.5 w-3.5 stroke-[2.5]" />
                          Absent
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-xs text-muted-foreground">
                          Tap to mark
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Save CTA */}
          <div className="pt-2 flex justify-end">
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
  );
}
