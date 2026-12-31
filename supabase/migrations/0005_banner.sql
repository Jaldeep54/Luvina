-- The banner on the home page: a picture or a video, chosen in the admin panel. Empty means the original picture.
alter table public.settings
  add column banner_url text not null default '' check (banner_url ~ '^(https?://.+)?$'),
  add column banner_poster text not null default '' check (banner_poster ~ '^(https?://.+)?$'),
  add column banner_video boolean not null default false;

-- Up to 50 MB per file. Anyone can view, only the admin can change.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('banner', 'banner', true, 52428800, array['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm']);
create policy "admin lists banner" on storage.objects for select to authenticated using (bucket_id = 'banner' and (select private.is_admin()));
create policy "admin uploads banner" on storage.objects for insert to authenticated with check (bucket_id = 'banner' and (select private.is_admin()));
create policy "admin deletes banner" on storage.objects for delete to authenticated using (bucket_id = 'banner' and (select private.is_admin()));
