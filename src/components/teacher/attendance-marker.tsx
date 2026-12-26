"use client";

import * as React from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  Save,
  Search,
  Trash2,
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
  heading = "Mark Attendance",
  subtitle = "Pick a class and date, tap Mark all present, then tap absentees.",
}: {
  teacherId: string;
  classes: TeacherClassOption[];
  initialClassId?: string;
  initialDate: string;
  initialSession?: InitialSessionSnapshot | null;
  heading?: string;
  subtitle?: string;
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

  const [rollSearch, setRollSearch] = React.useState("");
  const [absentOnly, setAbsentOnly] = React.useState(false);
  const [loadingSession, setLoadingSession] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = React.useState(false);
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
    setAbsentOnly(false);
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

  async function handleDeleteSession() {
    if (!existingSessionId || !selectedClass) return;
    setDeleting(true);
    setBanner(null);

    try {
      const { error } = await supabase
        .from("class_sessions")
        .delete()
        .eq("id", existingSessionId);
      if (error) throw error;

      const cacheKey = `${selectedClass.id}:${sessionDate}`;
      sessionCacheRef.current.set(cacheKey, {
        classId: selectedClass.id,
        date: sessionDate,
        sessionId: null,
        notes: "",
        updatedAt: null,
        statuses: {},
      });
      setExistingSessionId(null);
      setLastUpdatedAt(null);
      setNotes("");
      setStatuses({});
      setRecentDatesByClass((prev) => ({
        ...prev,
        [selectedClass.id]: (prev[selectedClass.id] ?? []).filter(
          (d) => d !== sessionDate
        ),
      }));
      setConfirmDeleteOpen(false);
      setBanner({
        type: "success",
        text: `Deleted attendance session for ${selectedClass.name} (${sessionDate}).`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to delete session.",
      });
    } finally {
      setDeleting(false);
    }
  }

  const students = React.useMemo(
    () => selectedClass?.students ?? [],
    [selectedClass]
  );

  const visibleStudents = React.useMemo(() => {
    const q = rollSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (absentOnly && statuses[s.id] !== "absent") return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.rollNumber ?? "").toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [students, rollSearch, absentOnly, statuses]);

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

  const presentCount = students.filter(
    (s) => statuses[s.id] === "present"
  ).length;
  const absentCount = students.filter(
    (s) => statuses[s.id] === "absent"
  ).length;
  const unmarkedCount = students.length - presentCount - absentCount;
  const recentDates = recentDatesByClass[selectedClassId] ?? [];

  return (
    <div className="space-y-6 pb-16 md:pb-0">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold">
          {heading}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Rail */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Classes</CardTitle>
              <CardDescription>Select a class to mark</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {classes.map((cls) => {
                const active = cls.id === selectedClassId;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${active
                      ? "border-primary bg-primary/10"
                      : "border-border bg-background hover:border-foreground/25"
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-medium text-primary">
                        {cls.subjectCode}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {cls.students.length} students
                      </span>
                    </div>
                    <p className="font-heading font-semibold text-sm mt-1">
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
                  <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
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
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${d === sessionDate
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

              {existingSessionId && (
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full text-[#be123c] hover:border-[#FF5C7A]/50"
                    onClick={() => setConfirmDeleteOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Saved Session
                  </Button>
                </div>
              )}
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
              <div className="flex items-center gap-2 flex-wrap tabular-nums">
                <Badge variant="lime">{presentCount} Present</Badge>
                <Badge variant="red">{absentCount} Absent</Badge>
                {unmarkedCount > 0 && (
                  <Badge variant="secondary">{unmarkedCount} Unmarked</Badge>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="lime"
                  size="sm"
                  onClick={markAllPresent}
                  disabled={loadingSession || students.length === 0}
                >
                  <CheckCheck className="h-4 w-4" />
                  Mark all present
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={markAllAbsent}
                  disabled={loadingSession || students.length === 0}
                >
                  <UserX className="h-4 w-4 text-[#FF5C7A]" />
                  Mark all absent
                </Button>
                <button
                  type="button"
                  onClick={() => setAbsentOnly((p) => !p)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 h-8.5 text-xs font-medium transition-colors cursor-pointer ${absentOnly
                    ? "border-[#FF5C7A]/40 bg-[#FF5C7A]/12 text-[#be123c]"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  Absent only
                </button>
              </div>

              <div className="relative w-full sm:w-52">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  id="rollcall-search"
                  name="rollcall_search"
                  value={rollSearch}
                  onChange={(e) => setRollSearch(e.target.value)}
                  placeholder="Search roll no / name"
                  aria-label="Search student in roll call"
                  className="h-8.5 pl-8 text-xs"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            {banner && (
              <div
                role="status"
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${banner.type === "success"
                  ? "border-[#65a30d]/35 bg-[#84cc16]/12 text-[#3f6212]"
                  : "border-[#FF5C7A]/35 bg-[#FF5C7A]/12 text-[#be123c]"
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
            ) : visibleStudents.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {students.length === 0
                  ? `No students enrolled in ${selectedClass?.name}.`
                  : "No students match your current search/filter."}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleStudents.map((student) => {
                  const status = statuses[student.id];
                  const isPresent = status === "present";
                  const isAbsent = status === "absent";

                  return (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => toggleStudentStatus(student.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${isPresent
                        ? "border-[#65a30d]/35 bg-[#84cc16]/12"
                        : isAbsent
                          ? "border-[#FF5C7A]/40 bg-[#FF5C7A]/10"
                          : "border-border bg-background hover:border-foreground/25"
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
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#65A30D] text-white px-2.5 py-1 text-xs font-semibold">
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                            Present
                          </span>
                        ) : isAbsent ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#FF5C7A] text-white px-2.5 py-1 text-xs font-semibold">
                            <X className="h-3.5 w-3.5 stroke-[2.5]" />
                            Absent
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-lg border border-border bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
                            Tap
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="hidden md:flex pt-3 justify-end border-t border-border">
              <Button
                type="button"
                size="lg"
                className="min-w-[200px]"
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

      {/* Sticky Mobile Save Bar */}
      <div className="md:hidden fixed bottom-16 inset-x-3 z-20 rounded-xl border border-border bg-card/95 backdrop-blur-md p-2.5 flex items-center justify-between gap-3 shadow-lg">
        <div className="text-xs tabular-nums pl-1">
          <span className="text-[#4D7C0F] font-semibold">
            {presentCount} P
          </span>
          <span className="text-muted-foreground mx-1.5">·</span>
          <span className="text-[#be123c] font-semibold">
            {absentCount} A
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={saving || loadingSession || students.length === 0}
          onClick={handleSave}
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {existingSessionId ? "Update" : "Save"}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete attendance session?"
        description={`This will permanently remove the saved attendance record for ${selectedClass?.name ?? "this class"} on ${sessionDate}.`}
        confirmLabel="Delete Session"
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteSession}
      />
    </div>
  );
}
