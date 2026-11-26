-- AntriYuk: RPC daftar usaha beserta ringkasan antrean aktif hari ini (zero N+1 query)
-- Menggabungkan public.businesses dengan sesi terbuka hari ini (WIB) dan estimasi menit berbasis private.avg_minutes().

create or replace function public.list_businesses_with_queue(
  p_search text default null,
  p_category text default null
)
returns table (
  id uuid,
  owner_id uuid,
  name text,
  category text,
  address text,
  avg_service_minutes int,
  grace_minutes int,
  is_queue_open boolean,
  created_at timestamptz,
  updated_at timestamptz,
  waiting_count int,
  current_number int,
  est_minutes int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_escaped_search text;
  v_category text := nullif(trim(coalesce(p_category, '')), '');
begin
  if auth.uid() is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  if v_search is not null then
    -- Escape karakter wildcard LIKE/ILIKE agar input pengguna diperlakukan sebagai teks literal
    v_escaped_search := replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_');
  end if;

  return query
    select
      b.id,
      b.owner_id,
      b.name,
      b.category,
      b.address,
      b.avg_service_minutes,
      b.grace_minutes,
      (b.is_queue_open and s.id is not null and s.status = 'open') as is_queue_open,
      b.created_at,
      b.updated_at,
      case
        when b.is_queue_open and s.id is not null and s.status = 'open'
          then coalesce(s.waiting_count, 0)
        else 0
      end::int as waiting_count,
      case
        when b.is_queue_open and s.id is not null and s.status = 'open'
          then coalesce(s.current_number, 0)
        else 0
      end::int as current_number,
      case
        when b.is_queue_open and s.id is not null and s.status = 'open'
          then (
            coalesce(s.waiting_count, 0) +
            coalesce((
              select count(*)::int
              from public.tickets t
              where t.session_id = s.id
                and t.status = 'called'
            ), 0)
          ) * private.avg_minutes(b.id)
        else 0
      end::int as est_minutes
    from public.businesses b
    left join public.queue_sessions s
      on s.business_id = b.id
     and s.queue_date = v_today
     and s.status = 'open'
    where (v_category is null or v_category = 'semua' or b.category = v_category)
      and (v_escaped_search is null or b.name ilike ('%' || v_escaped_search || '%') escape '\')
    order by
      (b.is_queue_open and s.id is not null and s.status = 'open') desc,
      b.name asc
    limit 50;
end $$;

revoke execute on function public.list_businesses_with_queue(text, text) from public, anon, authenticated;
grant execute on function public.list_businesses_with_queue(text, text) to authenticated;
