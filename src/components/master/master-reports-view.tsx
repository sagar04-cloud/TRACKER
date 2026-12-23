"use client";

import * as React from "react";
import { AlertTriangle, Download, Search } from "lucide-react";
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

export interface ClassReportSummary {
  classId: string;
  className: string;
  subjectCode: string;
  subjectName: string;
  teacherNames: string[];
  enrolledCount: number;
  sessionsCount: number;
  presentCount: number;
  totalMarks: number;
  percentage: number;
}

export interface LowStudentEntry {
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  email: string;
  className: string;
  subjectCode: string;
  held: number;
  present: number;
  absent: number;
  percentage: number;
}

export function MasterReportsView({
  overallPct,
  totalSessions,
  totalRecords,
  classSummaries,
  lowStudents,
}: {
  overallPct: number;
  totalSessions: number;
  totalRecords: number;
  classSummaries: ClassReportSummary[];
  lowStudents: LowStudentEntry[];
}) {
  const [search, setSearch] = React.useState("");

  const filteredLow = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return lowStudents;
    return lowStudents.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        (s.rollNumber ?? "").toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.subjectCode.toLowerCase().includes(q)
    );
  }, [lowStudents, search]);

  function exportInstitutionCsv() {
    downloadCsv(
      `presently-institution-report-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Subject Code",
        "Subject Name",
        "Class",
        "Teachers",
        "Enrolled Students",
        "Sessions Held",
        "Present Marks",
        "Total Marks",
        "Attendance %",
        "Status",
      ],
      classSummaries.map((c) => [
        c.subjectCode,
        c.subjectName,
        c.className,
        c.teacherNames.join("; "),
        c.enrolledCount,
        c.sessionsCount,
        c.presentCount,
        c.totalMarks,
        `${c.percentage}%`,
        getAttendanceGrade(c.percentage).label,
      ])
    );
  }

  const overallGrade = getAttendanceGrade(overallPct);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Institution Reports
          </h1>
          <p className="text-sm text-muted-foreground">
            Campus-wide attendance performance across all classes and subjects.
          </p>
        </div>

        <Button type="button" variant="outline" onClick={exportInstitutionCsv}>
          <Download className="h-4 w-4" />
          Export Report CSV
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider">
              Overall Attendance
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-baseline gap-2">
            <span className={`font-heading text-3xl font-bold ${overallGrade.textClass}`}>
              {overallPct}%
            </span>
            <Badge variant={overallGrade.badgeVariant}>
              {overallGrade.label}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider">
              Sessions Held
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-heading text-3xl font-bold">{totalSessions}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider">
              Attendance Marks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-heading text-3xl font-bold text-primary">
              {totalRecords}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider">
              Below 75% Alerts
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-heading text-3xl font-bold text-[#FF5C7A]">
              {lowStudents.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Class Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Class & Subject Breakdown</CardTitle>
          <CardDescription>
            Attendance rate per class section and assigned faculty.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {classSummaries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No classes recorded yet.
            </p>
          ) : (
            classSummaries.map((c) => {
              const grade = getAttendanceGrade(c.percentage);
              return (
                <div
                  key={c.classId}
                  className="rounded-2xl border border-border bg-background/40 p-4 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary">{c.subjectCode}</Badge>
                        <span className="font-heading font-semibold">
                          {c.className}
                        </span>
                        <Badge variant={grade.badgeVariant}>
                          {c.percentage}% · {grade.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {c.subjectName} · Teachers:{" "}
                        {c.teacherNames.length > 0
                          ? c.teacherNames.join(", ")
                          : "Unassigned"}
                      </p>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-3 shrink-0">
                      <span>{c.enrolledCount} students</span>
                      <span>{c.sessionsCount} sessions</span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${grade.barClass}`}
                      style={{ width: `${c.percentage}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Low Attendance Watchlist */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#FF5C7A]" />
              Low Attendance Watchlist (&lt;75%)
            </CardTitle>
            <CardDescription>
              Student-class enrollments currently below the 75% threshold.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              id="master-reports-search"
              name="master_reports_search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or class..."
              aria-label="Search low attendance students"
              className="h-9 pl-8 text-xs"
            />
          </div>
        </CardHeader>
        <CardContent>
          {filteredLow.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No students currently below 75% attendance.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filteredLow.map((item, idx) => (
                <div
                  key={`${item.studentId}-${item.className}-${idx}`}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">
                        {item.studentName}
                      </span>
                      {item.rollNumber && (
                        <span className="text-xs font-mono text-muted-foreground">
                          {item.rollNumber}
                        </span>
                      )}
                      <Badge variant="secondary">{item.subjectCode}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {item.className}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {item.present} present · {item.absent} absent out of{" "}
                      {item.held} sessions
                    </p>
                  </div>
                  <Badge variant="red" className="self-start sm:self-center">
                    {item.percentage}% Low
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
