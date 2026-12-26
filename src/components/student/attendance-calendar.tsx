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
  date: string;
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
  const [subjectFilter, setSubjectFilter] = React.useState<string>("all");

  const subjectOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) {
      if (!map.has(ev.subjectCode)) map.set(ev.subjectCode, ev.subjectName);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [events]);

  const filteredEvents = React.useMemo(() => {
    if (subjectFilter === "all") return events;
    return events.filter((e) => e.subjectCode === subjectFilter);
  }, [events, subjectFilter]);

  const latestDate =
    filteredEvents[0]?.date ?? new Date().toISOString().slice(0, 10);
  const [cursor, setCursor] = React.useState(() => {
    const [y, m] = latestDate.split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = React.useState<string>(latestDate);

  const eventsByDate = React.useMemo(() => {
    const map = new Map<string, StudentSessionEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [filteredEvents]);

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
      <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Attendance Calendar
          </CardTitle>
          <CardDescription>
            Filter by subject or select a date to inspect sessions.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subjectOptions.length > 1 && (
            <select
              id="student-calendar-subject"
              name="calendar_subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter calendar by subject"
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Subjects</option>
              {subjectOptions.map(([code, name]) => (
                <option key={code} value={code}>
                  {code} · {name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-heading text-xs sm:text-sm font-semibold min-w-[120px] text-center">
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
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#65A30D]" />
              Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FF5C7A]" />
              Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#F5A623]" />
              Mixed
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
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
                return <div key={`empty-${idx}`} className="h-10 sm:h-11" />;
              }

              const dateStr = `${cursor.year}-${String(
                cursor.month + 1
              ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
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
                  className={`relative h-10 sm:h-11 rounded-xl border flex flex-col items-center justify-center text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : dayKind === "present"
                      ? "border-[#65a30d]/35 bg-[#84cc16]/12 text-foreground hover:border-[#65a30d]/60"
                      : dayKind === "absent"
                      ? "border-[#FF5C7A]/35 bg-[#FF5C7A]/10 text-foreground hover:border-[#FF5C7A]/60"
                      : dayKind === "mixed"
                      ? "border-[#F5A623]/35 bg-[#F5A623]/10 text-foreground hover:border-[#F5A623]/60"
                      : "border-border/60 bg-background text-muted-foreground hover:border-border"
                  }`}
                >
                  <span>{day}</span>
                  {hasEvents && (
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        isSelected
                          ? "bg-white"
                          : dayKind === "present"
                          ? "bg-[#65A30D]"
                          : dayKind === "absent"
                          ? "bg-[#FF5C7A]"
                          : "bg-[#F5A623]"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-border bg-background p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <span className="font-heading text-sm font-semibold tabular-nums">
              {selectedDate}
            </span>
            <Badge variant="secondary">
              {selectedDayEvents.length} session(s)
            </Badge>
          </div>

          {selectedDayEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">
              No attendance sessions recorded on this date.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedDayEvents.map((ev, idx) => (
                <div
                  key={`${ev.className}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{ev.subjectCode}</Badge>
                      <span className="text-xs font-semibold truncate">
                        {ev.subjectName}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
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
