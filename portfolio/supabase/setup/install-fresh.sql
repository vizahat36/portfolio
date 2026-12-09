-- For a fresh Supabase project. Check with check.sql first.
-- If portfolio objects already exist, use the original migrations as needed.
begin;

-- 202612060001_portfolio.sql
create table public.portfolio_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete cascade
);
create function public.is_portfolio_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.portfolio_owner where user_id = auth.uid());
$$;

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('profile','experience','projects','categories','skills','education','achievements','contributions','repositories','articles','articleCategories','socials','sections','appearance','seo')),
  draft jsonb not null check (jsonb_typeof(draft)='object'),
  published jsonb check (jsonb_typeof(published)='object'),
  draft_position integer not null default 0 check (draft_position between 0 and 10000),
  published_position integer check (published_position between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((published is null) = (published_position is null))
);
create unique index portfolio_singletons on public.portfolio_items (kind) where kind in ('profile','appearance','seo');
create unique index live_slugs on public.portfolio_items (kind,(published->>'slug')) where kind in ('projects','articles') and published is not null;
create unique index live_sections on public.portfolio_items ((published->>'section')) where kind='sections' and published is not null;
create index portfolio_order on public.portfolio_items(kind,published_position) where published is not null;

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  filename text not null check (char_length(filename) between 1 and 150),
  alternate text not null default '' check(char_length(alternate)<=250),
  mime text not null check(mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  bytes integer not null check(bytes between 1 and 4000000),
  object_key text not null unique,
  created_at timestamptz not null default now()
);
create table public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null unique references public.media_assets(id) on delete restrict,
  filename text not null check(filename ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,100}\.pdf$'),
  version integer generated always as identity unique,
  active boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_active_resume on public.resume_versions(active) where active;
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(name) between 2 and 100),
  email text not null check(char_length(email)<=254),
  message text not null check(char_length(message) between 10 and 4000),
  status text not null default 'unread' check(status in ('unread','read','archived')),
  created_at timestamptz not null default now()
);
create index inbox_status_date on public.contact_messages(status,created_at desc);
create table public.portfolio_limits (
  bucket text not null, digest text not null, window_at timestamptz not null, attempts integer not null,
  primary key(bucket,digest,window_at)
);
create table public.portfolio_audit (
  id bigint generated always as identity primary key, actor uuid references auth.users(id) on delete set null,
  action text not null, target text not null, created_at timestamptz not null default now()
);
create index portfolio_audit_recent on public.portfolio_audit(created_at desc);

alter table public.portfolio_owner enable row level security;
alter table public.portfolio_items enable row level security;
alter table public.media_assets enable row level security;
alter table public.resume_versions enable row level security;
alter table public.contact_messages enable row level security;
alter table public.portfolio_limits enable row level security;
alter table public.portfolio_audit enable row level security;
revoke all on public.portfolio_owner,public.portfolio_items,public.media_assets,public.resume_versions,public.contact_messages,public.portfolio_limits,public.portfolio_audit from anon,authenticated;
grant select on public.portfolio_items,public.media_assets,public.resume_versions,public.contact_messages,public.portfolio_audit to authenticated;
grant all on public.portfolio_items,public.media_assets,public.resume_versions,public.contact_messages,public.portfolio_limits,public.portfolio_audit,public.portfolio_owner to service_role;
grant usage, select on all sequences in schema public to service_role;
create policy owner_items on public.portfolio_items for select to authenticated using ((select public.is_portfolio_owner()));
create policy owner_media on public.media_assets for select to authenticated using ((select public.is_portfolio_owner()));
create policy owner_resumes on public.resume_versions for select to authenticated using ((select public.is_portfolio_owner()));
create policy owner_messages on public.contact_messages for select to authenticated using ((select public.is_portfolio_owner()));
create policy owner_audit on public.portfolio_audit for select to authenticated using ((select public.is_portfolio_owner()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('portfolio-private','portfolio-private',false,4000000,array['image/jpeg','image/png','image/webp','application/pdf']);

create function public.portfolio_section_enabled(key text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.portfolio_items where kind='sections' and published->>'section'=key);
$$;
create function public.portfolio_public_items() returns table(id uuid,kind text,data jsonb,"position" integer)
language sql stable security definer set search_path='' as $$
  select i.id,i.kind,
    case when i.kind='profile' and i.published->>'publicPhone' is distinct from 'true'
      then i.published - 'phone' else i.published end,
    i.published_position
  from public.portfolio_items i where i.published is not null and
  case i.kind
    when 'projects' then public.portfolio_section_enabled('projects')
    when 'experience' then public.portfolio_section_enabled('experience')
    when 'categories' then public.portfolio_section_enabled('skills')
    when 'skills' then public.portfolio_section_enabled('skills') and exists (
      select 1 from public.portfolio_items c where c.kind='categories' and c.published is not null and c.id::text=i.published->>'skillCategory')
    when 'contributions' then public.portfolio_section_enabled('contributions')
    when 'repositories' then public.portfolio_section_enabled('github') and exists (
      select 1 from public.portfolio_items a where a.kind='appearance' and a.published->>'githubEnabled'='true')
    when 'education' then public.portfolio_section_enabled('education')
    when 'achievements' then public.portfolio_section_enabled('education')
    when 'articles' then public.portfolio_section_enabled('blog') and exists (
      select 1 from public.portfolio_items a where a.kind='appearance' and a.published->>'blogEnabled'='true')
    when 'articleCategories' then public.portfolio_section_enabled('blog') and exists (
      select 1 from public.portfolio_items a where a.kind='appearance' and a.published->>'blogEnabled'='true')
    else true
  end and (i.kind='appearance' or not exists(select 1 from public.portfolio_items a where a.kind='appearance' and a.published->>'maintenance'='true'))
  order by i.published_position,i.id;
$$;

create function public.portfolio_has_asset(data jsonb, asset uuid) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(data->>'photo'=asset::text or data->>'logo'=asset::text or data->>'favicon'=asset::text
    or data->>'image'=asset::text or data->>'certificate'=asset::text or (data->'images') ? asset::text,false);
$$;
create function public.check_portfolio_links(k text, d jsonb, live boolean) returns void
language plpgsql set search_path='' as $$
declare ref text; a text; wanted text;
begin
  for ref in select jsonb_object_keys(d) loop
    if ref = any(array['photo','logo','favicon','image','certificate','images']) then
      for a in select jsonb_array_elements_text(case when ref='images' then d->ref else jsonb_build_array(d->ref) end) loop
        if a<>'' and not exists(select 1 from public.media_assets m where m.id::text=a and (ref='certificate' or m.mime like 'image/%') and not exists(select 1 from public.resume_versions r where r.asset_id=m.id)) then
          raise exception 'An uploaded asset is missing or has the wrong type.';
        end if;
      end loop;
    end if;
  end loop;
  wanted:=case when k='skills' then 'categories' when k='articles' then 'articleCategories' end;
  ref:=case when k='skills' then d->>'skillCategory' when k='articles' then d->>'articleCategory' end;
  if nullif(ref,'') is not null and not exists(select 1 from public.portfolio_items i where i.id::text=ref and i.kind=wanted and (not live or i.published is not null)) then
    raise exception 'Choose an existing category and publish it first when publishing this item.';
  end if;
end;
$$;
create function public.portfolio_content_change(p_id uuid,p_kind text,p_intent text,p_data jsonb,p_position integer,p_expected timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare prior public.portfolio_items;
begin
  if not public.is_portfolio_owner() then raise exception 'Forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(661126);
  select * into prior from public.portfolio_items where id=p_id;
  if prior.updated_at is distinct from p_expected or (prior.id is not null and prior.kind<>p_kind) then
    raise exception 'This record changed. Reload and try again.' using errcode='40001';
  end if;
  if p_intent='delete' then
    if p_kind in ('categories','articleCategories') and exists(select 1 from public.portfolio_items where draft->>'skillCategory'=p_id::text or published->>'skillCategory'=p_id::text or draft->>'articleCategory'=p_id::text or published->>'articleCategory'=p_id::text) then
      raise exception 'Move dependent items before deleting this category.';
    end if;
    delete from public.portfolio_items where id=p_id;
  elsif p_intent='unpublish' then
    update public.portfolio_items set published=null,published_position=null,updated_at=clock_timestamp() where id=p_id;
  elsif p_intent in ('draft','publish') then
    perform public.check_portfolio_links(p_kind,p_data,p_intent='publish');
    insert into public.portfolio_items(id,kind,draft,published,draft_position,published_position) values
      (p_id,p_kind,p_data,case when p_intent='publish' then p_data end,p_position,case when p_intent='publish' then p_position end)
    on conflict(id) do update set draft=excluded.draft,draft_position=excluded.draft_position,
      published=case when p_intent='publish' then excluded.published else portfolio_items.published end,
      published_position=case when p_intent='publish' then excluded.published_position else portfolio_items.published_position end,updated_at=clock_timestamp();
  else raise exception 'Invalid edit action';
  end if;
  insert into public.portfolio_audit(actor,action,target) values(auth.uid(),p_intent,p_kind||'/'||p_id);
end;
$$;

create function public.portfolio_restore(p_items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item public.portfolio_items;
begin
  if not public.is_portfolio_owner() then raise exception 'Forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(661126);
  if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)>500 then raise exception 'Invalid backup size'; end if;
  delete from public.portfolio_items;
  insert into public.portfolio_items(id,kind,draft,published,draft_position,published_position)
    select x.id,x.kind,x.draft,x.published,x.draft_position,x.published_position from jsonb_populate_recordset(null::public.portfolio_items,p_items) x;
  for item in select * from public.portfolio_items loop
    perform public.check_portfolio_links(item.kind,item.draft,false);
    if item.published is not null then perform public.check_portfolio_links(item.kind,item.published,true); end if;
  end loop;
  insert into public.portfolio_audit(actor,action,target) values(auth.uid(),'restore','portfolio content');
end;
$$;

create function public.portfolio_asset_access(p_id uuid,p_resume boolean) returns table(object_key text,mime text,filename text,bytes integer,alternate text)
language sql stable security definer set search_path='' as $$
  select a.object_key,a.mime,case when p_resume then r.filename else a.filename end,a.bytes,a.alternate
  from public.media_assets a left join public.resume_versions r on r.asset_id=a.id
  where (p_resume and r.active and exists(select 1 from public.portfolio_public_items() i where i.kind='appearance' and i.data->>'resumeEnabled'='true' and i.data->>'maintenance' is distinct from 'true'))
  or (not p_resume and a.id=p_id and (public.is_portfolio_owner() or (r.id is null and exists(select 1 from public.portfolio_public_items() i where public.portfolio_has_asset(i.data,a.id)))));
$$;

create function public.portfolio_asset_change(p_id uuid,p_intent text,p_text text default '')
returns text language plpgsql security definer set search_path='' as $$
declare obj text;
begin
  if not public.is_portfolio_owner() then raise exception 'Forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(661126);
  if p_intent='delete' then
    if exists(select 1 from public.portfolio_items where public.portfolio_has_asset(draft,p_id) or public.portfolio_has_asset(published,p_id)) then raise exception 'Remove all draft and published references first.'; end if;
    delete from public.media_assets where id=p_id returning object_key into obj;
  elsif p_intent='alt' then
    update public.media_assets set alternate=p_text where id=p_id;
  else raise exception 'Invalid media action';
  end if;
  insert into public.portfolio_audit(actor,action,target) values(auth.uid(),p_intent,'media/'||p_id);
  return obj;
end;
$$;
create function public.portfolio_resume_change(p_id uuid,p_intent text,p_filename text default '')
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_portfolio_owner() then raise exception 'Forbidden' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(661126);
  if not exists(select 1 from public.resume_versions where id=p_id) then raise exception 'Resume not found.'; end if;
  if p_intent='activate' then
    update public.resume_versions set active=false where active and id<>p_id;
    update public.resume_versions set active=true where id=p_id;
  elsif p_intent='rename' then
    update public.resume_versions set filename=p_filename where id=p_id;
  elsif p_intent='delete' then
    delete from public.resume_versions where id=p_id and not active;
    if not found then raise exception 'Activate another resume before deleting this version.'; end if;
  else raise exception 'Invalid resume action';
  end if;
  insert into public.portfolio_audit(actor,action,target) values(auth.uid(),p_intent,'resumes/'||p_id);
end;
$$;

create function public.portfolio_register_asset(p_id uuid,p_filename text,p_alternate text,p_mime text,p_bytes integer,p_object text,p_resume boolean,p_actor uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.portfolio_owner where user_id=p_actor) then raise exception 'Forbidden'; end if;
  perform pg_advisory_xact_lock(661126);
  insert into public.media_assets(id,filename,alternate,mime,bytes,object_key) values(p_id,p_filename,p_alternate,p_mime,p_bytes,p_object);
  if p_resume then
    if p_mime<>'application/pdf' then raise exception 'Expected PDF'; end if;
    insert into public.resume_versions(asset_id,filename) values(p_id,p_filename);
  end if;
  insert into public.portfolio_audit(actor,action,target) values(p_actor,'upload',case when p_resume then 'resumes/' else 'media/' end||p_id);
end;
$$;

create function public.portfolio_inbox_change(p_id uuid,p_intent text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.is_portfolio_owner() then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_intent='delete' then delete from public.contact_messages where id=p_id;
  else update public.contact_messages set status=p_intent where id=p_id;
  end if;
  insert into public.portfolio_audit(actor,action,target) values(auth.uid(),p_intent,'inbox/'||p_id);
end;
$$;

create function public.portfolio_rate(p_bucket text,p_hash text,p_cap integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare total integer; window_start timestamptz;
begin
  window_start:=date_bin('15 minutes',now(),'2020-01-01'::timestamptz);
  delete from public.portfolio_limits where window_at<now()-interval '1 day';
  insert into public.portfolio_limits values(p_bucket,p_hash,window_start,1)
    on conflict(bucket,digest,window_at) do update set attempts=least(portfolio_limits.attempts+1,10000)
    returning attempts into total;
  return total<=p_cap;
end;
$$;

revoke all on function public.is_portfolio_owner(),public.portfolio_public_items(),public.portfolio_asset_access(uuid,boolean),public.portfolio_section_enabled(text),public.portfolio_has_asset(jsonb,uuid),public.check_portfolio_links(text,jsonb,boolean),public.portfolio_content_change(uuid,text,text,jsonb,integer,timestamptz),public.portfolio_restore(jsonb),public.portfolio_asset_change(uuid,text,text),public.portfolio_resume_change(uuid,text,text),public.portfolio_register_asset(uuid,text,text,text,integer,text,boolean,uuid),public.portfolio_inbox_change(uuid,text),public.portfolio_rate(text,text,integer) from public,anon,authenticated;
grant execute on function public.portfolio_public_items(),public.portfolio_asset_access(uuid,boolean) to anon,authenticated;
grant execute on function public.is_portfolio_owner(),public.portfolio_content_change(uuid,text,text,jsonb,integer,timestamptz),public.portfolio_restore(jsonb),public.portfolio_asset_change(uuid,text,text),public.portfolio_resume_change(uuid,text,text),public.portfolio_inbox_change(uuid,text) to authenticated;
grant execute on function public.portfolio_register_asset(uuid,text,text,text,integer,text,boolean,uuid),public.portfolio_rate(text,text,integer) to service_role;

-- 202612060002_operations.sql
create table public.portfolio_seed_history(key text primary key, seeded_at timestamptz not null default now());
alter table public.portfolio_seed_history enable row level security;
revoke all on public.portfolio_seed_history from anon,authenticated;
grant select on public.portfolio_seed_history to service_role;
create function public.portfolio_seed(p_items jsonb,p_resume uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(661126);
  insert into public.portfolio_seed_history(key) values('initial-v1') on conflict do nothing;
  if not found then return; end if;
  insert into public.portfolio_items(id,kind,draft,published,draft_position,published_position)
    select x.id,x.kind,x.draft,x.published,x.draft_position,x.published_position
    from jsonb_populate_recordset(null::public.portfolio_items,p_items) x on conflict do nothing;
  insert into public.resume_versions(id,asset_id,filename,active)
    select p_resume,p_resume,'Mohammed_Vijahath_Resume.pdf',true
    where not exists(select 1 from public.resume_versions) on conflict do nothing;
end;
$$;
create function public.portfolio_replace_asset(p_id uuid,p_mime text,p_bytes integer,p_object text,p_actor uuid)
returns text language plpgsql security definer set search_path='' as $$
declare old_key text;
begin
  if not exists(select 1 from public.portfolio_owner where user_id=p_actor) then raise exception 'Forbidden'; end if;
  perform pg_advisory_xact_lock(661126);
  select object_key into old_key from public.media_assets where id=p_id and mime=p_mime
    and not exists(select 1 from public.resume_versions where asset_id=p_id);
  if old_key is null then raise exception 'Replace media with a file of the same type. Upload resumes as new versions.'; end if;
  update public.media_assets set object_key=p_object,bytes=p_bytes where id=p_id;
  insert into public.portfolio_audit(actor,action,target) values(p_actor,'replace','media/'||p_id);
  return old_key;
end;
$$;
revoke all on function public.portfolio_seed(jsonb,uuid),public.portfolio_replace_asset(uuid,text,integer,text,uuid) from public,anon,authenticated;
grant execute on function public.portfolio_seed(jsonb,uuid),public.portfolio_replace_asset(uuid,text,integer,text,uuid) to service_role;

commit;

-- Check this target before running either migration in Supabase SQL Editor.
select
  to_regclass('public.portfolio_owner') is not null as owner_table_exists,
  to_regclass('public.portfolio_items') is not null as content_table_exists,
  to_regprocedure('public.portfolio_public_items()') is not null as public_content_api_exists,
  exists (select 1 from storage.buckets where id = 'portfolio-private' and not public) as private_bucket_exists,
  to_regclass('public.portfolio_seed_history') is not null as seed_history_exists,
  to_regprocedure('public.portfolio_seed(jsonb,uuid)') is not null as seed_api_exists;
