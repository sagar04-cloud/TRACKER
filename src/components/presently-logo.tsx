import * as React from "react";

export function PresentlyLogo({ className = "h-7 w-7" }: { className?: string }) {
  // Signature diamond dot-matrix mark
  const dots = [
    // col 0
    { cx: 4, cy: 12, r: 1.5, o: 0.45 },
    // col 1
    { cx: 8, cy: 8.5, r: 1.6, o: 0.65 },
    { cx: 8, cy: 15.5, r: 1.6, o: 0.65 },
    // col 2
    { cx: 12, cy: 5, r: 1.8, o: 0.85 },
    { cx: 12, cy: 12, r: 1.9, o: 1 },
    { cx: 12, cy: 19, r: 1.8, o: 0.85 },
    // col 3
    { cx: 16, cy: 8.5, r: 2.0, o: 1 },
    { cx: 16, cy: 15.5, r: 2.0, o: 1 },
    // col 4
    { cx: 20, cy: 12, r: 2.1, o: 1 },
  ];

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {dots.map((d, i) => (
        <circle key={i} cx={d.cx} cy={d.cy} r={d.r} opacity={d.o} />
      ))}
    </svg>
  );
}
