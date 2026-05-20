-- PROFILES
create table profiles (
  id uuid references auth.users primary key,
  full_name text,
  created_at timestamptz default now()
);
alter table profiles enable row level security;
create policy "own profile" on profiles for all using (auth.uid() = id);

create or replace function handle_new_user() returns trigger as $$
begin
  insert into public.profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end;
$$ language plpgsql security definer;
create trigger on_signup after insert on auth.users for each row execute procedure handle_new_user();

-- HEALTH LOGS (one table, type field distinguishes workout/sleep/meal/cardio/weight/water/mood)
create table health_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  type text check (type in ('workout','sleep','meal','cardio','weight','water','mood')) not null,
  value jsonb not null,
  notes text,
  logged_at timestamptz default now()
);
alter table health_logs enable row level security;
create policy "own health" on health_logs for all using (auth.uid() = user_id);
create index on health_logs(user_id, type, logged_at desc);

-- SKILL GOALS
create table skill_goals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  description text,
  category text default 'Other',
  color text default '#7F77DD',
  current_percent integer default 0 check (current_percent between 0 and 100),
  target_description text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table skill_goals enable row level security;
create policy "own skills" on skill_goals for all using (auth.uid() = user_id);

-- SKILL SESSIONS
create table skill_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  skill_id uuid references skill_goals not null,
  duration_minutes integer not null,
  new_percent integer,
  notes text,
  logged_at timestamptz default now()
);
alter table skill_sessions enable row level security;
create policy "own sessions" on skill_sessions for all using (auth.uid() = user_id);
create index on skill_sessions(user_id, skill_id, logged_at desc);

-- HABITS
create table habits (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  icon text default 'checkmark-circle',
  color text default '#1D9E75',
  frequency text check (frequency in ('daily','weekly')) default 'daily',
  is_active boolean default true,
  sort_order integer default 0,
  created_at timestamptz default now()
);
alter table habits enable row level security;
create policy "own habits" on habits for all using (auth.uid() = user_id);

-- HABIT LOGS
create table habit_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  habit_id uuid references habits not null,
  completed_date date not null default current_date,
  created_at timestamptz default now(),
  unique(habit_id, completed_date)
);
alter table habit_logs enable row level security;
create policy "own habit logs" on habit_logs for all using (auth.uid() = user_id);
create index on habit_logs(user_id, habit_id, completed_date desc);

-- TODOS
create table todos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text not null,
  tag text check (tag in ('health','skill','work','personal','other')) default 'personal',
  priority text check (priority in ('low','medium','high')) default 'medium',
  due_date date,
  completed boolean default false,
  completed_at timestamptz,
  created_at timestamptz default now()
);
alter table todos enable row level security;
create policy "own todos" on todos for all using (auth.uid() = user_id);

-- IDEAS
create table ideas (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  content text not null,
  tags text[] default '{}',
  pinned boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table ideas enable row level security;
create policy "own ideas" on ideas for all using (auth.uid() = user_id);

-- AI REPORTS (added in week 5, table can exist now)
create table ai_reports (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  report_text text not null,
  data_snapshot jsonb,
  weekly_score integer,
  created_at timestamptz default now()
);
alter table ai_reports enable row level security;
create policy "own reports" on ai_reports for all using (auth.uid() = user_id);

