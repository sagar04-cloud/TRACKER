-- =============================================================================
-- Presently — College Attendance Tracker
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
