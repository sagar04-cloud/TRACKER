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
            Class Reports & Exports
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
              className={`rounded-full px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
                active
                  ? "bg-[#0B2C2E] text-white dark:bg-white dark:text-[#0B2C2E] shadow-sm font-semibold"
                  : "bg-white/55 dark:bg-white/8 border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {rep.subjectCode} · {rep.className}
            </button>
          );
        })}
      </div>

      {activeReport && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Class Average
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p
                  className={`font-heading text-3xl font-bold ${
                    getAttendanceGrade(activeReport.averagePct).textClass
                  }`}
                >
                  {activeReport.averagePct}%
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Sessions Held
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-heading text-3xl font-bold">
                  {activeReport.sessionsHeld}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Great (90%+)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-heading text-3xl font-bold text-emerald-700 dark:text-[#4ADE80]">
                  {greatCount}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-1.5">
                <CardDescription className="text-xs uppercase tracking-wider">
                  Low (&lt;75%)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="font-heading text-3xl font-bold text-[#FF5C7A]">
                  {lowCount}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Student Roster Report */}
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
                      ? "border-[#FF5C7A]/50 bg-[#FF5C7A]/15 text-[#FF5C7A]"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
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
                <div className="divide-y divide-border">
                  {filteredStudents.map((s) => {
                    const grade = getAttendanceGrade(s.percentage);
                    return (
                      <div
                        key={s.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">
                              {s.fullName}
                            </span>
                            {s.rollNumber && (
                              <span className="text-xs font-mono text-muted-foreground">
                                {s.rollNumber}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Held: {s.held} · Present: {s.present} · Absent:{" "}
                            {s.absent}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`font-heading text-base font-bold ${grade.textClass}`}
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
              )}
            </CardContent>
          </Card>

          {/* Session History with 1-Click Edit */}
          <Card>
            <CardHeader>
              <CardTitle>Recorded Sessions</CardTitle>
              <CardDescription>
                Tap Edit on any session to adjust attendance if a mistake was
                made.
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
                        <div className="flex items-center gap-2 flex-wrap">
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
