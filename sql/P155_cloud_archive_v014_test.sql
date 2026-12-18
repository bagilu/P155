-- No persistent data changes: synthetic archive, real authorized scope simulated transactionally.
begin;
select set_config('request.jwt.claim.sub',(select user_id::text from p155_data.p155_access limit 1),true);
set local role authenticated;
do $$
declare c text:='TEST-'||upper(replace(gen_random_uuid()::text,'-','')); a jsonb; r jsonb; u text:=auth.uid()::text; v1 bigint; v2 bigint; v3 bigint;
begin
 if u is null then raise exception 'no authorized test scope'; end if;
 if has_table_privilege('authenticated','p155_data.p155_archive','SELECT,INSERT,UPDATE,DELETE') then raise exception 'direct grant'; end if;
 a:=jsonb_build_object('schema','p155.archive.v1','id',c,'title','SYNTHETIC TEST','example',true,'frozenAt','2026-12-18T00:00:00Z','messages',jsonb_build_array(jsonb_build_object('index',1,'text','test','role','user')),'annotations','[]'::jsonb);
 r:=public.p155_archive_rpc('create',c,0,a);v1:=(r->>'revision')::bigint;if v1<1 then raise exception 'create';end if;
 r:=public.p155_archive_rpc('get',c);if r->'payload'<>a then raise exception 'get';end if;
 if not exists(select 1 from jsonb_array_elements(public.p155_archive_rpc('list')) x where x->>'code'=c and (x->>'revision')::bigint=v1 and not(x?'payload')) then raise exception 'list';end if;
 r:=public.p155_archive_rpc('update',c,v1,'{"annotations":[],"reading":{"index":1,"done":true}}');v2:=(r->>'revision')::bigint;if v2<=v1 then raise exception 'update';end if;
 begin perform public.p155_archive_rpc('update',c,v1,'{"annotations":[]}');raise exception 'stale write accepted';exception when serialization_failure then null;end;
 begin perform public.p155_archive_rpc('update',c,v2,'{"annotations":[],"messages":[]}');raise exception 'immutable original changed';exception when invalid_parameter_value then null;end;
 r:=public.p155_archive_rpc('get',c);if r->'payload'->'messages'<>a->'messages' or r->'payload'->'reading'->>'index'<>'1' then raise exception 'immutable original / bookmark';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 begin perform public.p155_archive_rpc('get',c);raise exception 'unauthorized read accepted';exception when insufficient_privilege then null;end;
 begin perform public.p155_archive_rpc('delete',c,v2);raise exception 'unauthorized delete accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',u,true);
 r:=public.p155_archive_rpc('delete',c,v2);if r->>'deleted'<>'true' then raise exception 'delete';end if;
 if public.p155_archive_rpc('get',c) is not null then raise exception 'delete persisted';end if;
 r:=public.p155_archive_rpc('create',c,0,a);v3:=(r->>'revision')::bigint;if v3<=v2 then raise exception 'revision reuse';end if;
 begin perform public.p155_archive_rpc('delete',c,v1);raise exception 'stale delete after recreation accepted';exception when serialization_failure then null;end;
end $$;
reset role;
rollback;
select 'PASS: create/read/list/update, revision conflict, immutable original, unauthorized denial, delete/recreate conflict and rollback' as result,
 has_function_privilege('anon','public.p155_archive_rpc(text,text,bigint,jsonb)','execute') as anon_can_execute,
 has_table_privilege('authenticated','p155_data.p155_archive','SELECT,INSERT,UPDATE,DELETE') as direct_access,
 (select relrowsecurity from pg_class where oid='p155_data.p155_archive'::regclass) as rls_enabled;
