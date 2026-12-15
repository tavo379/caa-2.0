-- =============================================================================
-- PASO 2 DE 2: cerrar la lectura anónima de tablas.
--
-- Correr SOLO después de:
--   1) haber corrido 009_public_invoice_rpc.sql, y
--   2) tener desplegada la versión de apps/os que usa get_public_invoice().
-- Si se corre antes, /i/[token] y /api/pdf dejan de mostrar facturas.
-- Run en Supabase SQL Editor.
-- =============================================================================

DROP POLICY IF EXISTS "Public can view invoice by token" ON public.invoices;
DROP POLICY IF EXISTS "Public can view client for invoice" ON public.clients;
DROP POLICY IF EXISTS "Public can view invoice items by token" ON public.invoice_items;
DROP POLICY IF EXISTS "Public can view settings for shared invoices" ON public.user_settings;

-- lab_kv (apps/lab /viaje): antes cualquier anónimo podía leer, crear, pisar o
-- borrar CUALQUIER clave. Ahora solo la clave que usa el tracker de viaje.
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

-- Verificación (debe dar 0 filas en las cuatro, ejecutado como anon):
--   curl "$SUPABASE_URL/rest/v1/invoices?select=id" -H "apikey: $KEY"
--   ídem clients, invoice_items, user_settings.
