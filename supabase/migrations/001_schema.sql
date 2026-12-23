-- =============================================================================
-- Presently — College Attendance Tracker
-- 001_schema.sql: Tables, Constraints, Indexes, and Audit Triggers
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Profiles (extends auth.users; 1:1 with Supabase Auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('master_admin', 'teacher', 'student')),
  roll_number text unique,
  department text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  department text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Classes (a cohort/section taking a subject, e.g., CS-4A for CS301)
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  section text,
  semester text,
  academic_year text default '2026-27',
  subject_id uuid not null references public.subjects(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, subject_id)
);

-- 4. Teacher <-> Class Assignments
create table if not exists public.class_teachers (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (class_id, teacher_id)
);

-- 5. Student <-> Class Enrollments
create table if not exists public.class_students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (class_id, student_id)
);

-- 6. Class Sessions (one session per class per date)
create table if not exists public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  session_date date not null,
  marked_by uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, session_date)
);

-- 7. Attendance Records (strictly one record per student per class session)
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.class_sessions(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('present', 'absent')),
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);

-- 8. Audit Logs (tamper-proof edit history)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  actor_role text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

-- Indexes for fast queries
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_classes_subject_id on public.classes(subject_id);
create index if not exists idx_class_teachers_teacher on public.class_teachers(teacher_id);
create index if not exists idx_class_teachers_class on public.class_teachers(class_id);
create index if not exists idx_class_students_student on public.class_students(student_id);
create index if not exists idx_class_students_class on public.class_students(class_id);
create index if not exists idx_class_sessions_class_date on public.class_sessions(class_id, session_date desc);
create index if not exists idx_attendance_session on public.attendance_records(session_id);
create index if not exists idx_attendance_student on public.attendance_records(student_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);

-- =============================================================================
-- Triggers: updated_at, Role Enforcement, and Audit Logging
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_subjects_updated_at on public.subjects;
create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_classes_updated_at on public.classes;
create trigger trg_classes_updated_at
  before update on public.classes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_class_sessions_updated_at on public.class_sessions;
create trigger trg_class_sessions_updated_at
  before update on public.class_sessions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_attendance_records_updated_at on public.attendance_records;
create trigger trg_attendance_records_updated_at
  before update on public.attendance_records
  for each row execute function public.set_updated_at();

-- Ensure only teachers can be assigned to class_teachers
create or replace function public.validate_teacher_assignment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role into v_role from public.profiles where id = new.teacher_id;
  if v_role is distinct from 'teacher' then
    raise exception 'Assigned user must have role teacher';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_teacher_assignment on public.class_teachers;
create trigger trg_validate_teacher_assignment
  before insert or update on public.class_teachers
  for each row execute function public.validate_teacher_assignment();

-- Ensure only students can be enrolled in class_students
create or replace function public.validate_student_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role into v_role from public.profiles where id = new.student_id;
  if v_role is distinct from 'student' then
    raise exception 'Enrolled user must have role student';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_student_enrollment on public.class_students;
create trigger trg_validate_student_enrollment
  before insert or update on public.class_students
  for each row execute function public.validate_student_enrollment();

-- Audit logging trigger function
create or replace function public.record_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid;
  v_actor_name text;
  v_actor_role text;
  v_entity_id uuid;
  v_summary text;
  v_old jsonb;
  v_new jsonb;
  v_student_name text;
  v_class_name text;
  v_session_date date;
begin
  v_actor_id := auth.uid();

  if v_actor_id is not null then
    select full_name, role into v_actor_name, v_actor_role
    from public.profiles
    where id = v_actor_id;
  end if;

  if tg_op = 'INSERT' then
    v_old := null;
    v_new := to_jsonb(new);
    v_entity_id := new.id;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_entity_id := new.id;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_new := null;
    v_entity_id := old.id;
  end if;

  -- Fallback actor for attendance_records / class_sessions when executed via service role
  if v_actor_id is null and tg_table_name in ('attendance_records', 'class_sessions') then
    if tg_op in ('INSERT', 'UPDATE') and (v_new->>'marked_by') is not null then
      v_actor_id := (v_new->>'marked_by')::uuid;
      select full_name, role into v_actor_name, v_actor_role
      from public.profiles
      where id = v_actor_id;
    end if;
  end if;

  v_actor_name := coalesce(v_actor_name, 'System');
  v_actor_role := coalesce(v_actor_role, 'system');

  -- Build clear human-readable summary
  if tg_table_name = 'attendance_records' then
    if tg_op = 'DELETE' then
      select p.full_name, c.name, cs.session_date
      into v_student_name, v_class_name, v_session_date
      from public.profiles p
      join public.class_sessions cs on cs.id = old.session_id
      join public.classes c on c.id = cs.class_id
      where p.id = old.student_id;

      v_summary := format('Deleted attendance (%s) for %s in %s on %s',
        old.status, coalesce(v_student_name, 'Student'), coalesce(v_class_name, 'Class'), coalesce(v_session_date::text, 'N/A'));
    else
      select p.full_name, c.name, cs.session_date
      into v_student_name, v_class_name, v_session_date
      from public.profiles p
      join public.class_sessions cs on cs.id = new.session_id
      join public.classes c on c.id = cs.class_id
      where p.id = new.student_id;

      if tg_op = 'INSERT' then
        v_summary := format('Marked %s as %s in %s (%s)',
          coalesce(v_student_name, 'Student'), new.status, coalesce(v_class_name, 'Class'), coalesce(v_session_date::text, 'N/A'));
      else
        if old.status is not distinct from new.status then
          return new; -- skip noisy no-op updates
        end if;
        v_summary := format('Changed %s in %s (%s) from %s to %s',
          coalesce(v_student_name, 'Student'), coalesce(v_class_name, 'Class'), coalesce(v_session_date::text, 'N/A'), old.status, new.status);
      end if;
    end if;
  elsif tg_table_name = 'profiles' then
    if tg_op = 'INSERT' then
      v_summary := format('Created %s account: %s (%s)', new.role, new.full_name, new.email);
    elsif tg_op = 'UPDATE' then
      v_summary := format('Updated %s account: %s', new.role, new.full_name);
    else
      v_summary := format('Deleted %s account: %s (%s)', old.role, old.full_name, old.email);
    end if;
  elsif tg_table_name = 'subjects' then
    if tg_op = 'INSERT' then
      v_summary := format('Created subject %s (%s)', new.name, new.code);
    elsif tg_op = 'UPDATE' then
      v_summary := format('Updated subject %s (%s)', new.name, new.code);
    else
      v_summary := format('Deleted subject %s (%s)', old.name, old.code);
    end if;
  elsif tg_table_name = 'classes' then
    if tg_op = 'INSERT' then
      v_summary := format('Created class %s', new.name);
    elsif tg_op = 'UPDATE' then
      v_summary := format('Updated class %s', new.name);
    else
      v_summary := format('Deleted class %s', old.name);
    end if;
  elsif tg_table_name = 'class_teachers' then
    if tg_op = 'INSERT' then
      v_summary := format('Assigned teacher %s to class %s', new.teacher_id, new.class_id);
    else
      v_summary := format('Removed teacher %s from class %s', old.teacher_id, old.class_id);
    end if;
  elsif tg_table_name = 'class_students' then
    if tg_op = 'INSERT' then
      v_summary := format('Enrolled student %s in class %s', new.student_id, new.class_id);
    else
      v_summary := format('Unenrolled student %s from class %s', old.student_id, old.class_id);
    end if;
  else
    v_summary := format('%s on %s', tg_op, tg_table_name);
  end if;

  insert into public.audit_logs (
    actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, old_data, new_data
  ) values (
    v_actor_id, v_actor_name, v_actor_role, tg_op, tg_table_name, v_entity_id, v_summary, v_old, v_new
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_attendance_records on public.attendance_records;
create trigger trg_audit_attendance_records
  after insert or update or delete on public.attendance_records
  for each row execute function public.record_audit_log();

drop trigger if exists trg_audit_profiles on public.profiles;
create trigger trg_audit_profiles
  after insert or update or delete on public.profiles
  for each row execute function public.record_audit_log();

drop trigger if exists trg_audit_subjects on public.subjects;
create trigger trg_audit_subjects
  after insert or update or delete on public.subjects
  for each row execute function public.record_audit_log();

drop trigger if exists trg_audit_classes on public.classes;
create trigger trg_audit_classes
  after insert or update or delete on public.classes
  for each row execute function public.record_audit_log();

drop trigger if exists trg_audit_class_teachers on public.class_teachers;
create trigger trg_audit_class_teachers
  after insert or delete on public.class_teachers
  for each row execute function public.record_audit_log();

drop trigger if exists trg_audit_class_students on public.class_students;
create trigger trg_audit_class_students
  after insert or delete on public.class_students
  for each row execute function public.record_audit_log();
