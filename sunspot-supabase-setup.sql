-- ============================================================
-- SUNSPOT — Supabase Database Setup
-- Run this in your Supabase SQL Editor (project > SQL Editor)
-- ============================================================

-- 1. HOTELS table
create table if not exists hotels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,         -- used in QR URLs e.g. grand-azul
  brand_color text default '#1A4A6B',
  logo_url text,
  max_away_minutes int default 45,   -- nudge after this many minutes away
  grace_minutes int default 10,      -- auto-release after nudge if no response
  lunch_minutes int default 90,      -- max away-mode duration
  max_per_room int default 2,        -- max loungers per room number
  earliest_claim_time text default '07:30',
  created_at timestamptz default now()
);

-- 2. LOUNGERS table
create table if not exists loungers (
  id serial primary key,
  hotel_id uuid references hotels(id) on delete cascade,
  number int not null,               -- the visible lounger number (1, 2, 3…)
  area text not null default 'Pool', -- 'Pool' | 'Beach' | etc.
  row_pos int default 0,             -- visual grid row
  col_pos int default 0,             -- visual grid column
  status text not null default 'free' check (status in ('free','occupied','away','nudged')),
  guest_room text,                   -- room number of claiming guest
  guest_name text,                   -- optional guest name
  claimed_at timestamptz,
  away_since timestamptz,
  nudge_sent_at timestamptz,
  updated_at timestamptz default now(),
  unique(hotel_id, number)
);

-- 3. EVENTS log (for dashboard activity feed & analytics)
create table if not exists lounger_events (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid references hotels(id) on delete cascade,
  lounger_id int references loungers(id) on delete cascade,
  lounger_number int,
  event_type text not null,          -- 'claimed' | 'released' | 'away' | 'nudged' | 'auto_released' | 'confirmed'
  guest_room text,
  area text,
  created_at timestamptz default now()
);

-- 4. Enable Row Level Security (basic — tighten for production)
alter table hotels enable row level security;
alter table loungers enable row level security;
alter table lounger_events enable row level security;

-- Allow all reads (guests need to see lounger status)
create policy "Public read loungers" on loungers for select using (true);
create policy "Public read hotels" on hotels for select using (true);
create policy "Public read events" on lounger_events for select using (true);

-- Allow all writes for prototype (lock down per-hotel auth in production)
create policy "Public write loungers" on loungers for all using (true) with check (true);
create policy "Public write events" on lounger_events for all using (true) with check (true);

-- 5. Real-time: enable for loungers table
-- (In Supabase dashboard: Database > Replication > enable loungers table)

-- 6. Trigger: auto-update updated_at
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger loungers_updated_at
  before update on loungers
  for each row execute function update_updated_at();

-- ============================================================
-- SEED DATA — Demo hotel + 20 loungers
-- ============================================================

insert into hotels (name, slug, brand_color, max_away_minutes, grace_minutes, lunch_minutes, max_per_room, earliest_claim_time)
values ('Grand Azul Resort', 'grand-azul', '#1A4A6B', 45, 10, 90, 2, '07:30')
on conflict (slug) do nothing;

-- Insert 10 Pool loungers (rows 0-1, cols 0-4)
do $$
declare
  hotel uuid;
  i int;
begin
  select id into hotel from hotels where slug = 'grand-azul';
  for i in 1..10 loop
    insert into loungers (hotel_id, number, area, row_pos, col_pos)
    values (
      hotel,
      i,
      'Pool',
      (i - 1) / 5,
      (i - 1) % 5
    )
    on conflict (hotel_id, number) do nothing;
  end loop;

  -- Insert 10 Beach loungers (numbers 11-20)
  for i in 11..20 loop
    insert into loungers (hotel_id, number, area, row_pos, col_pos)
    values (
      hotel,
      i,
      'Beach',
      (i - 11) / 5,
      (i - 11) % 5
    )
    on conflict (hotel_id, number) do nothing;
  end loop;
end $$;

-- ============================================================
-- USEFUL QUERIES for testing
-- ============================================================

-- See all loungers:
-- select * from loungers order by number;

-- Claim a lounger manually:
-- update loungers set status='occupied', guest_room='101', claimed_at=now() where number=5;

-- Release a lounger:
-- update loungers set status='free', guest_room=null, claimed_at=null, away_since=null where number=5;

-- See event log:
-- select * from lounger_events order by created_at desc limit 20;
