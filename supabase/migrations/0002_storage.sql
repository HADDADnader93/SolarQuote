-- Bucket privé pour les fiches techniques ; le premier dossier du chemin est l'id de l'entreprise.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('datasheets', 'datasheets', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy datasheets_select on storage.objects for select
  using (bucket_id = 'datasheets' and (storage.foldername(name))[1] in (select o::text from public.current_org_ids() o));

create policy datasheets_write on storage.objects for all
  using (bucket_id = 'datasheets'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['admin','commercial']::public.user_role[]))
  with check (bucket_id = 'datasheets'
    and public.has_role(((storage.foldername(name))[1])::uuid, array['admin','commercial']::public.user_role[]));
