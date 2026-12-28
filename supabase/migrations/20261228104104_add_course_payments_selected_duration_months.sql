-- Add nullable selected_duration_months column to public.course_payments
-- without modifying any existing rows or other database tables.
ALTER TABLE public.course_payments
  ADD COLUMN IF NOT EXISTS selected_duration_months SMALLINT;

ALTER TABLE public.course_payments
  DROP CONSTRAINT IF EXISTS course_payments_selected_duration_months_check;

ALTER TABLE public.course_payments
  ADD CONSTRAINT course_payments_selected_duration_months_check
  CHECK (selected_duration_months IS NULL OR selected_duration_months BETWEEN 1 AND 6);

-- Refresh PostgREST schema cache so Edge Functions immediately see the new column.
NOTIFY pgrst, 'reload schema';
