import type { UserRole } from "@/types/database";

export interface DemoUserSeed {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  rollNumber: string | null;
  department: string;
}

export const DEMO_PASSWORD = "Presently@2026!#";

export const DEMO_USERS: DemoUserSeed[] = [
  {
    email: "master@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Dr. Elena Vance",
    role: "master_admin",
    rollNumber: null,
    department: "Administration",
  },
  {
    email: "teacher1@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Prof. Marcus Chen",
    role: "teacher",
    rollNumber: null,
    department: "Computer Science",
  },
  {
    email: "teacher2@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Dr. Priya Nair",
    role: "teacher",
    rollNumber: null,
    department: "Mathematics",
  },
  {
    email: "student1@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Aarav Sharma",
    role: "student",
    rollNumber: "CS2026-001",
    department: "Computer Science",
  },
  {
    email: "student2@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Maya Patel",
    role: "student",
    rollNumber: "CS2026-002",
    department: "Computer Science",
  },
  {
    email: "student3@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Liam O'Connor",
    role: "student",
    rollNumber: "CS2026-003",
    department: "Computer Science",
  },
  {
    email: "student4@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Sofia Rodriguez",
    role: "student",
    rollNumber: "CS2026-004",
    department: "Computer Science",
  },
  {
    email: "student5@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Noah Kim",
    role: "student",
    rollNumber: "CS2026-005",
    department: "Computer Science",
  },
  {
    email: "student6@presently.edu",
    password: DEMO_PASSWORD,
    fullName: "Zara Al-Mansoor",
    role: "student",
    rollNumber: "CS2026-006",
    department: "Computer Science",
  },
];

export const DEMO_SUBJECTS = [
  {
    code: "CS301",
    name: "Data Structures & Algorithms",
    department: "Computer Science",
  },
  {
    code: "CS304",
    name: "Operating Systems",
    department: "Computer Science",
  },
  {
    code: "MA202",
    name: "Discrete Mathematics",
    department: "Mathematics",
  },
];

export const DEMO_CLASSES = [
  {
    name: "CS-4A · Algorithms",
    section: "A",
    semester: "Sem 4",
    academicYear: "2026-27",
    subjectCode: "CS301",
    teacherEmails: ["teacher1@presently.edu"],
    studentEmails: [
      "student1@presently.edu",
      "student2@presently.edu",
      "student3@presently.edu",
      "student4@presently.edu",
      "student5@presently.edu",
      "student6@presently.edu",
    ],
  },
  {
    name: "CS-4A · Systems",
    section: "A",
    semester: "Sem 4",
    academicYear: "2026-27",
    subjectCode: "CS304",
    teacherEmails: ["teacher1@presently.edu"],
    studentEmails: [
      "student1@presently.edu",
      "student2@presently.edu",
      "student3@presently.edu",
      "student4@presently.edu",
    ],
  },
  {
    name: "MA-4A · Discrete Math",
    section: "A",
    semester: "Sem 4",
    academicYear: "2026-27",
    subjectCode: "MA202",
    teacherEmails: ["teacher2@presently.edu"],
    studentEmails: [
      "student1@presently.edu",
      "student2@presently.edu",
      "student3@presently.edu",
      "student4@presently.edu",
      "student5@presently.edu",
      "student6@presently.edu",
    ],
  },
];
