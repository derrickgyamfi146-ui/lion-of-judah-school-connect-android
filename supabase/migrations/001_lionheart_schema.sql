-- Lionheart: Lion of Judah International School (Ghana)
-- Complete PostgreSQL Schema, Relationships, Storage Buckets, and Row Level Security (RLS)
-- Apply this migration in Supabase SQL Editor on project: https://iofpbswuowyujmgwxvds.supabase.co

create extension if not exists "pgcrypto";

-- 1. Custom Enums
do $$ begin
  create type public.user_role as enum ('admin', 'teacher', 'parent', 'student');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attendance_status as enum ('present', 'absent', 'late', 'excused');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.fee_status as enum ('unpaid', 'partial', 'paid', 'waived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'verified', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.announcement_scope as enum ('school', 'class', 'staff', 'parents');
exception when duplicate_object then null; end $$;

-- 2. School Settings & Single-Use Bootstrap State
create table if not exists public.school_settings (
  id integer primary key default 1 check (id = 1),
  school_name text not null default 'Lion of Judah International School',
  motto text not null default 'Connecting our school, parents, teachers and students.',
  country text not null default 'Ghana',
  contact_email text,
  contact_phone text,
  address text,
  crest_url text,
  admin_bootstrapped boolean not null default false,
  bootstrap_consumed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.school_settings (id) values (1) on conflict (id) do nothing;

-- 3. User Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  role public.user_role not null,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'tw')),
  voice_enabled boolean not null default true,
  voice_rate numeric(3,2) not null default 0.95,
  notifications_enabled boolean not null default true,
  is_active boolean not null default true,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Academic Years
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  term text not null default 'Term 1',
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Classes
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level text not null,
  section text,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  class_teacher_id uuid references public.profiles(id) on delete set null,
  room text,
  capacity integer default 35,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  description text,
  created_at timestamptz not null default now()
);

-- 7. Teacher-Class-Subject Assignments
create table if not exists public.teacher_class_subjects (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (teacher_id, class_id, subject_id)
);

-- 8. Staff Records (Teachers & Non-Teaching Staff)
create table if not exists public.staff_records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  staff_code text not null unique,
  full_name text not null,
  email text,
  phone text,
  department text not null,
  job_title text not null,
  is_teacher boolean not null default false,
  qualification text,
  employment_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Students
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  admission_number text not null unique,
  first_name text not null,
  last_name text not null,
  other_names text,
  date_of_birth date,
  gender text check (gender in ('Male', 'Female')),
  class_id uuid references public.classes(id) on delete set null,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  guardian_name text,
  guardian_phone text,
  address text,
  medical_notes text,
  is_active boolean not null default true,
  enrolled_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 10. Parents & Parent-Student Links
create table if not exists public.parents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text not null,
  occupation text,
  address text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'tw')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.parent_students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.parents(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  relationship text not null default 'Parent',
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  unique (parent_id, student_id)
);

-- 11. Attendance
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  date date not null,
  status public.attendance_status not null,
  remarks text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, date)
);

-- 12. Examination Results & Continuous Assessment
create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  term text not null,
  ca_score numeric(5,2) not null default 0 check (ca_score >= 0 and ca_score <= 40),
  exam_score numeric(5,2) not null default 0 check (exam_score >= 0 and exam_score <= 60),
  total_score numeric(5,2) generated always as (ca_score + exam_score) stored,
  grade text not null,
  remarks text,
  published boolean not null default false,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, subject_id, academic_year_id, term)
);

-- 13. Homework / Assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  due_date date not null,
  max_score numeric(5,2) default 100,
  attachment_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. Learning Materials
create table if not exists public.learning_materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  material_type text not null default 'document',
  file_url text not null,
  file_name text,
  created_at timestamptz not null default now()
);

-- 15. School Fees
create table if not exists public.fees (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  term text not null,
  title text not null,
  amount_due numeric(12,2) not null check (amount_due >= 0),
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  currency text not null default 'GHS',
  due_date date not null,
  status public.fee_status not null default 'unpaid',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 16. Payments (Only marked verified upon explicit verification)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  fee_id uuid not null references public.fees(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'GHS',
  payment_method text not null,
  reference_number text not null,
  receipt_number text unique,
  payment_date date not null default current_date,
  status public.payment_status not null default 'pending',
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

-- 17. Announcements (English & Twi)
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  title_tw text,
  body text not null,
  body_tw text,
  scope public.announcement_scope not null default 'school',
  class_id uuid references public.classes(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  is_urgent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 18. Messages (Text & Voice Messages)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  subject text,
  body text,
  audio_url text,
  audio_duration_sec integer,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 19. In-App Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null default 'general',
  is_read boolean not null default false,
  link_tab text,
  created_at timestamptz not null default now()
);

-- 20. Timetables
create table if not exists public.timetables (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete set null,
  day_of_week text not null check (day_of_week in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')),
  start_time time not null,
  end_time time not null,
  room text,
  created_at timestamptz not null default now()
);

-- Helper Functions for Row Level Security
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active = true
  );
$$;

create or replace function public.teacher_has_class(target_class_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.classes
    where id = target_class_id and class_teacher_id = auth.uid()
  ) or exists (
    select 1 from public.teacher_class_subjects
    where class_id = target_class_id and teacher_id = auth.uid()
  );
$$;

create or replace function public.parent_has_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.parent_students ps
    join public.parents p on p.id = ps.parent_id
    where p.profile_id = auth.uid() and ps.student_id = target_student_id
  );
$$;

-- Enable Row Level Security on all tables
alter table public.school_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.academic_years enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.teacher_class_subjects enable row level security;
alter table public.staff_records enable row level security;
alter table public.students enable row level security;
alter table public.parents enable row level security;
alter table public.parent_students enable row level security;
alter table public.attendance enable row level security;
alter table public.exam_results enable row level security;
alter table public.assignments enable row level security;
alter table public.learning_materials enable row level security;
alter table public.fees enable row level security;
alter table public.payments enable row level security;
alter table public.announcements enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.timetables enable row level security;

-- RLS Policies
-- school_settings: everyone can read public branding, only admin updates
create policy "school_settings_read" on public.school_settings for select using (true);
create policy "school_settings_admin_write" on public.school_settings for all using (public.is_admin());

-- profiles: users read own profile, admin manages all
create policy "profiles_self_read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles_self_update" on public.profiles for update using (id = auth.uid());
create policy "profiles_admin_all" on public.profiles for all using (public.is_admin());

-- academic_years, classes, subjects: authenticated read, admin write
create policy "academic_years_read" on public.academic_years for select using (auth.uid() is not null);
create policy "academic_years_admin" on public.academic_years for all using (public.is_admin());

create policy "classes_read" on public.classes for select using (auth.uid() is not null);
create policy "classes_admin" on public.classes for all using (public.is_admin());

create policy "subjects_read" on public.subjects for select using (auth.uid() is not null);
create policy "subjects_admin" on public.subjects for all using (public.is_admin());

-- teacher_class_subjects & staff_records
create policy "tcs_read" on public.teacher_class_subjects for select using (public.is_admin() or teacher_id = auth.uid());
create policy "tcs_admin" on public.teacher_class_subjects for all using (public.is_admin());

create policy "staff_admin" on public.staff_records for all using (public.is_admin());
create policy "staff_self" on public.staff_records for select using (profile_id = auth.uid());

-- students: admin all, teacher assigned classes, parent own children, student self
create policy "students_access" on public.students for select using (
  public.is_admin()
  or profile_id = auth.uid()
  or public.parent_has_student(id)
  or (public.current_user_role() = 'teacher' and public.teacher_has_class(class_id))
);
create policy "students_admin_write" on public.students for all using (public.is_admin());

-- parents & parent_students
create policy "parents_access" on public.parents for select using (public.is_admin() or profile_id = auth.uid());
create policy "parents_admin_write" on public.parents for all using (public.is_admin());

create policy "parent_students_access" on public.parent_students for select using (
  public.is_admin()
  or exists (select 1 from public.parents p where p.id = parent_id and p.profile_id = auth.uid())
);
create policy "parent_students_admin" on public.parent_students for all using (public.is_admin());

-- attendance
create policy "attendance_read" on public.attendance for select using (
  public.is_admin()
  or public.teacher_has_class(class_id)
  or public.parent_has_student(student_id)
  or exists (select 1 from public.students s where s.id = student_id and s.profile_id = auth.uid())
);
create policy "attendance_write" on public.attendance for all using (
  public.is_admin() or (public.current_user_role() = 'teacher' and public.teacher_has_class(class_id))
);

-- exam_results
create policy "results_read" on public.exam_results for select using (
  public.is_admin()
  or (public.current_user_role() = 'teacher' and public.teacher_has_class(class_id))
  or (published = true and (public.parent_has_student(student_id) or exists (select 1 from public.students s where s.id = student_id and s.profile_id = auth.uid())))
);
create policy "results_write" on public.exam_results for all using (
  public.is_admin() or (public.current_user_role() = 'teacher' and public.teacher_has_class(class_id))
);

-- assignments & learning_materials
create policy "assignments_read" on public.assignments for select using (
  public.is_admin()
  or public.teacher_has_class(class_id)
  or exists (select 1 from public.students s where s.class_id = assignments.class_id and (s.profile_id = auth.uid() or public.parent_has_student(s.id)))
);
create policy "assignments_write" on public.assignments for all using (
  public.is_admin() or (public.current_user_role() = 'teacher' and public.teacher_has_class(class_id))
);

create policy "materials_read" on public.learning_materials for select using (
  public.is_admin()
  or public.teacher_has_class(class_id)
  or exists (select 1 from public.students s where s.class_id = learning_materials.class_id and (s.profile_id = auth.uid() or public.parent_has_student(s.id)))
);
create policy "materials_write" on public.learning_materials for all using (
  public.is_admin() or (public.current_user_role() = 'teacher' and public.teacher_has_class(class_id))
);

-- fees & payments (strictly admin + linked parents only; teachers/students restricted)
create policy "fees_read" on public.fees for select using (
  public.is_admin() or public.parent_has_student(student_id)
);
create policy "fees_admin" on public.fees for all using (public.is_admin());

create policy "payments_read" on public.payments for select using (
  public.is_admin() or public.parent_has_student(student_id)
);
create policy "payments_admin" on public.payments for all using (public.is_admin());

-- announcements
create policy "announcements_read" on public.announcements for select using (auth.uid() is not null);
create policy "announcements_write" on public.announcements for all using (
  public.is_admin() or (public.current_user_role() = 'teacher' and scope = 'class' and public.teacher_has_class(class_id))
);

-- messages
create policy "messages_participant" on public.messages for select using (
  sender_id = auth.uid() or recipient_id = auth.uid() or public.is_admin()
);
create policy "messages_insert" on public.messages for insert with check (sender_id = auth.uid());
create policy "messages_update_read" on public.messages for update using (recipient_id = auth.uid());

-- notifications
create policy "notifications_own" on public.notifications for select using (user_id = auth.uid() or public.is_admin());
create policy "notifications_update" on public.notifications for update using (user_id = auth.uid());
create policy "notifications_insert" on public.notifications for insert with check (public.is_admin() or public.current_user_role() = 'teacher');

-- timetables
create policy "timetables_read" on public.timetables for select using (auth.uid() is not null);
create policy "timetables_admin" on public.timetables for all using (public.is_admin());

-- Storage Buckets for school crest, learning materials, and parent/teacher voice notes
insert into storage.buckets (id, name, public) values ('school-assets', 'school-assets', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('learning-materials', 'learning-materials', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('voice-messages', 'voice-messages', false) on conflict (id) do nothing;

-- Useful Indexes
create index if not exists idx_students_class on public.students(class_id);
create index if not exists idx_attendance_class_date on public.attendance(class_id, date);
create index if not exists idx_exam_results_student on public.exam_results(student_id, term);
create index if not exists idx_fees_student on public.fees(student_id, status);
create index if not exists idx_messages_recipient on public.messages(recipient_id, created_at desc);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read);
