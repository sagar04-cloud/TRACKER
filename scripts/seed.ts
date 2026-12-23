import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { DEMO_CLASSES, DEMO_SUBJECTS, DEMO_USERS } from "../src/lib/demo-data";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getRecentWeekdays(count: number): string[] {
  const dates: string[] = [];
  const cursor = new Date();
  // Start from yesterday so today remains clean for live attendance marking tests
  cursor.setDate(cursor.getDate() - 1);

  while (dates.length < count) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return dates.reverse();
}

// Deterministic attendance pattern so students span Great (90%+), Good (75-89%), and Low (<75%)
function shouldBePresent(studentEmail: string, classIndex: number, sessionIndex: number): boolean {
  switch (studentEmail) {
    case "student1@presently.edu": // ~92-100% (Great)
      return !(classIndex === 0 && sessionIndex === 4);
    case "student2@presently.edu": // ~83% (Good)
      return sessionIndex % 6 !== (classIndex + 1) % 6;
    case "student3@presently.edu": // ~58% (Low)
      return sessionIndex % 5 !== 1 && sessionIndex % 3 !== 0;
    case "student4@presently.edu": // ~92-100% (Great)
      return !(classIndex === 2 && sessionIndex === 7);
    case "student5@presently.edu": // ~75-83% (Good)
      return sessionIndex % 4 !== 2;
    case "student6@presently.edu": // ~67% in CS301 (Low), ~83% in MA202 (Good)
      return classIndex === 0 ? sessionIndex % 3 !== 0 : sessionIndex % 5 !== 2;
    default:
      return true;
  }
}

async function seed() {
  loadEnvLocal();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (!url || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY in .env.local"
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log("Seeding Presently demo users...");
  const { data: existingAuthUsers, error: listError } =
    await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listError) {
    throw listError;
  }

  const userIdByEmail = new Map<string, string>();
  for (const u of existingAuthUsers.users) {
    if (u.email) userIdByEmail.set(u.email.toLowerCase(), u.id);
  }

  for (const demoUser of DEMO_USERS) {
    let userId = userIdByEmail.get(demoUser.email.toLowerCase());
    if (!userId) {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: demoUser.email,
        password: demoUser.password,
        email_confirm: true,
        user_metadata: {
          full_name: demoUser.fullName,
          role: demoUser.role,
        },
      });
      if (error) throw error;
      userId = created.user.id;
      userIdByEmail.set(demoUser.email.toLowerCase(), userId);
      console.log(`  Created auth user: ${demoUser.email} (${demoUser.role})`);
    } else {
      const { error } = await supabase.auth.admin.updateUserById(userId, {
        password: demoUser.password,
        email_confirm: true,
      });
      if (error) throw error;
      console.log(`  Synced existing user: ${demoUser.email}`);
    }

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: userId,
        email: demoUser.email,
        full_name: demoUser.fullName,
        role: demoUser.role,
        roll_number: demoUser.rollNumber,
        department: demoUser.department,
        is_active: true,
      },
      { onConflict: "id" }
    );
    if (profileError) throw profileError;
  }

  console.log("Seeding subjects...");
  const subjectIdByCode = new Map<string, string>();
  for (const subj of DEMO_SUBJECTS) {
    const { data, error } = await supabase
      .from("subjects")
      .upsert(subj, { onConflict: "code" })
      .select("id, code")
      .single();
    if (error) throw error;
    subjectIdByCode.set(data.code, data.id);
  }

  console.log("Seeding classes, teacher assignments, and student enrollments...");
  const classRecords: { id: string; name: string; teacherId: string; studentEmails: string[] }[] = [];

  for (const cls of DEMO_CLASSES) {
    const subjectId = subjectIdByCode.get(cls.subjectCode);
    if (!subjectId) throw new Error(`Missing subject ${cls.subjectCode}`);

    const { data: classRow, error: classError } = await supabase
      .from("classes")
      .upsert(
        {
          name: cls.name,
          section: cls.section,
          semester: cls.semester,
          academic_year: cls.academicYear,
          subject_id: subjectId,
        },
        { onConflict: "name,subject_id" }
      )
      .select("id, name")
      .single();
    if (classError) throw classError;

    for (const teacherEmail of cls.teacherEmails) {
      const teacherId = userIdByEmail.get(teacherEmail);
      if (!teacherId) continue;
      const { error } = await supabase
        .from("class_teachers")
        .upsert(
          { class_id: classRow.id, teacher_id: teacherId },
          { onConflict: "class_id,teacher_id" }
        );
      if (error) throw error;
    }

    for (const studentEmail of cls.studentEmails) {
      const studentId = userIdByEmail.get(studentEmail);
      if (!studentId) continue;
      const { error } = await supabase
        .from("class_students")
        .upsert(
          { class_id: classRow.id, student_id: studentId },
          { onConflict: "class_id,student_id" }
        );
      if (error) throw error;
    }

    classRecords.push({
      id: classRow.id,
      name: classRow.name,
      teacherId: userIdByEmail.get(cls.teacherEmails[0])!,
      studentEmails: cls.studentEmails,
    });
  }

  console.log("Seeding 12 past class sessions & attendance records...");
  const sessionDates = getRecentWeekdays(12);

  for (let cIdx = 0; cIdx < classRecords.length; cIdx++) {
    const cls = classRecords[cIdx];
    for (let sIdx = 0; sIdx < sessionDates.length; sIdx++) {
      const sessionDate = sessionDates[sIdx];
      const { data: sessionRow, error: sessionErr } = await supabase
        .from("class_sessions")
        .upsert(
          {
            class_id: cls.id,
            session_date: sessionDate,
            marked_by: cls.teacherId,
          },
          { onConflict: "class_id,session_date" }
        )
        .select("id")
        .single();
      if (sessionErr) throw sessionErr;

      const records = cls.studentEmails.map((email) => ({
        session_id: sessionRow.id,
        student_id: userIdByEmail.get(email)!,
        status: shouldBePresent(email, cIdx, sIdx) ? "present" : "absent",
        marked_by: cls.teacherId,
      }));

      const { error: recErr } = await supabase
        .from("attendance_records")
        .upsert(records, { onConflict: "session_id,student_id" });
      if (recErr) throw recErr;
    }
  }

  console.log("Seed complete!");
  console.log("\nDemo Login Credentials (Password for all: Presently@2026):");
  console.log("  Master Admin : master@presently.edu");
  console.log("  Teacher 1    : teacher1@presently.edu");
  console.log("  Teacher 2    : teacher2@presently.edu");
  console.log("  Students     : student1@presently.edu .. student6@presently.edu");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
