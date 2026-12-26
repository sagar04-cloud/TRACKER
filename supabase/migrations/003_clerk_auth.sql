-- =============================================================================
-- Presently — College Attendance Tracker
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
