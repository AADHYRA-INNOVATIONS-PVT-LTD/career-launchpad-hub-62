-- Enrollment identity & verification documents for HR and Software interns

ALTER TABLE public.internships
  ADD COLUMN IF NOT EXISTS blood_group TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT;

CREATE TABLE IF NOT EXISTS public.intern_enrollment_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  internship_id UUID REFERENCES public.internships(id) ON DELETE SET NULL,
  program_type TEXT NOT NULL CHECK (program_type IN ('hr', 'software')),
  full_name TEXT,
  email TEXT,
  mobile TEXT,
  qualification TEXT,
  college TEXT,
  city TEXT,
  blood_group TEXT,
  address TEXT,
  course_specialization TEXT,
  aadhaar_proof_path TEXT,
  aadhaar_proof_name TEXT,
  resume_path TEXT,
  resume_name TEXT,
  passport_photo_path TEXT,
  passport_photo_name TEXT,
  pan_card_path TEXT,
  pan_card_name TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, program_type)
);

CREATE INDEX IF NOT EXISTS idx_intern_enrollment_documents_program
  ON public.intern_enrollment_documents (program_type, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_intern_enrollment_documents_internship
  ON public.intern_enrollment_documents (internship_id);

ALTER TABLE public.intern_enrollment_documents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.intern_enrollment_documents FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.intern_enrollment_documents TO authenticated;

DROP POLICY IF EXISTS "Users view own intern enrollment documents" ON public.intern_enrollment_documents;
CREATE POLICY "Users view own intern enrollment documents"
  ON public.intern_enrollment_documents
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own intern enrollment documents" ON public.intern_enrollment_documents;
CREATE POLICY "Users insert own intern enrollment documents"
  ON public.intern_enrollment_documents
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own intern enrollment documents" ON public.intern_enrollment_documents;
CREATE POLICY "Users update own intern enrollment documents"
  ON public.intern_enrollment_documents
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins manage intern enrollment documents" ON public.intern_enrollment_documents;
CREATE POLICY "Admins manage intern enrollment documents"
  ON public.intern_enrollment_documents
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'intern-enrollment-proofs',
  'intern-enrollment-proofs',
  false,
  5242880,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS intern_enrollment_proofs_authorized_read ON storage.objects;
CREATE POLICY intern_enrollment_proofs_authorized_read
  ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'intern-enrollment-proofs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS intern_enrollment_proofs_owner_insert ON storage.objects;
CREATE POLICY intern_enrollment_proofs_owner_insert
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'intern-enrollment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS intern_enrollment_proofs_owner_update ON storage.objects;
CREATE POLICY intern_enrollment_proofs_owner_update
  ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'intern-enrollment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'intern-enrollment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS intern_enrollment_proofs_owner_delete ON storage.objects;
CREATE POLICY intern_enrollment_proofs_owner_delete
  ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'intern-enrollment-proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
