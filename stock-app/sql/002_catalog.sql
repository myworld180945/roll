create or replace function public.inventory_catalog(p_token text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not exists(select 1 from inventory_private.settings
    where token_hash=encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex'))
    then raise exception 'Unauthorized' using errcode='42501'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 5000 then
    raise exception 'Invalid catalog'; end if;
  if exists(select 1 from jsonb_to_recordset(p_rows) as x(code text,name text,unit text,system numeric)
    where coalesce(length(trim(code)),0) not between 1 and 100
       or coalesce(length(trim(name)),0) not between 1 and 1000
       or coalesce(length(trim(unit)),0) not between 1 and 50
       or system is null or system < 0 or system > 9999999999999 or system <> round(system,3))
    then raise exception 'Invalid catalog'; end if;
  insert into inventory_private.products(code,name,unit,system_qty)
    select trim(code),trim(name),trim(unit),system from jsonb_to_recordset(p_rows)
      as x(code text,name text,unit text,system numeric)
    on conflict(code) do update set name=excluded.name,unit=excluded.unit,system_qty=excluded.system_qty,active=true;
  get diagnostics n = row_count;
  return jsonb_build_object('updated',n);
end $$;
revoke all on function public.inventory_catalog(text,jsonb) from public,authenticated;
grant execute on function public.inventory_catalog(text,jsonb) to anon;
