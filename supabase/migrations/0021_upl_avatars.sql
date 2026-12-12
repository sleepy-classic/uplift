-- Uplift 1.41.1 — profile pictures.
-- Read is public, so an avatar URL works on the account page, in the top bar
-- and in a share card. Write is limited to the signed-in owner of the folder,
-- and the folder name is always the user id from the verified JWT.

alter table public.upl_profiles add column if not exists avatar_url text;

-- 2 MB, JPG/PNG/WebP only. The client also checks this, the bucket enforces it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('upl-avatars', 'upl-avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "avatars public read" on storage.objects;
create policy "avatars public read" on storage.objects
  for select using (bucket_id = 'upl-avatars');

drop policy if exists "avatars insert own" on storage.objects;
create policy "avatars insert own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'upl-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars update own" on storage.objects;
create policy "avatars update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'upl-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'upl-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars delete own" on storage.objects;
create policy "avatars delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'upl-avatars' and (storage.foldername(name))[1] = auth.uid()::text);
