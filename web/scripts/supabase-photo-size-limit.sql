-- Tighten the car-photos upload limit from 50 MB to 5 MB.
--
-- The 50 MB ceiling existed because the sell wizard uploaded raw camera files
-- with no client-side compression (see the comment in
-- supabase-security-hardening-2-lockdown.sql). Photos are now normalised to
-- 1440x990 WebP in the browser before upload (web/src/lib/image-resize.ts), so
-- a normal submission lands around 200-400 KB. 5 MB leaves generous headroom
-- for the fallback path where a browser cannot decode the source (e.g. HEIC on
-- desktop Chrome) and the original file is uploaded untouched.
--
-- Run once in the Supabase SQL Editor, AFTER the resize code is deployed.

update storage.buckets
set file_size_limit = 5242880
where id = 'car-photos';

-- Verify:
--   select id, file_size_limit, allowed_mime_types from storage.buckets where id = 'car-photos';
