"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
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

export interface StudentSessionEvent {
  date: string; // YYYY-MM-DD
  subjectCode: string;
  subjectName: string;
  className: string;
  status: AttendanceStatus;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function AttendanceCalendar({
  events,
}: {
  events: StudentSessionEvent[];
}) {
  const latestDate = events[0]?.date ?? new Date().toISOString().slice(0, 10);
  const [cursor, setCursor] = React.useState(() => {
    const [y, m] = latestDate.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = React.useState<string>(latestDate);

  const eventsByDate = React.useMemo(() => {
    const map = new Map<string, StudentSessionEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const monthStart = new Date(cursor.year, cursor.month, 1);
  const startWeekday = monthStart.getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const monthLabel = monthStart.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  function shiftMonth(delta: number) {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  const cells: (number | null)[] = [
    ...Array.from({ length: startWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Attendance Calendar
          </CardTitle>
          <CardDescription>
            Tap any highlighted date to inspect present and absent classes.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-heading text-sm font-semibold min-w-[130px] text-center">
            {monthLabel}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 dark:bg-[#4ADE80]" />
            Present
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5C7A]" />
            Absent
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            Mixed day
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="text-center text-[11px] font-medium text-muted-foreground py-1"
            >
              {day}
            </div>
          ))}

          {cells.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-11 sm:h-12" />;
            }

            const dateStr = `${cursor.year}-${String(cursor.month + 1).padStart(
              2,
              "0"
            )}-${String(day).padStart(2, "0")}`;
            const dayEvents = eventsByDate.get(dateStr) ?? [];
            const hasEvents = dayEvents.length > 0;
            const presentCount = dayEvents.filter(
              (e) => e.status === "present"
            ).length;
            const absentCount = dayEvents.length - presentCount;

            const dayKind = !hasEvents
              ? "none"
              : absentCount === 0
              ? "present"
              : presentCount === 0
              ? "absent"
              : "mixed";

            const isSelected = selectedDate === dateStr;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`relative h-11 sm:h-12 rounded-2xl border flex flex-col items-center justify-center text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  isSelected
                    ? "border-[#0B2C2E] bg-[#0B2C2E] text-white dark:border-[#2DD4BF] dark:bg-[#2DD4BF]/25 dark:text-white shadow-sm"
                    : dayKind === "present"
                    ? "border-emerald-500/40 bg-emerald-500/12 text-foreground hover:border-emerald-500"
                    : dayKind === "absent"
                    ? "border-[#FF5C7A]/45 bg-[#FF5C7A]/12 text-foreground hover:border-[#FF5C7A]"
                    : dayKind === "mixed"
                    ? "border-[#F59E0B]/45 bg-[#F59E0B]/12 text-foreground hover:border-[#F59E0B]"
                    : "border-border/50 bg-white/30 dark:bg-white/5 text-muted-foreground hover:border-border"
                }`}
              >
                <span>{day}</span>
                {hasEvents && (
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      dayKind === "present"
                        ? "bg-emerald-500 dark:bg-[#4ADE80]"
                        : dayKind === "absent"
                        ? "bg-[#FF5C7A]"
                        : "bg-[#F59E0B]"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border bg-white/45 dark:bg-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-heading text-sm font-semibold">
              {selectedDate}
            </span>
            <span className="text-xs text-muted-foreground">
              {selectedDayEvents.length} session(s)
            </span>
          </div>

          {selectedDayEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No attendance sessions recorded on this day.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedDayEvents.map((ev, idx) => (
                <div
                  key={`${ev.className}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-white/60 dark:bg-white/8 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{ev.subjectCode}</Badge>
                      <span className="text-sm font-medium truncate">
                        {ev.subjectName}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {ev.className}
                    </p>
                  </div>
                  <Badge variant={ev.status === "present" ? "lime" : "red"}>
                    {ev.status === "present" ? "Present" : "Absent"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
