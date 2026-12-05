-- Public bucket for profile pictures and banners. Files live at <user id>/<file>.
-- Anyone can view them by URL; only the signed-in owner can add, replace or delete files in their own folder.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('profile-images', 'profile-images', true, 3145728, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;--> statement-breakpoint
DROP POLICY IF EXISTS "profile images: owner reads" ON storage.objects;--> statement-breakpoint
CREATE POLICY "profile images: owner reads" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'profile-images' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));--> statement-breakpoint
DROP POLICY IF EXISTS "profile images: owner adds" ON storage.objects;--> statement-breakpoint
CREATE POLICY "profile images: owner adds" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'profile-images' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));--> statement-breakpoint
DROP POLICY IF EXISTS "profile images: owner deletes" ON storage.objects;--> statement-breakpoint
CREATE POLICY "profile images: owner deletes" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'profile-images' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));
