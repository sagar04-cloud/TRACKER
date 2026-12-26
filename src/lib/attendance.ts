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
      textClass: "text-emerald-700 dark:text-[#4ADE80]",
      barClass: "bg-emerald-500 dark:bg-[#4ADE80]",
      ringColor: "#22C55E",
    };
  }
  if (percentage >= 75) {
    return {
      grade: "good",
      label: "Good",
      badgeVariant: "amber",
      textClass: "text-amber-700 dark:text-[#FBBF24]",
      barClass: "bg-[#F59E0B]",
      ringColor: "#F59E0B",
    };
  }
  return {
    grade: "low",
    label: "Low",
    badgeVariant: "red",
    textClass: "text-[#be123c] dark:text-[#FF5C7A]",
    barClass: "bg-[#FF5C7A]",
    ringColor: "#FF5C7A",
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
