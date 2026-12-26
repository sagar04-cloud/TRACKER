"use client";

import * as React from "react";
import { getAttendanceGrade, getTargetGuidance } from "@/lib/attendance";
import { Badge } from "@/components/ui/badge";

export function AttendanceRing({
  percentage,
  present,
  absent,
  held,
}: {
  percentage: number;
  present: number;
  absent: number;
  held: number;
}) {
  const [animatedPct, setAnimatedPct] = React.useState(0);
  const grade = getAttendanceGrade(percentage);
  const guidance = getTargetGuidance(present, held);

  React.useEffect(() => {
    let frame = 0;
    const duration = 750;
    const start = performance.now();

    function step(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedPct(Math.round(eased * percentage));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    }

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [percentage]);

  const size = 156;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative flex items-center justify-center shrink-0">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`Overall attendance ${percentage}%`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-secondary"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={grade.ringColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition: "stroke-dashoffset 120ms linear",
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`font-heading text-3xl font-bold tabular-nums ${grade.textClass}`}
          >
            {animatedPct}%
          </span>
          <Badge variant={grade.badgeVariant} className="mt-1">
            {grade.label}
          </Badge>
        </div>
      </div>

      <div className="flex-1 w-full space-y-3.5 text-center sm:text-left">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
            Overall Standing
          </p>
          <h2 className="font-heading text-xl font-bold mt-0.5">
            {percentage >= 90
              ? "Excellent consistency"
              : percentage >= 75
              ? "On track"
              : "Below 75% requirement"}
          </h2>
          <p
            className={`text-xs mt-1 font-medium ${
              guidance.kind === "recover"
                ? "text-[#be123c]"
                : guidance.kind === "boundary"
                ? "text-amber-700"
                : "text-muted-foreground"
            }`}
          >
            {guidance.text}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-background p-3">
            <p className="text-[11px] text-muted-foreground">Held</p>
            <p className="font-heading text-xl font-bold tabular-nums mt-0.5">
              {held}
            </p>
          </div>
          <div className="rounded-xl border border-[#65a30d]/30 bg-[#84cc16]/12 p-3">
            <p className="text-[11px] text-muted-foreground">Present</p>
            <p className="font-heading text-xl font-bold tabular-nums text-[#4D7C0F] mt-0.5">
              {present}
            </p>
          </div>
          <div className="rounded-xl border border-[#FF5C7A]/25 bg-[#FF5C7A]/10 p-3">
            <p className="text-[11px] text-muted-foreground">Absent</p>
            <p className="font-heading text-xl font-bold tabular-nums text-[#be123c] mt-0.5">
              {absent}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
