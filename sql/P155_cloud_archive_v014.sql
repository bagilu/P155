-- Private per-account archive. No changes to shared Auth or existing bank data.
create table p155_data.p155_archive (
 user_id uuid not null references p155_data.p155_access(user_id) on delete cascade,
 code text not null check(code ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
 revision bigint not null check(revision between 1 and 9007199254740991),
 payload jsonb not null check(octet_length(payload::text)<=1800000),
 updated_at timestamptz not null default now(),
 primary key(user_id,code)
);
alter table p155_data.p155_archive enable row level security;
revoke all on p155_data.p155_archive from public,anon,authenticated;
-- No direct table access/task-specific private definer; all ownership predicates explicit.
create function p155_data.p155_archive_private(op text, book_code text, expected_revision bigint, body jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); row_data p155_data.p155_archive%rowtype; next_payload jsonb; total_size bigint; book_count bigint; new_rev bigint;
begin
 if u is null or not exists(select 1 from p155_data.p155_access a where a.user_id=u) then
  raise exception 'P155_ACCESS_DENIED' using errcode='42501';
 end if;
 if op='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('code',a.code,'revision',a.revision,'bytes',octet_length(a.payload::text)) order by a.code) from p155_data.p155_archive a where a.user_id=u),'[]'::jsonb);
 end if;
 if book_code is null or book_code !~ '^[A-Z0-9][A-Z0-9-]{1,39}$' then raise exception 'P155_INVALID_CODE' using errcode='22023'; end if;
 if op='get' then
  select * into row_data from p155_data.p155_archive a where a.user_id=u and a.code=book_code;
  if not found then return null; end if;
  return jsonb_build_object('revision',row_data.revision,'payload',row_data.payload);
 end if;
 if op is null or op not in ('create','update','delete') or expected_revision is null or expected_revision<0 or expected_revision>=9007199254740991 then raise exception 'P155_INVALID_OPERATION' using errcode='22023'; end if;
 -- Serialize writes for the same user, including quota enforcement.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('p155_archive:'||u::text,0));
 select * into row_data from p155_data.p155_archive a where a.user_id=u and a.code=book_code;
 if op='create' then
  if found or expected_revision<>0 then raise exception 'P155_REVISION_CONFLICT' using errcode='40001'; end if;
  next_payload:=body;
 elsif not found or row_data.revision<>expected_revision then
  raise exception 'P155_REVISION_CONFLICT' using errcode='40001';
 elsif op='delete' then
  delete from p155_data.p155_archive a where a.user_id=u and a.code=book_code;
  return jsonb_build_object('deleted',true);
 else
  if jsonb_typeof(body) is distinct from 'object' or body-'annotations'-'reading'<>'{}'::jsonb or not (body?'annotations') then raise exception 'P155_INVALID_PATCH' using errcode='22023'; end if;
  next_payload:=(row_data.payload-'annotations'-'reading')||body;
 end if;
 if jsonb_typeof(next_payload) is distinct from 'object' or next_payload->>'schema' is distinct from 'p155.archive.v1'
 or next_payload->>'id' is distinct from book_code or jsonb_typeof(next_payload->'messages') is distinct from 'array'
 or jsonb_typeof(next_payload->'annotations') is distinct from 'array'
 or jsonb_typeof(next_payload->'frozenAt') is distinct from 'string'
 or jsonb_typeof(next_payload->'title') is distinct from 'string'
 or jsonb_typeof(next_payload->'example') is distinct from 'boolean'
 or octet_length(next_payload::text)>1800000 then raise exception 'P155_INVALID_ARCHIVE' using errcode='22023'; end if;
 if jsonb_array_length(next_payload->'messages') not between 1 and 10000 or jsonb_array_length(next_payload->'annotations')>10000 then raise exception 'P155_INVALID_ARCHIVE' using errcode='22023'; end if;
 if next_payload?'reading' and (jsonb_typeof(next_payload->'reading') is distinct from 'object' or jsonb_typeof(next_payload->'reading'->'index') is distinct from 'number') then raise exception 'P155_INVALID_READING' using errcode='22023'; end if;
 select count(*),coalesce(sum(octet_length(a.payload::text)),0) into book_count,total_size from p155_data.p155_archive a where a.user_id=u and a.code<>book_code;
 if book_count>=60 or total_size+octet_length(next_payload::text)>20000000 then raise exception 'P155_ARCHIVE_QUOTA' using errcode='54000'; end if;
 if op='create' then
  insert into p155_data.p155_archive(user_id,code,revision,payload) values(u,book_code,1,next_payload) returning revision into new_rev;
 else
  update p155_data.p155_archive a set payload=next_payload,revision=a.revision+1,updated_at=now() where a.user_id=u and a.code=book_code returning revision into new_rev;
 end if;
 return jsonb_build_object('revision',new_rev);
end $$;
revoke execute on function p155_data.p155_archive_private(text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function p155_data.p155_archive_private(text,text,bigint,jsonb) to authenticated;
create function public.p155_archive_rpc(op text, book_code text default null, expected_revision bigint default null, body jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
 select p155_data.p155_archive_private(op,book_code,expected_revision,body)
$$;
revoke execute on function public.p155_archive_rpc(text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.p155_archive_rpc(text,text,bigint,jsonb) to authenticated;
