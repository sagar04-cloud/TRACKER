-- =============================================================================
-- Presently â€” College Attendance Tracker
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
-- =============================================================================
-- Presently â€” College Attendance Tracker
-- 002_rls.sql: Row Level Security Helper Functions and Policies
-- =============================================================================

-- Enable RLS on all application tables
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.classes enable row level security;
alter table public.class_teachers enable row level security;
alter table public.class_students enable row level security;
alter table public.class_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.audit_logs enable row level security;

-- Helper functions (SECURITY DEFINER avoids infinite recursion in RLS policies)
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_master_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'master_admin' and is_active = true
  );
$$;

create or replace function public.is_teacher_of_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_teachers ct
    join public.profiles p on p.id = ct.teacher_id
    where ct.class_id = p_class_id
      and ct.teacher_id = auth.uid()
      and p.role = 'teacher'
      and p.is_active = true
  );
$$;

create or replace function public.is_student_in_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_students cs
    join public.profiles p on p.id = cs.student_id
    where cs.class_id = p_class_id
      and cs.student_id = auth.uid()
      and p.role = 'student'
      and p.is_active = true
  );
$$;

create or replace function public.is_teacher_of_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_sessions cs
    where cs.id = p_session_id
      and public.is_teacher_of_class(cs.class_id)
  );
$$;

-- =============================================================================
-- 1. profiles policies
-- =============================================================================
drop policy if exists "profiles_select_own_or_admin_or_assigned_teacher" on public.profiles;
create policy "profiles_select_own_or_admin_or_assigned_teacher"
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or public.is_master_admin()
    or (
      public.get_my_role() = 'teacher'
      and role = 'student'
      and exists (
        select 1
        from public.class_students cs
        join public.class_teachers ct on ct.class_id = cs.class_id
        where cs.student_id = profiles.id
          and ct.teacher_id = auth.uid()
      )
    )
  );

drop policy if exists "profiles_insert_master_admin" on public.profiles;
create policy "profiles_insert_master_admin"
  on public.profiles
  for insert
  to authenticated
  with check (public.is_master_admin());

drop policy if exists "profiles_update_master_admin" on public.profiles;
create policy "profiles_update_master_admin"
  on public.profiles
  for update
  to authenticated
  using (public.is_master_admin())
  with check (public.is_master_admin());

drop policy if exists "profiles_delete_master_admin" on public.profiles;
create policy "profiles_delete_master_admin"
  on public.profiles
  for delete
  to authenticated
  using (public.is_master_admin());

-- =============================================================================
-- 2. subjects policies
-- =============================================================================
drop policy if exists "subjects_select_relevant" on public.subjects;
create policy "subjects_select_relevant"
  on public.subjects
  for select
  to authenticated
  using (
    public.is_master_admin()
    or exists (
      select 1 from public.classes c
      where c.subject_id = subjects.id
        and (public.is_teacher_of_class(c.id) or public.is_student_in_class(c.id))
    )
  );

drop policy if exists "subjects_modify_master_admin" on public.subjects;
create policy "subjects_modify_master_admin"
  on public.subjects
  for all
  to authenticated
  using (public.is_master_admin())
  with check (public.is_master_admin());

-- =============================================================================
-- 3. classes policies
-- =============================================================================
drop policy if exists "classes_select_relevant" on public.classes;
create policy "classes_select_relevant"
  on public.classes
  for select
  to authenticated
  using (
    public.is_master_admin()
    or public.is_teacher_of_class(id)
    or public.is_student_in_class(id)
  );

drop policy if exists "classes_modify_master_admin" on public.classes;
create policy "classes_modify_master_admin"
  on public.classes
  for all
  to authenticated
  using (public.is_master_admin())
  with check (public.is_master_admin());

-- =============================================================================
-- 4. class_teachers policies
-- =============================================================================
drop policy if exists "class_teachers_select_own_or_admin" on public.class_teachers;
create policy "class_teachers_select_own_or_admin"
  on public.class_teachers
  for select
  to authenticated
  using (
    public.is_master_admin()
    or teacher_id = auth.uid()
  );

drop policy if exists "class_teachers_modify_master_admin" on public.class_teachers;
create policy "class_teachers_modify_master_admin"
  on public.class_teachers
  for all
  to authenticated
  using (public.is_master_admin())
  with check (public.is_master_admin());

-- =============================================================================
-- 5. class_students policies
-- =============================================================================
drop policy if exists "class_students_select_relevant" on public.class_students;
create policy "class_students_select_relevant"
  on public.class_students
  for select
  to authenticated
  using (
    public.is_master_admin()
    or student_id = auth.uid()
    or public.is_teacher_of_class(class_id)
  );

drop policy if exists "class_students_modify_master_admin" on public.class_students;
create policy "class_students_modify_master_admin"
  on public.class_students
  for all
  to authenticated
  using (public.is_master_admin())
  with check (public.is_master_admin());

-- =============================================================================
-- 6. class_sessions policies
-- =============================================================================
drop policy if exists "class_sessions_select_relevant" on public.class_sessions;
create policy "class_sessions_select_relevant"
  on public.class_sessions
  for select
  to authenticated
  using (
    public.is_master_admin()
    or public.is_teacher_of_class(class_id)
    or public.is_student_in_class(class_id)
  );

drop policy if exists "class_sessions_insert_teacher_or_admin" on public.class_sessions;
create policy "class_sessions_insert_teacher_or_admin"
  on public.class_sessions
  for insert
  to authenticated
  with check (
    public.is_master_admin()
    or public.is_teacher_of_class(class_id)
  );

drop policy if exists "class_sessions_update_teacher_or_admin" on public.class_sessions;
create policy "class_sessions_update_teacher_or_admin"
  on public.class_sessions
  for update
  to authenticated
  using (
    public.is_master_admin()
    or public.is_teacher_of_class(class_id)
  )
  with check (
    public.is_master_admin()
    or public.is_teacher_of_class(class_id)
  );

drop policy if exists "class_sessions_delete_teacher_or_admin" on public.class_sessions;
create policy "class_sessions_delete_teacher_or_admin"
  on public.class_sessions
  for delete
  to authenticated
  using (
    public.is_master_admin()
    or public.is_teacher_of_class(class_id)
  );

-- =============================================================================
-- 7. attendance_records policies
--    Students: SELECT own records ONLY. Zero write access.
--    Teachers: SELECT/INSERT/UPDATE/DELETE only for enrolled students in assigned classes.
--    Master Admin: full access.
-- =============================================================================
drop policy if exists "attendance_records_select_relevant" on public.attendance_records;
create policy "attendance_records_select_relevant"
  on public.attendance_records
  for select
  to authenticated
  using (
    public.is_master_admin()
    or student_id = auth.uid()
    or public.is_teacher_of_session(session_id)
  );

drop policy if exists "attendance_records_insert_teacher_or_admin" on public.attendance_records;
create policy "attendance_records_insert_teacher_or_admin"
  on public.attendance_records
  for insert
  to authenticated
  with check (
    (public.is_master_admin() or public.is_teacher_of_session(session_id))
    and exists (
      select 1
      from public.class_sessions cs
      join public.class_students st on st.class_id = cs.class_id
      where cs.id = attendance_records.session_id
        and st.student_id = attendance_records.student_id
    )
  );

drop policy if exists "attendance_records_update_teacher_or_admin" on public.attendance_records;
create policy "attendance_records_update_teacher_or_admin"
  on public.attendance_records
  for update
  to authenticated
  using (
    public.is_master_admin()
    or public.is_teacher_of_session(session_id)
  )
  with check (
    (public.is_master_admin() or public.is_teacher_of_session(session_id))
    and exists (
      select 1
      from public.class_sessions cs
      join public.class_students st on st.class_id = cs.class_id
      where cs.id = attendance_records.session_id
        and st.student_id = attendance_records.student_id
    )
  );

drop policy if exists "attendance_records_delete_teacher_or_admin" on public.attendance_records;
create policy "attendance_records_delete_teacher_or_admin"
  on public.attendance_records
  for delete
  to authenticated
  using (
    public.is_master_admin()
    or public.is_teacher_of_session(session_id)
  );

-- =============================================================================
-- 8. audit_logs policies
--    Only Master Admin can read audit logs; only triggers write them.
-- =============================================================================
drop policy if exists "audit_logs_select_master_admin" on public.audit_logs;
create policy "audit_logs_select_master_admin"
  on public.audit_logs
  for select
  to authenticated
  using (public.is_master_admin());
-- =============================================================================
-- Presently â€” College Attendance Tracker
-- 003_clerk_auth.sql: Clerk Third-Party Auth + RLS + Human-Readable Audit + RPCs
-- =============================================================================

-- 1. Decouple profiles.id from auth.users so Clerk users can be stored in profiles
--    while keeping all existing UUID foreign keys intact!
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles add column if not exists clerk_user_id text unique;

create index if not exists idx_profiles_clerk_user_id on public.profiles(clerk_user_id);

-- 2. Resolve the active profile UUID from Clerk Third-Party Auth JWT (`sub` = "user_...")
--    with fallback to UUID sub if present.
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select id
      from public.profiles
      where clerk_user_id = (auth.jwt() ->> 'sub')
      limit 1
    ),
    case
      when (auth.jwt() ->> 'sub') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then (auth.jwt() ->> 'sub')::uuid
      else null
    end
  );
$$;

-- 3. Update RLS helper functions to use current_profile_id()
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = public.current_profile_id();
$$;

create or replace function public.is_master_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = public.current_profile_id()
      and role = 'master_admin'
      and is_active = true
  );
$$;

create or replace function public.is_teacher_of_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_teachers ct
    join public.profiles p on p.id = ct.teacher_id
    where ct.class_id = p_class_id
      and ct.teacher_id = public.current_profile_id()
      and p.role = 'teacher'
      and p.is_active = true
  );
$$;

create or replace function public.is_student_in_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.class_students cs
    join public.profiles p on p.id = cs.student_id
    where cs.class_id = p_class_id
      and cs.student_id = public.current_profile_id()
      and p.role = 'student'
      and p.is_active = true
  );
$$;

-- 4. Update policies that referenced auth.uid() directly
drop policy if exists "profiles_select_own_or_admin_or_assigned_teacher" on public.profiles;
create policy "profiles_select_own_or_admin_or_assigned_teacher"
  on public.profiles
  for select
  to authenticated
  using (
    id = public.current_profile_id()
    or public.is_master_admin()
    or (
      public.get_my_role() = 'teacher'
      and role = 'student'
      and exists (
        select 1
        from public.class_students cs
        join public.class_teachers ct on ct.class_id = cs.class_id
        where cs.student_id = profiles.id
          and ct.teacher_id = public.current_profile_id()
      )
    )
  );

drop policy if exists "class_teachers_select_own_or_admin" on public.class_teachers;
create policy "class_teachers_select_own_or_admin"
  on public.class_teachers
  for select
  to authenticated
  using (
    public.is_master_admin()
    or teacher_id = public.current_profile_id()
  );

drop policy if exists "class_students_select_relevant" on public.class_students;
create policy "class_students_select_relevant"
  on public.class_students
  for select
  to authenticated
  using (
    public.is_master_admin()
    or student_id = public.current_profile_id()
    or public.is_teacher_of_class(class_id)
  );

drop policy if exists "attendance_records_select_relevant" on public.attendance_records;
create policy "attendance_records_select_relevant"
  on public.attendance_records
  for select
  to authenticated
  using (
    public.is_master_admin()
    or student_id = public.current_profile_id()
    or public.is_teacher_of_session(session_id)
  );

-- 5. Update audit log trigger to use current_profile_id() & resolve teacher/student/class names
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
  v_teacher_name text;
  v_class_name text;
  v_session_date date;
begin
  v_actor_id := public.current_profile_id();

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
          return new;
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
      select p.full_name, c.name into v_teacher_name, v_class_name
      from public.profiles p, public.classes c
      where p.id = new.teacher_id and c.id = new.class_id;
      v_summary := format('Assigned %s to class %s',
        coalesce(v_teacher_name, new.teacher_id::text), coalesce(v_class_name, new.class_id::text));
    else
      select p.full_name, c.name into v_teacher_name, v_class_name
      from public.profiles p, public.classes c
      where p.id = old.teacher_id and c.id = old.class_id;
      v_summary := format('Removed %s from class %s',
        coalesce(v_teacher_name, old.teacher_id::text), coalesce(v_class_name, old.class_id::text));
    end if;
  elsif tg_table_name = 'class_students' then
    if tg_op = 'INSERT' then
      select p.full_name, c.name into v_student_name, v_class_name
      from public.profiles p, public.classes c
      where p.id = new.student_id and c.id = new.class_id;
      v_summary := format('Enrolled %s in class %s',
        coalesce(v_student_name, new.student_id::text), coalesce(v_class_name, new.class_id::text));
    else
      select p.full_name, c.name into v_student_name, v_class_name
      from public.profiles p, public.classes c
      where p.id = old.student_id and c.id = old.class_id;
      v_summary := format('Unenrolled %s from class %s',
        coalesce(v_student_name, old.student_id::text), coalesce(v_class_name, old.class_id::text));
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

-- 6. Fast server-side aggregation RPC for Master Overview (eliminates full attendance_records scan)
create or replace function public.get_master_overview_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_teachers bigint;
  v_students bigint;
  v_subjects bigint;
  v_classes bigint;
  v_sessions bigint;
  v_total_records bigint;
  v_present_records bigint;
  v_overall_pct int;
begin
  if not public.is_master_admin() then
    raise exception 'Forbidden';
  end if;

  select count(*) filter (where role = 'teacher'),
         count(*) filter (where role = 'student')
  into v_teachers, v_students
  from public.profiles;

  select count(*) into v_subjects from public.subjects;
  select count(*) into v_classes from public.classes;
  select count(*) into v_sessions from public.class_sessions;
  select count(*), count(*) filter (where status = 'present')
  into v_total_records, v_present_records
  from public.attendance_records;

  v_overall_pct := case
    when v_total_records > 0 then round((v_present_records::numeric / v_total_records) * 100)::int
    else 0
  end;

  return jsonb_build_object(
    'teachers', v_teachers,
    'students', v_students,
    'subjects', v_subjects,
    'classes', v_classes,
    'sessions', v_sessions,
    'overall_pct', v_overall_pct
  );
end;
$$;
