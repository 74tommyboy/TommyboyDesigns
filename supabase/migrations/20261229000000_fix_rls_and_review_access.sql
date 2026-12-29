-- Fixes Supabase advisor "rls_disabled_in_public" and tightens review access.
-- Safe to run more than once. Deploy the app code BEFORE running this.

-- 1. Enable RLS on every table in public. With no policy, only the service role
--    (which bypasses RLS) can access a table. Existing policies are unaffected.
--    This database is shared with FilamentTracker, which uses the service role.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

-- 2. Stop it recurring: enable RLS automatically on any new public table.
CREATE OR REPLACE FUNCTION public.rls_auto_enable()
RETURNS event_trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE cmd record;
BEGIN
  FOR cmd IN
    SELECT * FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table', 'partitioned table')
      AND schema_name = 'public'
  LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', cmd.object_identity);
  END LOOP;
END $$;

REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

DROP EVENT TRIGGER IF EXISTS ensure_rls;
CREATE EVENT TRIGGER ensure_rls ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION public.rls_auto_enable();

-- 3. Reviews: anon may only read public columns; writes go through the server.
DROP POLICY IF EXISTS "anon_insert_reviews" ON public.reviews;
REVOKE SELECT ON public.reviews FROM anon, authenticated;
GRANT SELECT (id, product_handle, product_title, reviewer_name, rating, body, verified, approved, created_at)
  ON public.reviews TO anon, authenticated;

-- 4. Columns required by coaster inquiries.
ALTER TABLE public.custom_inquiries
  ADD COLUMN IF NOT EXISTS product_type text NOT NULL DEFAULT 'tag';
ALTER TABLE public.custom_inquiries
  ALTER COLUMN attachment DROP NOT NULL,
  ALTER COLUMN attachment DROP DEFAULT;

-- 5. Verify: every row should show rowsecurity = true.
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY 1;
