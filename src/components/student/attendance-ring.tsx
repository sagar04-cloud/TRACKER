"use client";

import * as React from "react";
import { getAttendanceGrade } from "@/lib/attendance";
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

  React.useEffect(() => {
    let frame = 0;
    const duration = 850;
    const start = performance.now();

    function step(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedPct(Math.round(eased * percentage));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    }

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [percentage]);

  const size = 176;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (animatedPct / 100) * circumference;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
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
              filter: `drop-shadow(0 0 10px ${grade.ringColor}55)`,
              transition: "stroke-dashoffset 120ms linear",
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`font-heading text-4xl font-bold ${grade.textClass}`}>
            {animatedPct}%
          </span>
          <Badge variant={grade.badgeVariant} className="mt-1">
            {grade.label}
          </Badge>
        </div>
      </div>

      <div className="flex-1 w-full space-y-4 text-center sm:text-left">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Overall Standing
          </p>
          <h2 className="font-heading text-xl sm:text-2xl font-bold mt-0.5">
            {percentage >= 90
              ? "Excellent consistency"
              : percentage >= 75
              ? "On track — keep it steady"
              : "Action needed — below 75%"}
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Great: 90%+ · Good: 75% to &lt;90% · Low: below 75%
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-background/50 p-3">
            <p className="text-[11px] text-muted-foreground">Classes Held</p>
            <p className="font-heading text-xl font-bold mt-0.5">{held}</p>
          </div>
          <div className="rounded-xl border border-[#C6F432]/30 bg-[#C6F432]/10 p-3">
            <p className="text-[11px] text-muted-foreground">Present</p>
            <p className="font-heading text-xl font-bold text-[#5A8C00] dark:text-[#C6F432] mt-0.5">
              {present}
            </p>
          </div>
          <div className="rounded-xl border border-[#FF5C7A]/30 bg-[#FF5C7A]/10 p-3">
            <p className="text-[11px] text-muted-foreground">Absent</p>
            <p className="font-heading text-xl font-bold text-[#E11D48] dark:text-[#FF5C7A] mt-0.5">
              {absent}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
