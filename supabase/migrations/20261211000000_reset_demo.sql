create or replace function public.reset_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to reset the demo';
  end if;
  delete from public.votes where user_id = auth.uid();
end;
$$;

revoke all on function public.reset_demo() from public;
revoke all on function public.reset_demo() from anon;
grant execute on function public.reset_demo() to authenticated;
