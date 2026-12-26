export type UserRole = "master_admin" | "teacher" | "student";

export type AttendanceStatus = "present" | "absent";

export interface Profile {
  id: string;
  clerk_user_id: string | null;
  email: string;
  full_name: string;
  role: UserRole;
  roll_number: string | null;
  department: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  department: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClassEntity {
  id: string;
  name: string;
  section: string | null;
  semester: string | null;
  academic_year: string | null;
  subject_id: string;
  created_at: string;
  updated_at: string;
}

export interface ClassSession {
  id: string;
  class_id: string;
  session_date: string;
  marked_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  marked_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "master_admin":
      return "/master";
    case "teacher":
      return "/teacher";
    case "student":
      return "/student";
  }
}
