create table if not exists public.user_table (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  login_method text,
  last_login_time timestamptz,
  login_location jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_table is 'Application profile data. Passwords are managed by Supabase Auth, not stored here.';
comment on column public.user_table.login_location is 'JSON object such as {"latitude": 3.139, "longitude": 101.6869, "city": "Kuala Lumpur"}.';

alter table public.user_table
  add column if not exists login_method text;

create table if not exists public.image_table (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  image text not null,
  caption text,
  place_name text,
  latitude double precision,
  longitude double precision,
  captured_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint image_table_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint image_table_longitude_range check (longitude is null or longitude between -180 and 180)
);

comment on column public.image_table.image is 'Supabase Storage path or public/signed URL for the uploaded image.';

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

alter table public.user_table enable row level security;
alter table public.image_table enable row level security;

grant select, insert, update on public.user_table to authenticated;
grant select, insert, update, delete on public.image_table to authenticated;
grant usage, select on sequence public.image_table_id_seq to authenticated;

drop policy if exists "Users can read their own profile" on public.user_table;
drop policy if exists "Users can insert their own profile" on public.user_table;
drop policy if exists "Users can update their own profile" on public.user_table;
drop policy if exists "Users can read their own images" on public.image_table;
drop policy if exists "Users can insert their own images" on public.image_table;
drop policy if exists "Users can update their own images" on public.image_table;
drop policy if exists "Users can delete their own images" on public.image_table;
drop policy if exists "Users can read their own stored images" on storage.objects;
drop policy if exists "Users can upload their own stored images" on storage.objects;
drop policy if exists "Users can update their own stored images" on storage.objects;
drop policy if exists "Users can delete their own stored images" on storage.objects;

create policy "Users can read their own profile"
  on public.user_table
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own profile"
  on public.user_table
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own profile"
  on public.user_table
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can read their own images"
  on public.image_table
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own images"
  on public.image_table
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own images"
  on public.image_table
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own images"
  on public.image_table
  for delete
  using (auth.uid() = user_id);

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
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'memory-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete their own stored images"
  on storage.objects
  for delete
  using (
    bucket_id = 'memory-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
