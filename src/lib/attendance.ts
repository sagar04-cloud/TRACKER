export type AttendanceGrade = "great" | "good" | "low";

export function getAttendanceGrade(percentage: number): {
  grade: AttendanceGrade;
  label: string;
  badgeVariant: "lime" | "amber" | "red";
  textClass: string;
  barClass: string;
  ringColor: string;
} {
  if (percentage >= 90) {
    return {
      grade: "great",
      label: "Great",
      badgeVariant: "lime",
      textClass: "text-[#4D7C0F]",
      barClass: "bg-[#65A30D]",
      ringColor: "#65A30D",
    };
  }
  if (percentage >= 75) {
    return {
      grade: "good",
      label: "Good",
      badgeVariant: "amber",
      textClass: "text-amber-700",
      barClass: "bg-[#F59E0B]",
      ringColor: "#D97706",
    };
  }
  return {
    grade: "low",
    label: "Low",
    badgeVariant: "red",
    textClass: "text-[#be123c]",
    barClass: "bg-[#E11D48]",
    ringColor: "#E11D48",
  };
}

export function getTargetGuidance(present: number, held: number): {
  kind: "empty" | "recover" | "boundary" | "safe";
  text: string;
} {
  if (held === 0) {
    return { kind: "empty", text: "No sessions held yet" };
  }
  const ratio = present / held;
  if (ratio < 0.75) {
    const needed = Math.max(1, Math.ceil((0.75 * held - present) / 0.25));
    return {
      kind: "recover",
      text: `Attend next ${needed} class${needed === 1 ? "" : "es"} for 75%`,
    };
  }
  const buffer = Math.floor(present / 0.75 - held);
  if (buffer <= 0) {
    return {
      kind: "boundary",
      text: "At 75% threshold — attend next class",
    };
  }
  return {
    kind: "safe",
    text: `Buffer: ${buffer} class${buffer === 1 ? "" : "es"} above 75%`,
  };
}

export function escapeCsvCell(
  value: string | number | null | undefined
): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
