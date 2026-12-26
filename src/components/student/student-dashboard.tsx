"use client";

import * as React from "react";
import { getAttendanceGrade } from "@/lib/attendance";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceRing } from "@/components/student/attendance-ring";
import {
  AttendanceCalendar,
  type StudentSessionEvent,
} from "@/components/student/attendance-calendar";

export interface SubjectScoreCardData {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  held: number;
  present: number;
  absent: number;
  percentage: number;
}

export function StudentDashboard({
  fullName,
  rollNumber,
  department,
  overall,
  subjects,
  events,
}: {
  fullName: string;
  rollNumber: string | null;
  department: string | null;
  overall: {
    held: number;
    present: number;
    absent: number;
    percentage: number;
  };
  subjects: SubjectScoreCardData[];
  events: StudentSessionEvent[];
}) {
  const recentDays = React.useMemo(() => {
    const byDate = new Map<string, { present: number; total: number }>();
    for (const ev of events) {
      const entry = byDate.get(ev.date) ?? { present: 0, total: 0 };
      entry.total += 1;
      if (ev.status === "present") entry.present += 1;
      byDate.set(ev.date, entry);
    }

    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([date, counts]) => {
        const pct = Math.round((counts.present / counts.total) * 100);
        const dt = new Date(`${date}T12:00:00`);
        const dayLabel = dt.toLocaleDateString("en-US", { weekday: "short" });
        return { date, dayLabel, pct, ...counts };
      });
  }, [events]);

  return (
    <div className="space-y-6">
      {/* Clean Aligned Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            {fullName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {department ? `${department} · ` : ""}Read-only attendance overview
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          {rollNumber && <Badge variant="secondary">{rollNumber}</Badge>}
          <Badge>View Only</Badge>
        </div>
      </div>

      {/* Balanced 2-Column Hero Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-7 flex flex-col justify-center">
          <CardContent className="p-5 sm:p-6">
            <AttendanceRing
              percentage={overall.percentage}
              present={overall.present}
              absent={overall.absent}
              held={overall.held}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle>Recent Sessions</CardTitle>
            <Badge variant="secondary">Last {recentDays.length} days</Badge>
          </CardHeader>
          <CardContent className="pt-2">
            {recentDays.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                No recent attendance sessions yet.
              </p>
            ) : (
              <div className="rounded-xl border border-border bg-background/70 dark:bg-[#0E0E15] p-4">
                <div className="flex items-end justify-between gap-2 h-36">
                  {recentDays.map((d) => {
                    const barHeight = Math.max(16, d.pct);
                    const barColor =
                      d.pct === 100
                        ? "bg-[#65A30D] dark:bg-[#C6F432]"
                        : d.pct >= 50
                        ? "bg-primary"
                        : "bg-[#FF5C7A]";
                    return (
                      <div
                        key={d.date}
                        title={`${d.date}: ${d.present}/${d.total} present (${d.pct}%)`}
                        className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                      >
                        <div className="w-full max-w-[26px] flex-1 flex items-end justify-center">
                          <div
                            className={`w-full rounded-full transition-all duration-500 ${barColor}`}
                            style={{ height: `${barHeight}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {d.dayLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Subject Score Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold">
            Subject Score Cards
          </h2>
          <span className="text-xs text-muted-foreground">
            {subjects.length} subject(s)
          </span>
        </div>

        {subjects.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              You are not enrolled in any subjects yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.map((subj) => {
              const grade = getAttendanceGrade(subj.percentage);
              return (
                <Card key={subj.subjectId} className="hover:border-primary/40">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <Badge variant="secondary">{subj.subjectCode}</Badge>
                        <h3 className="font-heading text-base font-semibold leading-snug pt-1">
                          {subj.subjectName}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {subj.held} classes held
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`font-heading text-2xl font-bold ${
                            subj.held > 0
                              ? grade.textClass
                              : "text-muted-foreground"
                          }`}
                        >
                          {subj.percentage}%
                        </p>
                        <Badge variant={grade.badgeVariant} className="mt-1">
                          {subj.held > 0 ? grade.label : "No Sessions"}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${grade.barClass}`}
                          style={{ width: `${subj.percentage}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#4D7C0F] dark:text-[#C6F432] font-medium">
                          {subj.present} Present
                        </span>
                        <span className="text-[#be123c] dark:text-[#FF5C7A] font-medium">
                          {subj.absent} Absent
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Attendance Calendar */}
      <AttendanceCalendar events={events} />
    </div>
  );
}
