-- Dedicated non-exposed data schema. No change to shared Auth or API configuration.
create schema p155_data;
revoke all on schema p155_data from public, anon, authenticated;
grant usage on schema p155_data to authenticated;
create table p155_data.p155_access (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table p155_data.p155_snapshot (
 user_id uuid primary key references p155_data.p155_access(user_id) on delete cascade,
 revision bigint not null check (revision > 0),
 payload jsonb not null,
 updated_at timestamptz not null default now()
);
alter table p155_data.p155_access enable row level security;
alter table p155_data.p155_snapshot enable row level security;
revoke all on p155_data.p155_access, p155_data.p155_snapshot from public, anon, authenticated;
grant select on p155_data.p155_access to authenticated;
grant select, insert, update on p155_data.p155_snapshot to authenticated;
create policy p155_access_self on p155_data.p155_access for select to authenticated
 using (user_id = (select auth.uid()));
create policy p155_snapshot_read on p155_data.p155_snapshot for select to authenticated
 using (user_id = (select auth.uid()) and exists(select 1 from p155_data.p155_access where user_id=(select auth.uid())));
create policy p155_snapshot_insert on p155_data.p155_snapshot for insert to authenticated
 with check (user_id = (select auth.uid()) and exists(select 1 from p155_data.p155_access where user_id=(select auth.uid())));
create policy p155_snapshot_update on p155_data.p155_snapshot for update to authenticated
 using (user_id = (select auth.uid()) and exists(select 1 from p155_data.p155_access where user_id=(select auth.uid())))
 with check (user_id = (select auth.uid()) and exists(select 1 from p155_data.p155_access where user_id=(select auth.uid())));
create function public.p155_load() returns jsonb
 language plpgsql security invoker set search_path = '' as $$
 declare u uuid := auth.uid(); result jsonb;
 begin
 if u is null or not exists(select 1 from p155_data.p155_access a where a.user_id=u) then
  raise exception 'P155_ACCESS_DENIED' using errcode='42501';
 end if;
 select jsonb_build_object('revision',s.revision,'updatedAt',s.updated_at,'payload',s.payload)
 into result from p155_data.p155_snapshot s where s.user_id=u;
 return coalesce(result,'{"revision":0,"updatedAt":null,"payload":null}'::jsonb);
 end $$;
create function public.p155_save(expected_revision bigint, snapshot jsonb) returns jsonb
 language plpgsql security invoker set search_path = '' as $$
 declare u uuid := auth.uid(); new_rev bigint; stamp timestamptz; field text;
 begin
 if u is null or not exists(select 1 from p155_data.p155_access a where a.user_id=u) then
  raise exception 'P155_ACCESS_DENIED' using errcode='42501';
 end if;
 if expected_revision is null or expected_revision<0 or expected_revision>9007199254740990
 or snapshot is null or jsonb_typeof(snapshot) <> 'object' or octet_length(snapshot::text)>2000000
 or snapshot->>'schema' is distinct from 'p155.bank.v5' then
  raise exception 'P155_INVALID_SNAPSHOT' using errcode='22023';
 end if;
 if exists(select 1 from jsonb_object_keys(snapshot) k where k not in ('schema','exportedAt','items','terms','ideas','topics','relations')) then
  raise exception 'P155_INVALID_SNAPSHOT' using errcode='22023';
 end if;
 foreach field in array array['items','terms','ideas','topics','relations'] loop
  if jsonb_typeof(snapshot->field) is distinct from 'array' then
   raise exception 'P155_INVALID_SNAPSHOT' using errcode='22023';
  end if;
  if jsonb_array_length(snapshot->field)>20000 then
   raise exception 'P155_INVALID_SNAPSHOT' using errcode='22023';
  end if;
 end loop;
 if expected_revision=0 then
  insert into p155_data.p155_snapshot(user_id,revision,payload) values(u,1,snapshot)
  on conflict(user_id) do nothing returning revision,updated_at into new_rev,stamp;
 else
  update p155_data.p155_snapshot s set revision=s.revision+1,payload=snapshot,updated_at=now()
  where s.user_id=u and s.revision=expected_revision returning s.revision,s.updated_at into new_rev,stamp;
 end if;
 if new_rev is null then raise exception 'P155_REVISION_CONFLICT' using errcode='40001'; end if;
 return jsonb_build_object('revision',new_rev,'updatedAt',stamp);
 end $$;
revoke execute on function public.p155_load(), public.p155_save(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.p155_load(), public.p155_save(bigint,jsonb) to authenticated;
