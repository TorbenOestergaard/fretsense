-- Fretsense visit counter for the Nhost project. Optional: without it the app works the same.
-- Run once in the Nhost dashboard: Database -> SQL Editor, with "Track this" switched ON.
-- Then give the role "public" permission to insert (see README, "Counting visits").

-- The result: one number per day (UTC). Nothing about who visited is stored.
create table public.fretsense_visits_daily (
  day date primary key,
  visits integer not null
);

-- What the app inserts into. The trigger adds the visit to the day's number and throws the
-- row away, so this table is always empty, and visitors never get access to the numbers.
create table public.fretsense_visit (
  n integer primary key default 1 check (n = 1)
);

create function public.fretsense_count_visit() returns trigger
language plpgsql as $$
begin
  insert into public.fretsense_visits_daily as d (day, visits)
  values ((now() at time zone 'utc')::date, 1)
  on conflict (day) do update set visits = d.visits + 1;
  return null;
end $$;

create trigger fretsense_visit_count
  before insert on public.fretsense_visit
  for each row execute function public.fretsense_count_visit();
