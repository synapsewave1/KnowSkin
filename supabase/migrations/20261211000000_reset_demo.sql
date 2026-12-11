create or replace function public.reset_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.votes where post_id is not null;
end;
$$;

revoke all on function public.reset_demo() from public;
grant execute on function public.reset_demo() to anon, authenticated;
