"use client";

import { getAttendanceGrade } from "@/lib/attendance";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">
            {fullName}
          </h1>
          {rollNumber && <Badge variant="secondary">{rollNumber}</Badge>}
          <Badge>View Only</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {department ? `${department} · ` : ""}Your live attendance overview
          and subject breakdown.
        </p>
      </div>

      {/* Overall Ring Card */}
      <Card className="border-primary/25 bg-gradient-to-br from-card via-card to-primary/5">
        <CardContent className="p-6 sm:p-7">
          <AttendanceRing
            percentage={overall.percentage}
            present={overall.present}
            absent={overall.absent}
            held={overall.held}
          />
        </CardContent>
      </Card>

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
                <Card
                  key={subj.subjectId}
                  className="hover:border-primary/40 flex flex-col justify-between"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary">{subj.subjectCode}</Badge>
                      <Badge variant={grade.badgeVariant}>
                        {subj.held > 0 ? grade.label : "No Sessions"}
                      </Badge>
                    </div>
                    <CardTitle className="text-base pt-2">
                      {subj.subjectName}
                    </CardTitle>
                    <CardDescription>
                      {subj.held} classes held
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-end justify-between">
                      <span
                        className={`font-heading text-3xl font-bold ${
                          subj.held > 0
                            ? grade.textClass
                            : "text-muted-foreground"
                        }`}
                      >
                        {subj.percentage}%
                      </span>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-[#5A8C00] dark:text-[#C6F432] font-medium">
                          {subj.present} present
                        </span>
                        <span className="text-[#E11D48] dark:text-[#FF5C7A] font-medium">
                          {subj.absent} absent
                        </span>
                      </div>
                    </div>

                    <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${grade.barClass}`}
                        style={{ width: `${subj.percentage}%` }}
                      />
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
