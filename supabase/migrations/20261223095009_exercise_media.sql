-- Exercise clips and muscle maps, downloaded by the app when needed. Anyone can read them by address. There are no
-- policies, so only the publish-media function can add or change files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-media', 'exercise-media', true, 2097152, array['video/mp4', 'image/jpeg']);
