import type { NavItem } from "@/components/app-shell";

export const MASTER_NAV: NavItem[] = [
  { label: "Overview", href: "/master", icon: "dashboard" },
  { label: "Teachers & Students", href: "/master/users", icon: "users" },
  { label: "Classes & Assign", href: "/master/academics", icon: "classes" },
  { label: "Reports", href: "/master/reports", icon: "reports" },
  { label: "History", href: "/master/history", icon: "history" },
];

export const TEACHER_NAV: NavItem[] = [
  { label: "Attendance", href: "/teacher", icon: "attendance" },
  { label: "Reports", href: "/teacher/reports", icon: "reports" },
];

export const STUDENT_NAV: NavItem[] = [
  { label: "Dashboard", href: "/student", icon: "dashboard" },
];
