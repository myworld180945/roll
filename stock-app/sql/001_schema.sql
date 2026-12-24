-- Run as the Supabase postgres role. Configure the token hash separately.
create schema if not exists inventory_private;
revoke all on schema inventory_private from public, anon, authenticated;

create table inventory_private.settings (
  singleton boolean primary key default true check (singleton),
  token_hash text not null check (length(token_hash) = 64)
);
create table inventory_private.products (
  code text primary key check (length(code) between 1 and 100),
  name text not null,
  unit text not null,
  system_qty numeric(16,3) not null check (system_qty >= 0),
  active boolean not null default true
);
create table inventory_private.runs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  operator_name text not null,
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create table inventory_private.lines (
  run_id uuid not null references inventory_private.runs(id),
  code text not null,
  name text not null,
  unit text not null,
  system_qty numeric(16,3) not null check (system_qty >= 0),
  actual_qty numeric(16,3) check (actual_qty >= 0),
  note text not null default '',
  revision integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (run_id,code)
);
alter table inventory_private.settings enable row level security;
alter table inventory_private.products enable row level security;
alter table inventory_private.runs enable row level security;
alter table inventory_private.lines enable row level security;
revoke all on all tables in schema inventory_private from public, anon, authenticated;

create or replace function public.inventory_action(p_token text, p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r inventory_private.runs%rowtype;
  result jsonb;
  rid uuid;
  qty numeric;
  changed integer;
begin
  if not exists (
    select 1 from inventory_private.settings
    where token_hash = encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex')
  ) then raise exception 'Unauthorized' using errcode = '42501'; end if;

  if p_action = 'list' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
      into result from (
        select a.*, count(b.code)::int as total,
          count(b.actual_qty)::int as counted,
          count(*) filter (where b.actual_qty is not null and b.actual_qty <> b.system_qty)::int as differences
        from inventory_private.runs a left join inventory_private.lines b on b.run_id=a.id
        group by a.id
      ) x;
    return result;
  elsif p_action = 'create' then
    if length(trim(coalesce(p_data->>'title',''))) not between 1 and 150
       or length(trim(coalesce(p_data->>'operator',''))) not between 1 and 100 then
      raise exception 'Invalid title or operator'; end if;
    insert into inventory_private.runs(title,operator_name)
      values(trim(p_data->>'title'),trim(p_data->>'operator')) returning id into rid;
    insert into inventory_private.lines(run_id,code,name,unit,system_qty)
      select rid,code,name,unit,system_qty from inventory_private.products where active;
    get diagnostics changed = row_count;
    if changed = 0 then raise exception 'No products'; end if;
    return jsonb_build_object('id',rid);
  elsif p_action in ('detail','save','close') then
    rid := (p_data->>'id')::uuid;
    select * into r from inventory_private.runs where id=rid for update;
    if not found then raise exception 'Run not found'; end if;
    if p_action = 'detail' then
      select coalesce(jsonb_agg(to_jsonb(l) order by l.code),'[]'::jsonb)
        into result from inventory_private.lines l where l.run_id=rid;
      return jsonb_build_object('run',to_jsonb(r),'lines',result);
    end if;
    if r.status <> 'open' then raise exception 'Run is closed'; end if;
    if p_action = 'save' then
      if p_data->>'actual' is not null then
        qty := (p_data->>'actual')::numeric;
        if qty < 0 or qty > 9999999999999 or qty <> round(qty,3) then
          raise exception 'Invalid quantity'; end if;
      end if;
      if length(coalesce(p_data->>'note','')) > 1000 then raise exception 'Note too long'; end if;
      update inventory_private.lines set actual_qty=qty, note=coalesce(p_data->>'note',''),
        revision=revision+1, updated_at=now()
        where run_id=rid and code=p_data->>'code'
          and revision=(p_data->>'revision')::integer;
      get diagnostics changed = row_count;
      if changed <> 1 then raise exception 'Conflict: reload this item'; end if;
      return jsonb_build_object('ok',true,'revision',(p_data->>'revision')::integer+1);
    end if;
    if exists(select 1 from inventory_private.lines where run_id=rid and actual_qty is null) then
      raise exception 'Count all items before closing'; end if;
    update inventory_private.runs set status='closed',closed_at=now() where id=rid;
    return jsonb_build_object('ok',true);
  end if;
  raise exception 'Unknown action';
end $$;
revoke all on function public.inventory_action(text,text,jsonb) from public, authenticated;
grant execute on function public.inventory_action(text,text,jsonb) to anon;
