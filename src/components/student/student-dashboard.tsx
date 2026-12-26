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

function MiniProgressRing({
  percentage,
  color,
}: {
  percentage: number;
  color: string;
}) {
  const size = 54;
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative h-[54px] w-[54px] flex items-center justify-center shrink-0">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-foreground/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute font-heading text-xs font-bold">
        {percentage}%
      </span>
    </div>
  );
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
  const firstName = fullName.split(/\s+/)[0] || fullName;

  // Build last 7 recorded days for the signature capsule bar chart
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

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Greeting Header matching reference style */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            Welcome, <span className="font-extrabold">{firstName}!</span>{" "}
            <span className="font-normal text-foreground/85">
              Here&apos;s your attendance snapshot.
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
          <span>{todayFormatted}</span>
          {department && <span>· {department}</span>}
          {rollNumber && <Badge variant="secondary">{rollNumber}</Badge>}
          <Badge>View Only</Badge>
        </div>
      </div>

      {/* Overall Ring Hero + Recent 7-Day Capsule Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7">
          <CardContent className="p-6 sm:p-7">
            <AttendanceRing
              percentage={overall.percentage}
              present={overall.present}
              absent={overall.absent}
              held={overall.held}
            />
          </CardContent>
        </Card>

        {/* Capsule Bar Chart (Reference Middle Screen) */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Recent Sessions</CardTitle>
              <Badge variant="secondary">Last {recentDays.length} days</Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {recentDays.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                No recent attendance sessions yet.
              </p>
            ) : (
              <div className="rounded-2xl border border-border/70 bg-white/35 dark:bg-white/6 p-4">
                <div className="flex items-end justify-between gap-2 h-36">
                  {recentDays.map((d) => {
                    const isPeak = d.pct === 100;
                    const barHeight = Math.max(18, d.pct);
                    return (
                      <div
                        key={d.date}
                        title={`${d.date}: ${d.present}/${d.total} present (${d.pct}%)`}
                        className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                      >
                        <div className="w-full max-w-[30px] flex-1 flex items-end justify-center">
                          <div
                            className={`w-full rounded-full transition-all duration-500 ${
                              isPeak
                                ? "bg-[#0B2C2E] dark:bg-[#2DD4BF] shadow-md"
                                : d.pct >= 50
                                ? "bg-gradient-to-t from-[#0B2C2E]/45 to-white/80 dark:from-[#2DD4BF]/35 dark:to-white/40 border border-white/40"
                                : "bg-[#FF5C7A]/80"
                            }`}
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

      {/* Subject Score Cards (Reference "Today's stats" style) */}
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
                <Card
                  key={subj.subjectId}
                  className="hover:border-primary/45 flex flex-col justify-between"
                >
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
                      <MiniProgressRing
                        percentage={subj.percentage}
                        color={grade.ringColor}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border/60">
                      <Badge variant={grade.badgeVariant}>
                        {subj.held > 0 ? grade.label : "No Sessions"}
                      </Badge>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-emerald-700 dark:text-[#4ADE80] font-semibold">
                          {subj.present} present
                        </span>
                        <span className="text-[#be123c] dark:text-[#FF5C7A] font-semibold">
                          {subj.absent} absent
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
