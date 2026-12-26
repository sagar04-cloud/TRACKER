"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Download, Pencil, Search } from "lucide-react";
import { downloadCsv, getAttendanceGrade } from "@/lib/attendance";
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

export interface TeacherClassReport {
  classId: string;
  className: string;
  subjectCode: string;
  subjectName: string;
  sessionsHeld: number;
  averagePct: number;
  students: {
    id: string;
    fullName: string;
    rollNumber: string | null;
    email: string;
    held: number;
    present: number;
    absent: number;
    percentage: number;
  }[];
  sessions: {
    id: string;
    sessionDate: string;
    notes: string | null;
    presentCount: number;
    absentCount: number;
  }[];
}

export function TeacherReportsView({
  reports,
}: {
  reports: TeacherClassReport[];
}) {
  const [selectedClassId, setSelectedClassId] = React.useState<string>(
    reports[0]?.classId ?? ""
  );
  const [onlyLow, setOnlyLow] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const activeReport =
    reports.find((r) => r.classId === selectedClassId) ?? null;

  const filteredStudents = React.useMemo(() => {
    if (!activeReport) return [];
    const q = search.trim().toLowerCase();
    return activeReport.students.filter((s) => {
      if (onlyLow && s.percentage >= 75) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.rollNumber ?? "").toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [activeReport, onlyLow, search]);

  const trendSessions = React.useMemo(() => {
    if (!activeReport) return [];
    return activeReport.sessions.slice(0, 10).reverse();
  }, [activeReport]);

  function handleExportCsv() {
    if (!activeReport) return;
    downloadCsv(
      `${activeReport.subjectCode}-${activeReport.className.replace(/[^a-z0-9]+/gi, "-")}-attendance.csv`,
      [
        "Roll Number",
        "Student Name",
        "Email",
        "Classes Held",
        "Present",
        "Absent",
        "Attendance %",
        "Status",
      ],
      activeReport.students.map((s) => [
        s.rollNumber ?? "",
        s.fullName,
        s.email,
        s.held,
        s.present,
        s.absent,
        `${s.percentage}%`,
        getAttendanceGrade(s.percentage).label,
      ])
    );
  }

  if (reports.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No assigned classes found.
        </CardContent>
      </Card>
    );
  }

  const lowCount =
    activeReport?.students.filter((s) => s.held > 0 && s.percentage < 75)
      .length ?? 0;
  const greatCount =
    activeReport?.students.filter((s) => s.held > 0 && s.percentage >= 90)
      .length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Class Reports &amp; Exports
          </h1>
          <p className="text-sm text-muted-foreground">
            Track class averages, spot low-attendance students, and export CSVs.
          </p>
        </div>

        {activeReport && (
          <Button type="button" variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        )}
      </div>

      {/* Class Picker */}
      <div className="flex flex-wrap gap-2">
        {reports.map((rep) => {
          const active = rep.classId === selectedClassId;
          return (
            <button
              key={rep.classId}
              type="button"
              onClick={() => setSelectedClassId(rep.classId)}
              className={`rounded-xl px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {rep.subjectCode} · {rep.className}
            </button>
          );
        })}
      </div>

      {activeReport && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-[11px] uppercase tracking-wider">
                  Class Average
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p
                  className={`font-heading text-3xl font-bold tabular-nums ${
                    getAttendanceGrade(activeReport.averagePct).textClass
                  }`}
                >
                  {activeReport.averagePct}%
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-[11px] uppercase tracking-wider">
                  Sessions Held
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-heading text-3xl font-bold tabular-nums">
                  {activeReport.sessionsHeld}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-[11px] uppercase tracking-wider">
                  Great (90%+)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-heading text-3xl font-bold tabular-nums text-[#4D7C0F]">
                  {greatCount}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-[11px] uppercase tracking-wider">
                  Low (&lt;75%)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-heading text-3xl font-bold tabular-nums text-[#be123c]">
                  {lowCount}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Session Trend Strip */}
          {trendSessions.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Session Attendance Trend</CardTitle>
                <CardDescription>
                  Attendance percentage across the last {trendSessions.length}{" "}
                  session(s).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-xl border border-border bg-background p-4">
                  <div className="flex items-end gap-2 h-28">
                    {trendSessions.map((sess) => {
                      const total = sess.presentCount + sess.absentCount;
                      const pct =
                        total > 0
                          ? Math.round((sess.presentCount / total) * 100)
                          : 0;
                      const grade = getAttendanceGrade(pct);
                      return (
                        <div
                          key={sess.id}
                          title={`${sess.sessionDate}: ${sess.presentCount}/${total} (${pct}%)`}
                          className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-0"
                        >
                          <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                            {pct}%
                          </span>
                          <div className="w-full max-w-[26px] flex-1 flex items-end justify-center">
                            <div
                              className={`w-full rounded-md ${grade.barClass}`}
                              style={{ height: `${Math.max(12, pct)}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-muted-foreground truncate max-w-full">
                            {sess.sessionDate.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Student Roster Report: Desktop Table + Mobile List */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>{activeReport.className} Roster</CardTitle>
                <CardDescription>{activeReport.subjectName}</CardDescription>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <button
                  type="button"
                  onClick={() => setOnlyLow((p) => !p)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    onlyLow
                      ? "border-[#FF5C7A]/40 bg-[#FF5C7A]/12 text-[#be123c]"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Low Only (&lt;75%)
                </button>
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="teacher-reports-search"
                    name="teacher_reports_search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter student..."
                    aria-label="Filter student in class report"
                    className="h-9 pl-8 text-xs"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredStudents.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No students match the current filter.
                </p>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-sm">
                      <thead className="bg-background text-xs text-muted-foreground border-b border-border">
                        <tr>
                          <th className="text-left px-4 py-2.5 font-medium">
                            Roll No
                          </th>
                          <th className="text-left px-4 py-2.5 font-medium">
                            Student
                          </th>
                          <th className="text-right px-4 py-2.5 font-medium">
                            Held
                          </th>
                          <th className="text-right px-4 py-2.5 font-medium">
                            Present
                          </th>
                          <th className="text-right px-4 py-2.5 font-medium">
                            Absent
                          </th>
                          <th className="text-right px-4 py-2.5 font-medium">
                            Rate
                          </th>
                          <th className="text-right px-4 py-2.5 font-medium">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {filteredStudents.map((s) => {
                          const grade = getAttendanceGrade(s.percentage);
                          return (
                            <tr
                              key={s.id}
                              className="hover:bg-secondary/40 transition-colors"
                            >
                              <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                                {s.rollNumber ?? "—"}
                              </td>
                              <td className="px-4 py-2.5 font-medium">
                                {s.fullName}
                              </td>
                              <td className="px-4 py-2.5 text-right">{s.held}</td>
                              <td className="px-4 py-2.5 text-right text-[#4D7C0F]">
                                {s.present}
                              </td>
                              <td className="px-4 py-2.5 text-right text-[#be123c]">
                                {s.absent}
                              </td>
                              <td
                                className={`px-4 py-2.5 text-right font-heading font-bold ${grade.textClass}`}
                              >
                                {s.percentage}%
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <Badge variant={grade.badgeVariant}>
                                  {grade.label}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Rows */}
                  <div className="md:hidden divide-y divide-border">
                    {filteredStudents.map((s) => {
                      const grade = getAttendanceGrade(s.percentage);
                      return (
                        <div
                          key={s.id}
                          className="py-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">
                              {s.fullName}
                            </p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {s.rollNumber ? `${s.rollNumber} · ` : ""}
                              {s.present}/{s.held} present
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums">
                            <span
                              className={`font-heading text-sm font-bold ${grade.textClass}`}
                            >
                              {s.percentage}%
                            </span>
                            <Badge variant={grade.badgeVariant}>
                              {grade.label}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Session History with 1-Click Edit */}
          <Card>
            <CardHeader>
              <CardTitle>Recorded Sessions</CardTitle>
              <CardDescription>
                Select Edit on any session to adjust attendance.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activeReport.sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No sessions recorded yet for this class.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {activeReport.sessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap tabular-nums">
                          <span className="font-mono text-sm font-semibold">
                            {sess.sessionDate}
                          </span>
                          <Badge variant="lime">
                            {sess.presentCount} present
                          </Badge>
                          <Badge variant="red">{sess.absentCount} absent</Badge>
                        </div>
                        {sess.notes && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {sess.notes}
                          </p>
                        )}
                      </div>
                      <Link
                        href={`/teacher?classId=${activeReport.classId}&date=${sess.sessionDate}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-medium hover:border-primary/50 hover:text-primary transition-colors shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
