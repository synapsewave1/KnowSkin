alter table public.posts
  add column if not exists correct_choice text;

alter table public.posts drop constraint if exists posts_correct_choice;
alter table public.posts
  add constraint posts_correct_choice
  check (correct_choice is null or correct_choice in ('legit', 'fake'));

alter table public.posts drop constraint if exists posts_source_kind;
alter table public.posts
  add constraint posts_source_kind
  check (source_kind in ('reddit', 'x', 'video', 'image'));

create or replace function public.freeze_correct_choice()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.correct_choice := null;
    else
      new.correct_choice := old.correct_choice;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_freeze_correct_choice on public.posts;
create trigger posts_freeze_correct_choice
before insert or update on public.posts
for each row
execute function public.freeze_correct_choice();

create or replace view public.leaderboard as
with tallies as (
  select
    votes.post_id,
    count(*) filter (where votes.choice = 'legit') as legit_votes,
    count(*) filter (where votes.choice = 'fake') as fake_votes
  from public.votes
  group by votes.post_id
),
scored as (
  select
    v.user_id,
    v.choice,
    p.correct_choice,
    case
      when t.legit_votes > t.fake_votes then 'legit'
      when t.fake_votes > t.legit_votes then 'fake'
      else null
    end as majority
  from public.votes v
  join public.posts p on p.id = v.post_id
  left join tallies t on t.post_id = v.post_id
)
select
  user_id,
  count(*) filter (
    where
      (correct_choice is not null and choice = correct_choice)
      or (
        correct_choice is null
        and majority is not null
        and choice = majority
      )
  )::integer as points,
  count(*)::integer as votes_cast
from scored
group by user_id;
