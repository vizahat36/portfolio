-- Check this target before running either migration in Supabase SQL Editor.
select
  to_regclass('public.portfolio_owner') is not null as owner_table_exists,
  to_regclass('public.portfolio_items') is not null as content_table_exists,
  to_regprocedure('public.portfolio_public_items()') is not null as public_content_api_exists,
  exists (select 1 from storage.buckets where id = 'portfolio-private' and not public) as private_bucket_exists,
  to_regclass('public.portfolio_seed_history') is not null as seed_history_exists,
  to_regprocedure('public.portfolio_seed(jsonb,uuid)') is not null as seed_api_exists;
