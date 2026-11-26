-- AntriYuk: Gelombang 2 — Tiket Walk-In, Recall (Panggil Ulang), & Analitik Ringkasan (0005)

-- ============================================================
-- 1. PERLUAS TABEL tickets UNTUK WALK-IN & RECALL
-- ============================================================

alter table public.tickets
  alter column customer_id drop not null;

alter table public.tickets
  add column if not exists guest_name text;

alter table public.tickets
  add column if not exists source text not null default 'app';

alter table public.tickets
  add column if not exists recalled_at timestamptz;

alter table public.tickets
  add column if not exists recall_count int not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tickets_guest_name_check'
  ) then
    alter table public.tickets
      add constraint tickets_guest_name_check
      check (guest_name is null or char_length(trim(guest_name)) between 1 and 50);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'tickets_source_check'
  ) then
    alter table public.tickets
      add constraint tickets_source_check
      check (source in ('app', 'walk_in'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'tickets_recall_count_check'
  ) then
    alter table public.tickets
      add constraint tickets_recall_count_check
      check (recall_count between 0 and 3);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'tickets_source_identity_check'
  ) then
    alter table public.tickets
      add constraint tickets_source_identity_check
      check (
        (source = 'app' and customer_id is not null)
        or (source = 'walk_in' and customer_id is null and guest_name is not null)
      );
  end if;
end $$;

-- ============================================================
-- 2. PERBARUI owner_queue AGAR MENDUKUNG WALK-IN & RECALL
-- ============================================================

drop function if exists public.owner_queue(uuid);

create function public.owner_queue(p_business_id uuid)
returns table (
  ticket_id uuid,
  number int,
  display_name text,
  status text,
  source text,
  recall_count int,
  created_at timestamptz,
  called_at timestamptz,
  recalled_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  perform 1 from public.businesses where id = p_business_id and owner_id = auth.uid();
  if not found then raise exception 'NOT_OWNER'; end if;

  return query
    select
      t.id,
      t.number,
      coalesce(p.display_name, t.guest_name, 'Tamu Walk-In')::text,
      t.status,
      t.source,
      t.recall_count,
      t.created_at,
      t.called_at,
      t.recalled_at
      from public.tickets t
      join public.queue_sessions s on s.id = t.session_id
      left join public.profiles p on p.id = t.customer_id
     where t.business_id = p_business_id
       and s.queue_date = v_today
       and t.status in ('waiting', 'called')
     order by t.sort_key;
end $$;

-- ============================================================
-- 3. PEMILIK: TAMBAH TIKET WALK-IN (TAMU TANPA APLIKASI)
-- ============================================================

create or replace function public.take_walkin_ticket(
  p_business_id uuid,
  p_guest_name text
) returns public.tickets
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_name text := left(nullif(trim(coalesce(p_guest_name, '')), ''), 50);
  v_session public.queue_sessions;
  v_ticket public.tickets;
begin
  perform 1 from public.businesses where id = p_business_id and owner_id = auth.uid();
  if not found then raise exception 'NOT_OWNER'; end if;

  if v_name is null or char_length(v_name) < 1 then
    raise exception 'INVALID_GUEST_NAME';
  end if;

  select * into v_session from public.queue_sessions
   where business_id = p_business_id and status = 'open' and queue_date = v_today
   for update;
  if not found then raise exception 'QUEUE_CLOSED'; end if;

  update public.queue_sessions
     set last_number = last_number + 1, waiting_count = waiting_count + 1, updated_at = now()
   where id = v_session.id
  returning * into v_session;

  insert into public.tickets (
    session_id,
    business_id,
    customer_id,
    guest_name,
    source,
    number,
    sort_key
  )
  values (
    v_session.id,
    p_business_id,
    null,
    v_name,
    'walk_in',
    v_session.last_number,
    v_session.last_number
  )
  returning * into v_ticket;

  return v_ticket;
end $$;

-- ============================================================
-- 4. PEMILIK: PANGGIL ULANG (RECALL) TIKET YANG SEDANG DIPANGGIL
-- ============================================================

create or replace function public.recall_ticket(p_ticket_id uuid) returns public.tickets
language plpgsql security definer set search_path = '' as $$
declare
  v_ticket public.tickets;
begin
  select * into v_ticket from public.tickets t
   where t.id = p_ticket_id
     and exists (
       select 1 from public.businesses b
        where b.id = t.business_id and b.owner_id = auth.uid()
     );
  if not found then raise exception 'TICKET_NOT_FOUND'; end if;

  -- Urutan kunci tetap queue_sessions dulu, baru tickets
  perform 1 from public.queue_sessions where id = v_ticket.session_id for update;

  select * into v_ticket from public.tickets where id = p_ticket_id for update;
  if v_ticket.status <> 'called' then raise exception 'CANNOT_RECALL'; end if;
  if v_ticket.recall_count >= 3 then raise exception 'RECALL_LIMIT'; end if;

  if coalesce(v_ticket.recalled_at, v_ticket.called_at) > now() - interval '30 seconds' then
    raise exception 'RECALL_COOLDOWN';
  end if;

  update public.tickets
     set recall_count = recall_count + 1,
         recalled_at = now(),
         called_notified_at = null
   where id = p_ticket_id
  returning * into v_ticket;

  update public.queue_sessions set updated_at = now() where id = v_ticket.session_id;

  return v_ticket;
end $$;

-- ============================================================
-- 5. PEMILIK: ANALITIK JAM RAMAI & TREN 7 HARI TERAKHIR (WIB)
-- ============================================================

create or replace function public.owner_hourly_stats(
  p_business_id uuid,
  p_date date default (now() at time zone 'Asia/Jakarta')::date
)
returns table (
  hour_wib int,
  ticket_count int,
  done_count int
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform 1 from public.businesses where id = p_business_id and owner_id = auth.uid();
  if not found then raise exception 'NOT_OWNER'; end if;

  return query
    select
      extract(hour from (t.created_at at time zone 'Asia/Jakarta'))::int as hour_wib,
      count(*)::int as ticket_count,
      (count(*) filter (where t.status = 'done'))::int as done_count
      from public.tickets t
      join public.queue_sessions s on s.id = t.session_id
     where t.business_id = p_business_id
       and s.queue_date = p_date
     group by 1
     order by 1 asc;
end $$;

create or replace function public.owner_weekly_trend(
  p_business_id uuid,
  p_end_date date default (now() at time zone 'Asia/Jakarta')::date
)
returns table (
  queue_date date,
  total int,
  done int,
  no_show int
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform 1 from public.businesses where id = p_business_id and owner_id = auth.uid();
  if not found then raise exception 'NOT_OWNER'; end if;

  return query
    select
      d.day_ts::date as queue_date,
      count(t.id)::int as total,
      (count(t.id) filter (where t.status = 'done'))::int as done,
      (count(t.id) filter (where t.status = 'no_show'))::int as no_show
      from generate_series(
        (p_end_date - interval '6 days')::timestamp,
        p_end_date::timestamp,
        interval '1 day'
      ) as d(day_ts)
      left join public.queue_sessions s
        on s.business_id = p_business_id
       and s.queue_date = d.day_ts::date
      left join public.tickets t
        on t.session_id = s.id
     group by d.day_ts::date
     order by d.day_ts::date asc;
end $$;

-- ============================================================
-- 6. IZIN EKSEKUSI RPC (HANYA AUTHENTICATED)
-- ============================================================

revoke execute on function public.owner_queue(uuid) from public, anon, authenticated;
grant execute on function public.owner_queue(uuid) to authenticated;

revoke execute on function public.take_walkin_ticket(uuid, text) from public, anon, authenticated;
grant execute on function public.take_walkin_ticket(uuid, text) to authenticated;

revoke execute on function public.recall_ticket(uuid) from public, anon, authenticated;
grant execute on function public.recall_ticket(uuid) to authenticated;

revoke execute on function public.owner_hourly_stats(uuid, date) from public, anon, authenticated;
grant execute on function public.owner_hourly_stats(uuid, date) to authenticated;

revoke execute on function public.owner_weekly_trend(uuid, date) from public, anon, authenticated;
grant execute on function public.owner_weekly_trend(uuid, date) to authenticated;
