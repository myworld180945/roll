create or replace function public.inventory_products(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not exists(select 1 from inventory_private.settings
    where token_hash=encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex'))
    then raise exception 'Unauthorized' using errcode='42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(p) order by p.code),'[]'::jsonb)
    into result from inventory_private.products p where p.active;
  return result;
end $$;
revoke all on function public.inventory_products(text) from public, authenticated;
grant execute on function public.inventory_products(text) to anon;
