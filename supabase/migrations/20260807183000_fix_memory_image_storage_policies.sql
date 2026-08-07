insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memory-images',
  'memory-images',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif'];

drop policy if exists "Users can read their own stored images" on storage.objects;
drop policy if exists "Users can upload their own stored images" on storage.objects;
drop policy if exists "Users can update their own stored images" on storage.objects;
drop policy if exists "Users can delete their own stored images" on storage.objects;

create policy "Users can read their own stored images"
  on storage.objects
  for select
  using (
    bucket_id = 'memory-images'
    and auth.role() = 'authenticated'
  );

create policy "Users can upload their own stored images"
  on storage.objects
  for insert
  with check (
    bucket_id = 'memory-images'
    and auth.role() = 'authenticated'
  );

create policy "Users can update their own stored images"
  on storage.objects
  for update
  using (
    bucket_id = 'memory-images'
    and auth.role() = 'authenticated'
  )
  with check (
    bucket_id = 'memory-images'
    and auth.role() = 'authenticated'
  );

create policy "Users can delete their own stored images"
  on storage.objects
  for delete
  using (
    bucket_id = 'memory-images'
    and auth.role() = 'authenticated'
  );
