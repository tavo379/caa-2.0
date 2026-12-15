-- =============================================================================
-- STEP 2 OF 2: close anonymous table reads.
--
-- Run ONLY after:
--   1) 009_public_invoice_rpc.sql has been run, and
--   2) the apps/os version that uses get_public_invoice() is deployed.
-- If run earlier, /i/[token] and /api/pdf stop showing invoices.
-- Run in the Supabase SQL Editor.
-- =============================================================================

DROP POLICY IF EXISTS "Public can view invoice by token" ON public.invoices;
DROP POLICY IF EXISTS "Public can view client for invoice" ON public.clients;
DROP POLICY IF EXISTS "Public can view invoice items by token" ON public.invoice_items;
DROP POLICY IF EXISTS "Public can view settings for shared invoices" ON public.user_settings;

-- lab_kv (apps/lab /viaje): any anonymous caller could read, create, overwrite
-- or delete ANY key. Now only the key the trip tracker uses.
DROP POLICY IF EXISTS "lab_kv anon select" ON public.lab_kv;
DROP POLICY IF EXISTS "lab_kv anon insert" ON public.lab_kv;
DROP POLICY IF EXISTS "lab_kv anon update" ON public.lab_kv;
DROP POLICY IF EXISTS "lab_kv anon delete" ON public.lab_kv;

CREATE POLICY "lab_kv anon select" ON public.lab_kv
  FOR SELECT TO anon USING (key = 'tracker-viaje-europa-2026');

CREATE POLICY "lab_kv anon insert" ON public.lab_kv
  FOR INSERT TO anon WITH CHECK (key = 'tracker-viaje-europa-2026');

CREATE POLICY "lab_kv anon update" ON public.lab_kv
  FOR UPDATE TO anon
  USING (key = 'tracker-viaje-europa-2026')
  WITH CHECK (key = 'tracker-viaje-europa-2026');

CREATE POLICY "lab_kv anon delete" ON public.lab_kv
  FOR DELETE TO anon USING (key = 'tracker-viaje-europa-2026');

-- Verification (must return 0 rows for all four, run as anon):
--   curl "$SUPABASE_URL/rest/v1/invoices?select=id" -H "apikey: $KEY"
--   same for clients, invoice_items, user_settings.
