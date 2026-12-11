create table if not exists public.site_updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now()
);

alter table public.site_updates enable row level security;

grant select on public.site_updates to anon, authenticated;
grant insert, update, delete on public.site_updates to authenticated;

drop policy if exists "Anyone can read site updates" on public.site_updates;
create policy "Anyone can read site updates"
  on public.site_updates for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can publish site updates" on public.site_updates;
create policy "Owner can publish site updates"
  on public.site_updates for insert
  to authenticated
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com');

drop policy if exists "Owner can edit site updates" on public.site_updates;
create policy "Owner can edit site updates"
  on public.site_updates for update
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com');

drop policy if exists "Owner can delete site updates" on public.site_updates;
create policy "Owner can delete site updates"
  on public.site_updates for delete
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com');

create table if not exists public.new_year_update_progress (
  id smallint primary key default 1 check (id = 1),
  percent smallint not null default 0 check (percent between 0 and 100),
  updated_at timestamptz not null default now()
);

insert into public.new_year_update_progress (id, percent)
select 1, least(count(*) * 10, 100)::smallint
from public.site_updates
where created_at >= '2026-12-10T23:38:10.000Z'::timestamptz
on conflict (id) do nothing;

alter table public.new_year_update_progress enable row level security;
revoke all on table public.new_year_update_progress from public, anon, authenticated;
grant select on public.new_year_update_progress to anon, authenticated;
grant insert, update on public.new_year_update_progress to authenticated;

drop policy if exists "Anyone can read 2027 update progress" on public.new_year_update_progress;
create policy "Anyone can read 2027 update progress"
  on public.new_year_update_progress for select
  to anon, authenticated
  using (true);

drop policy if exists "Owner can create 2027 update progress" on public.new_year_update_progress;
create policy "Owner can create 2027 update progress"
  on public.new_year_update_progress for insert
  to authenticated
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com');

drop policy if exists "Owner can update 2027 update progress" on public.new_year_update_progress;
create policy "Owner can update 2027 update progress"
  on public.new_year_update_progress for update
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com');

create or replace function public.increment_2027_update_progress()
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_percent smallint;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'v949265289@gmail.com' then
    raise exception 'Only the owner can increment 2027 update progress';
  end if;

  update public.new_year_update_progress
  set percent = least(percent + 10, 100)::smallint,
      updated_at = now()
  where id = 1
  returning percent into updated_percent;

  if not found then
    raise exception '2027 update progress has not been initialized';
  end if;

  return updated_percent;
end;
$$;

revoke all on function public.increment_2027_update_progress() from public, anon, authenticated;
grant execute on function public.increment_2027_update_progress() to authenticated;

create table if not exists public.reading_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  reminder_time text not null check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  timezone text not null check (length(btrim(timezone)) between 1 and 64),
  subscription jsonb not null check (
    jsonb_typeof(subscription) = 'object'
    and jsonb_typeof(subscription -> 'keys') = 'object'
    and nullif(subscription ->> 'endpoint', '') is not null
    and nullif(subscription -> 'keys' ->> 'p256dh', '') is not null
    and nullif(subscription -> 'keys' ->> 'auth', '') is not null
  )
);

alter table public.reading_reminders enable row level security;
grant select, insert, update, delete on public.reading_reminders to authenticated;

drop policy if exists "Users can read their own reading reminder" on public.reading_reminders;
create policy "Users can read their own reading reminder"
  on public.reading_reminders for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own reading reminder" on public.reading_reminders;
create policy "Users can create their own reading reminder"
  on public.reading_reminders for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own reading reminder" on public.reading_reminders;
create policy "Users can update their own reading reminder"
  on public.reading_reminders for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own reading reminder" on public.reading_reminders;
create policy "Users can delete their own reading reminder"
  on public.reading_reminders for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.announcement_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  click_token uuid not null unique default gen_random_uuid(),
  subscription jsonb not null check (
    jsonb_typeof(subscription) = 'object'
    and jsonb_typeof(subscription -> 'keys') = 'object'
    and nullif(subscription ->> 'endpoint', '') is not null
    and nullif(subscription -> 'keys' ->> 'p256dh', '') is not null
    and nullif(subscription -> 'keys' ->> 'auth', '') is not null
  ),
  created_at timestamptz not null default now()
);

alter table public.announcement_subscriptions
  add column if not exists click_token uuid not null default gen_random_uuid();
create unique index if not exists announcement_subscriptions_click_token_idx
  on public.announcement_subscriptions (click_token);

alter table public.announcement_subscriptions enable row level security;
grant insert, update, delete on public.announcement_subscriptions to authenticated;
revoke select on public.announcement_subscriptions from authenticated;
grant select (user_id, subscription, created_at) on public.announcement_subscriptions to authenticated;

drop policy if exists "Users can read their own announcement subscription" on public.announcement_subscriptions;
create policy "Users can read their own announcement subscription"
  on public.announcement_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own announcement subscription" on public.announcement_subscriptions;
create policy "Users can create their own announcement subscription"
  on public.announcement_subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own announcement subscription" on public.announcement_subscriptions;
create policy "Users can update their own announcement subscription"
  on public.announcement_subscriptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own announcement subscription" on public.announcement_subscriptions;
create policy "Users can delete their own announcement subscription"
  on public.announcement_subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.announcement_notification_receipts (
  announcement_id uuid not null references public.site_updates(id) on delete cascade,
  click_token uuid not null,
  delivered_at timestamptz not null default now(),
  clicked_at timestamptz,
  primary key (announcement_id, click_token)
);

alter table public.announcement_notification_receipts enable row level security;
revoke all on public.announcement_notification_receipts from public, anon, authenticated;
grant all on public.announcement_notification_receipts to service_role;

create or replace function public.owner_announcement_click_counts()
returns table (announcement_id uuid, click_count bigint)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'v949265289@gmail.com' then
    raise exception 'Only the owner can view announcement click counts' using errcode = '42501';
  end if;

  return query
    select receipt.announcement_id, count(*)::bigint
    from public.announcement_notification_receipts as receipt
    where receipt.clicked_at is not null
    group by receipt.announcement_id;
end;
$$;

revoke all on function public.owner_announcement_click_counts() from public, anon, authenticated;
grant execute on function public.owner_announcement_click_counts() to authenticated;

create table if not exists public.owner_event_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  details text not null default '' check (length(details) <= 1000),
  event_at timestamptz not null,
  notify_at timestamptz not null,
  lead_minutes integer not null check (lead_minutes between 0 and 10080),
  subscription jsonb not null check (
    jsonb_typeof(subscription) = 'object'
    and jsonb_typeof(subscription -> 'keys') = 'object'
    and nullif(subscription ->> 'endpoint', '') is not null
    and nullif(subscription -> 'keys' ->> 'p256dh', '') is not null
    and nullif(subscription -> 'keys' ->> 'auth', '') is not null
  ),
  sent_at timestamptz,
  claim_expires_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.owner_event_reminders enable row level security;
grant select, insert, update, delete on public.owner_event_reminders to authenticated;

drop policy if exists "Owner can read private event reminder" on public.owner_event_reminders;
create policy "Owner can read private event reminder"
  on public.owner_event_reminders for select
  to authenticated
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com');

drop policy if exists "Owner can create private event reminder" on public.owner_event_reminders;
create policy "Owner can create private event reminder"
  on public.owner_event_reminders for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com'
  );

drop policy if exists "Owner can update private event reminder" on public.owner_event_reminders;
create policy "Owner can update private event reminder"
  on public.owner_event_reminders for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com'
  )
  with check (
    (select auth.uid()) = user_id
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com'
  );

drop policy if exists "Owner can delete private event reminder" on public.owner_event_reminders;
create policy "Owner can delete private event reminder"
  on public.owner_event_reminders for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and lower(coalesce(auth.jwt() ->> 'email', '')) = 'v949265289@gmail.com'
  );

create or replace function public.claim_due_owner_event_reminders()
returns table (
  event_user_id uuid,
  event_title text,
  event_details text,
  push_subscription jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  due_event record;
begin
  for due_event in
    select reminder.user_id, reminder.title, reminder.details, reminder.subscription
    from public.owner_event_reminders as reminder
    where reminder.notify_at <= now()
      and reminder.event_at > now()
      and reminder.sent_at is null
      and (reminder.claim_expires_at is null or reminder.claim_expires_at < now())
    order by reminder.notify_at
    for update skip locked
  loop
    update public.owner_event_reminders
    set claim_expires_at = now() + interval '5 minutes'
    where user_id = due_event.user_id;

    event_user_id := due_event.user_id;
    event_title := due_event.title;
    event_details := due_event.details;
    push_subscription := due_event.subscription;
    return next;
  end loop;
end;
$$;

create or replace function public.complete_owner_event_reminder(target_user_id uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  update public.owner_event_reminders
  set sent_at = now(), claim_expires_at = null
  where user_id = target_user_id;
$$;

create or replace function public.release_owner_event_reminder_claim(target_user_id uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  update public.owner_event_reminders
  set claim_expires_at = null
  where user_id = target_user_id;
$$;

revoke all on function public.claim_due_owner_event_reminders() from public, anon, authenticated;
grant execute on function public.claim_due_owner_event_reminders() to service_role;
revoke all on function public.complete_owner_event_reminder(uuid) from public, anon, authenticated;
grant execute on function public.complete_owner_event_reminder(uuid) to service_role;
revoke all on function public.release_owner_event_reminder_claim(uuid) from public, anon, authenticated;
grant execute on function public.release_owner_event_reminder_claim(uuid) to service_role;

create or replace function public.validate_reading_reminder_timezone()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.timezone) then
    raise exception 'Invalid IANA timezone';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_reading_reminder_timezone on public.reading_reminders;
create trigger validate_reading_reminder_timezone
  before insert or update of timezone on public.reading_reminders
  for each row execute function public.validate_reading_reminder_timezone();

create table if not exists public.reading_reminder_delivery (
  user_id uuid primary key references public.reading_reminders(user_id) on delete cascade,
  last_sent_on date,
  claim_expires_at timestamptz
);

alter table public.reading_reminder_delivery enable row level security;
revoke all on public.reading_reminder_delivery from public, anon, authenticated;

create or replace function public.claim_due_reading_reminders()
returns table (reminder_user_id uuid, push_subscription jsonb)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  reminder record;
  local_date date;
  claimed_user_id uuid;
begin
  for reminder in
    select r.user_id, r.reminder_time, r.timezone, r.subscription
    from public.reading_reminders as r
    where r.enabled
      and (now() at time zone r.timezone)::time >= r.reminder_time::time
    order by r.user_id
    for update of r skip locked
  loop
    local_date := (now() at time zone reminder.timezone)::date;
    insert into public.reading_reminder_delivery as current_delivery (user_id, claim_expires_at)
      values (reminder.user_id, now() + interval '5 minutes')
      on conflict (user_id) do update
        set claim_expires_at = excluded.claim_expires_at
        where current_delivery.last_sent_on is distinct from local_date
          and (current_delivery.claim_expires_at is null or current_delivery.claim_expires_at < now())
      returning user_id into claimed_user_id;

    if found then
      reminder_user_id := reminder.user_id;
      push_subscription := reminder.subscription;
      return next;
    end if;
  end loop;
end;
$$;

create or replace function public.complete_reading_reminder(target_user_id uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  update public.reading_reminder_delivery as delivery
  set last_sent_on = (now() at time zone reminder.timezone)::date,
      claim_expires_at = null
  from public.reading_reminders as reminder
  where delivery.user_id = target_user_id
    and reminder.user_id = target_user_id
    and reminder.enabled;
$$;

create or replace function public.release_reading_reminder_claim(target_user_id uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  update public.reading_reminder_delivery
  set claim_expires_at = null
  where user_id = target_user_id;
$$;

revoke all on function public.claim_due_reading_reminders() from public, anon, authenticated;
grant execute on function public.claim_due_reading_reminders() to service_role;
revoke all on function public.complete_reading_reminder(uuid) from public, anon, authenticated;
grant execute on function public.complete_reading_reminder(uuid) to service_role;
revoke all on function public.release_reading_reminder_claim(uuid) from public, anon, authenticated;
grant execute on function public.release_reading_reminder_claim(uuid) to service_role;

drop function if exists public.record_site_visit();

create table if not exists public.family_children (
  id uuid primary key default gen_random_uuid(),
  parent_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  reminder_enabled boolean not null default false,
  reminder_time text not null default '19:00' check (
    reminder_time ~ '^([01][0-9]|2[0-2]):[0-5][0-9]$'
  ),
  timezone text not null default 'UTC' check (length(btrim(timezone)) between 1 and 64),
  push_subscription jsonb check (
    push_subscription is null or (
      jsonb_typeof(push_subscription) = 'object'
      and jsonb_typeof(push_subscription -> 'keys') = 'object'
      and nullif(push_subscription ->> 'endpoint', '') is not null
      and nullif(push_subscription -> 'keys' ->> 'p256dh', '') is not null
      and nullif(push_subscription -> 'keys' ->> 'auth', '') is not null
    )
  ),
  created_at timestamptz not null default now()
);

create table if not exists public.family_child_devices (
  child_id uuid primary key references public.family_children(id) on delete cascade,
  device_user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.family_parent_owns_child(target_child_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
  select exists (
    select 1 from public.family_children as child
    where child.id = target_child_id
      and child.parent_user_id = (select auth.uid())
      and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  );
$$;

create or replace function public.family_device_is_linked(target_child_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
  select exists (
    select 1 from public.family_child_devices as device
    where device.child_id = target_child_id
      and device.device_user_id = (select auth.uid())
      and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'true'
  );
$$;

revoke all on function public.family_parent_owns_child(uuid) from public, anon;
grant execute on function public.family_parent_owns_child(uuid) to authenticated;
revoke all on function public.family_device_is_linked(uuid) from public, anon;
grant execute on function public.family_device_is_linked(uuid) to authenticated;

alter table public.family_child_devices enable row level security;
grant select, insert, delete on public.family_child_devices to authenticated;

drop policy if exists "Parents manage linked child devices" on public.family_child_devices;
create policy "Parents manage linked child devices"
  on public.family_child_devices for all
  to authenticated
  using (public.family_parent_owns_child(child_id))
  with check (public.family_parent_owns_child(child_id));

drop policy if exists "Child devices can read their own link" on public.family_child_devices;
create policy "Child devices can read their own link"
  on public.family_child_devices for select
  to authenticated
  using (
    device_user_id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'true'
  );

create table if not exists public.family_device_links (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  child_id uuid not null references public.family_children(id) on delete cascade,
  parent_user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.family_device_links enable row level security;
grant select, insert, delete on public.family_device_links to authenticated;

drop policy if exists "Parents manage their child device codes" on public.family_device_links;
create policy "Parents manage their child device codes"
  on public.family_device_links for all
  to authenticated
  using (
    parent_user_id = (select auth.uid())
    and public.family_parent_owns_child(child_id)
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  )
  with check (
    parent_user_id = (select auth.uid())
    and public.family_parent_owns_child(child_id)
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  );

alter table public.family_children enable row level security;
grant select, insert, update, delete on public.family_children to authenticated;

drop policy if exists "Parents manage their child profiles" on public.family_children;
create policy "Parents manage their child profiles"
  on public.family_children for all
  to authenticated
  using (
    (select auth.uid()) = parent_user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  )
  with check (
    (select auth.uid()) = parent_user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  );

drop policy if exists "Linked child devices read their profile" on public.family_children;
create policy "Linked child devices read their profile"
  on public.family_children for select
  to authenticated
  using (
    public.family_device_is_linked(id)
  );

drop policy if exists "Linked child devices update their notification subscription" on public.family_children;
create policy "Linked child devices update their notification subscription"
  on public.family_children for update
  to authenticated
  using (public.family_device_is_linked(id))
  with check (public.family_device_is_linked(id));

create or replace function public.restrict_child_device_profile_updates()
returns trigger
language plpgsql
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true'
    and (
      new.id is distinct from old.id
      or new.parent_user_id is distinct from old.parent_user_id
      or new.name is distinct from old.name
      or new.reminder_enabled is distinct from old.reminder_enabled
      or new.reminder_time is distinct from old.reminder_time
      or new.created_at is distinct from old.created_at
    ) then
    raise exception 'Child devices can only update their notification subscription'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists restrict_child_device_profile_updates on public.family_children;
create trigger restrict_child_device_profile_updates
  before update on public.family_children
  for each row execute function public.restrict_child_device_profile_updates();

drop trigger if exists validate_family_child_timezone on public.family_children;
create trigger validate_family_child_timezone
  before insert or update of timezone on public.family_children
  for each row execute function public.validate_reading_reminder_timezone();

create or replace function public.claim_family_device_link(
  target_token_hash text,
  target_device_user_id uuid
)
returns table (linked_child_id uuid, linked_child_name text)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  matched_child_id uuid;
begin
  select link.child_id into matched_child_id
  from public.family_device_links as link
  where link.token_hash = target_token_hash
    and link.claimed_at is null
    and link.expires_at > now()
  for update;

  if matched_child_id is null then
    raise exception 'This child-device code is invalid, expired, or already used';
  end if;

  if exists (
    select 1 from public.family_child_devices as device
    where device.device_user_id = target_device_user_id
      and device.child_id <> matched_child_id
  ) then
    raise exception 'This device is already linked to another child profile';
  end if;
  if exists (
    select 1 from public.family_child_devices as device
    where device.child_id = matched_child_id
      and device.device_user_id <> target_device_user_id
  ) then
    raise exception 'This child profile already has a linked device; ask the parent to unlink it first';
  end if;

  update public.family_device_links
  set claimed_at = now()
  where token_hash = target_token_hash;

  insert into public.family_child_devices (child_id, device_user_id)
  values (matched_child_id, target_device_user_id)
  on conflict (child_id) do nothing;

  return query
    select child.id, child.name
    from public.family_children as child
    where child.id = matched_child_id;
end;
$$;

revoke all on function public.claim_family_device_link(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_family_device_link(text, uuid) to service_role;

create or replace function public.revoke_family_child_device(target_child_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
begin
  if not public.family_parent_owns_child(target_child_id) then
    raise exception 'Only the parent can unlink a child device' using errcode = '42501';
  end if;

  delete from public.family_child_devices where child_id = target_child_id;
  delete from public.family_device_links where child_id = target_child_id;
  update public.family_children set push_subscription = null where id = target_child_id;
end;
$$;

revoke all on function public.revoke_family_child_device(uuid) from public, anon;
grant execute on function public.revoke_family_child_device(uuid) to authenticated;

create table if not exists public.family_parent_push_subscriptions (
  parent_user_id uuid primary key references auth.users(id) on delete cascade,
  subscription jsonb not null check (
    jsonb_typeof(subscription) = 'object'
    and jsonb_typeof(subscription -> 'keys') = 'object'
    and nullif(subscription ->> 'endpoint', '') is not null
    and nullif(subscription -> 'keys' ->> 'p256dh', '') is not null
    and nullif(subscription -> 'keys' ->> 'auth', '') is not null
  ),
  updated_at timestamptz not null default now()
);

alter table public.family_parent_push_subscriptions enable row level security;
grant select, insert, update, delete on public.family_parent_push_subscriptions to authenticated;

drop policy if exists "Parents manage their own family alert subscription" on public.family_parent_push_subscriptions;
create policy "Parents manage their own family alert subscription"
  on public.family_parent_push_subscriptions for all
  to authenticated
  using (
    (select auth.uid()) = parent_user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  )
  with check (
    (select auth.uid()) = parent_user_id
    and coalesce((select auth.jwt() ->> 'is_anonymous'), 'false') = 'false'
  );

create table if not exists public.family_activity (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.family_children(id) on delete cascade,
  activity_type text not null check (activity_type in ('reading', 'setting')),
  reference text check (reference is null or length(reference) <= 120),
  setting_name text check (setting_name is null or length(setting_name) <= 80),
  setting_value text check (setting_value is null or length(setting_value) <= 300),
  created_at timestamptz not null default now(),
  check (
    (activity_type = 'reading' and reference is not null and setting_name is null)
    or (activity_type = 'setting' and setting_name is not null and reference is null)
  )
);

create index if not exists family_activity_child_created_idx
  on public.family_activity (child_id, created_at desc);
alter table public.family_activity enable row level security;
grant select, insert on public.family_activity to authenticated;

drop policy if exists "Parents view activity for their children" on public.family_activity;
create policy "Parents view activity for their children"
  on public.family_activity for select
  to authenticated
  using (
    public.family_parent_owns_child(child_id)
  );

drop policy if exists "Parents record activity for their children" on public.family_activity;
create policy "Parents record activity for their children"
  on public.family_activity for insert
  to authenticated
  with check (
    public.family_parent_owns_child(child_id)
  );

drop policy if exists "Linked child devices record their own activity" on public.family_activity;
create policy "Linked child devices record their own activity"
  on public.family_activity for insert
  to authenticated
  with check (
    public.family_device_is_linked(child_id)
  );

create table if not exists public.family_reminder_delivery (
  child_id uuid not null references public.family_children(id) on delete cascade,
  delivery_date date not null,
  child_claim_expires_at timestamptz,
  child_sent_at timestamptz,
  parent_claim_expires_at timestamptz,
  parent_sent_at timestamptz,
  primary key (child_id, delivery_date)
);

alter table public.family_reminder_delivery enable row level security;
revoke all on public.family_reminder_delivery from public, anon, authenticated;
grant all on public.family_reminder_delivery to service_role;

create or replace function public.claim_due_family_notifications()
returns table (
  notification_kind text,
  notification_child_id uuid,
  notification_child_name text,
  notification_date date,
  target_user_id uuid,
  push_subscription jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  target record;
  local_day date;
  day_start timestamptz;
  day_end timestamptz;
begin
  for target in
    select child.id, child.parent_user_id, child.name, child.reminder_time,
      child.timezone, child.push_subscription
    from public.family_children as child
    where child.reminder_enabled
    order by child.id
    for update of child skip locked
  loop
    local_day := (now() at time zone target.timezone)::date;
    if (now() at time zone target.timezone)::time < target.reminder_time::time then
      continue;
    end if;

    day_start := local_day::timestamp at time zone target.timezone;
    day_end := (local_day + 1)::timestamp at time zone target.timezone;
    insert into public.family_reminder_delivery (child_id, delivery_date)
      values (target.id, local_day)
      on conflict (child_id, delivery_date) do nothing;

    if target.push_subscription is not null then
      update public.family_reminder_delivery as delivery
      set child_claim_expires_at = now() + interval '5 minutes'
      where delivery.child_id = target.id
        and delivery.delivery_date = local_day
        and delivery.child_sent_at is null
        and (delivery.child_claim_expires_at is null or delivery.child_claim_expires_at < now())
        and not exists (
          select 1 from public.family_activity as activity
          where activity.child_id = target.id
            and activity.activity_type = 'reading'
            and activity.created_at >= day_start
            and activity.created_at < day_end
        );
      if found then
        notification_kind := 'child-reading';
        notification_child_id := target.id;
        notification_child_name := target.name;
        notification_date := local_day;
        target_user_id := target.parent_user_id;
        push_subscription := target.push_subscription;
        return next;
      end if;
    end if;

    if (now() at time zone target.timezone)::time >= target.reminder_time::time + interval '1 hour'
      and exists (
        select 1 from public.family_child_devices as device
        where device.child_id = target.id
      )
      and not exists (
        select 1 from public.family_activity as activity
        where activity.child_id = target.id
          and activity.activity_type = 'reading'
          and activity.created_at >= day_start
          and activity.created_at < day_end
      ) then
      for target_user_id, push_subscription in
        select parent_push.parent_user_id, parent_push.subscription
        from public.family_parent_push_subscriptions as parent_push
        where parent_push.parent_user_id = target.parent_user_id
      loop
        update public.family_reminder_delivery as delivery
        set parent_claim_expires_at = now() + interval '5 minutes'
        where delivery.child_id = target.id
          and delivery.delivery_date = local_day
          and delivery.parent_sent_at is null
          and (delivery.parent_claim_expires_at is null or delivery.parent_claim_expires_at < now());
        if found then
          notification_kind := 'parent-missed-reading';
          notification_child_id := target.id;
          notification_child_name := target.name;
          notification_date := local_day;
          return next;
        end if;
      end loop;
    end if;
  end loop;
end;
$$;

create or replace function public.complete_family_notification(
  target_child_id uuid,
  target_delivery_date date,
  target_notification_kind text,
  was_sent boolean
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if target_notification_kind = 'child-reading' then
    update public.family_reminder_delivery
    set child_claim_expires_at = null,
        child_sent_at = case when was_sent then now() else child_sent_at end
    where child_id = target_child_id and delivery_date = target_delivery_date;
  elsif target_notification_kind = 'parent-missed-reading' then
    update public.family_reminder_delivery
    set parent_claim_expires_at = null,
        parent_sent_at = case when was_sent then now() else parent_sent_at end
    where child_id = target_child_id and delivery_date = target_delivery_date;
  else
    raise exception 'Invalid family notification kind';
  end if;
end;
$$;

revoke all on function public.claim_due_family_notifications() from public, anon, authenticated;
grant execute on function public.claim_due_family_notifications() to service_role;
revoke all on function public.complete_family_notification(uuid, date, text, boolean) from public, anon, authenticated;
grant execute on function public.complete_family_notification(uuid, date, text, boolean) to service_role;

notify pgrst, 'reload schema';
