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
            Select any date to view your class-by-class attendance status.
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

      <CardContent className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#65A30D] dark:bg-[#C6F432]" />
              Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5C7A]" />
              Absent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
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
                  className={`relative h-10 sm:h-11 rounded-xl border flex flex-col items-center justify-center text-xs font-medium transition-all cursor-pointer ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : dayKind === "present"
                      ? "border-[#65a30d]/35 dark:border-[#C6F432]/35 bg-[#C6F432]/12 text-foreground hover:border-[#C6F432]"
                      : dayKind === "absent"
                      ? "border-[#FF5C7A]/40 bg-[#FF5C7A]/12 text-foreground hover:border-[#FF5C7A]"
                      : dayKind === "mixed"
                      ? "border-[#F5A623]/40 bg-[#F5A623]/12 text-foreground hover:border-[#F5A623]"
                      : "border-border/60 bg-background/50 dark:bg-[#0E0E15] text-muted-foreground hover:border-border"
                  }`}
                >
                  <span>{day}</span>
                  {hasEvents && (
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        isSelected
                          ? "bg-white"
                          : dayKind === "present"
                          ? "bg-[#65A30D] dark:bg-[#C6F432]"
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

        <div className="lg:col-span-5 rounded-xl border border-border bg-background/70 dark:bg-[#0E0E15] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <span className="font-heading text-sm font-semibold">
              {selectedDate}
            </span>
            <Badge variant="secondary">
              {selectedDayEvents.length} session(s)
            </Badge>
          </div>

          {selectedDayEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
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
