begin;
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
