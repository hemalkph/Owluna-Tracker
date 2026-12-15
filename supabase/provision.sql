-- Run once in the Supabase SQL Editor after inviting both real accounts from the dashboard.
-- Replace the two emails below. Safe to run again: existing profiles are left unchanged.

do $$
declare
  her_email constant text := 'HER_EMAIL_HERE';
  his_email constant text := 'HIS_EMAIL_HERE';
  found int;
begin
  select count(*) into found from auth.users where email in (her_email, his_email);
  if found <> 2 then
    raise exception 'Expected 2 accounts for those emails, found %. Check the spelling and that both invites were sent.', found;
  end if;

  insert into public.profiles (id, role)
  select id, 'wellness' from auth.users where email = her_email
  on conflict (id) do nothing;

  insert into public.profiles (id, role)
  select id, 'partner' from auth.users where email = his_email
  on conflict (id) do nothing;
end $$;

-- Check: two profiles with the right roles, and her sharing switches all off.
select u.email, p.role, s.share_cycle, s.share_pain, s.share_symptoms
from public.profiles p
join auth.users u on u.id = p.id
left join public.sharing_permissions s on s.user_id = p.id
order by p.role desc;
