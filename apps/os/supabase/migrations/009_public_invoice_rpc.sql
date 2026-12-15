-- =============================================================================
-- STEP 1 OF 2 (additive, breaks nothing): public access to ONE invoice by token.
--
-- Problem: the "Public can view ..." policies in 002 and 006 use
-- `public_token IS NOT NULL`, and public_token has a DEFAULT on every row.
-- Result: anyone holding the publishable key (which ships to the browser) can
-- list ALL invoices, clients, items and user_settings over REST.
--
-- Fix: the public no longer reads tables. It calls this function, which returns
-- only the invoice whose token the caller knows, with the fields the PDF shows.
--
-- Order: 1) run this file  2) deploy apps/os  3) run 010.
-- Run in the Supabase SQL Editor.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_public_invoice(p_token TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'invoice', jsonb_build_object(
      'invoice_number', i.invoice_number,
      'issue_date',     i.issue_date,
      'due_date',       i.due_date,
      'currency',       i.currency,
      'status',         i.status,
      'subtotal',       i.subtotal,
      'tax',            i.tax,
      'total',          i.total,
      'notes',          i.notes
    ),
    'client', (
      SELECT jsonb_build_object(
        'name',    c.name,
        'company', c.company,
        'tax_id',  c.tax_id,
        'email',   c.email,
        'address', c.address
      )
      FROM public.clients c
      WHERE c.id = i.client_id
    ),
    'items', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'description', it.description,
          'qty',         it.qty,
          'unit_price',  it.unit_price,
          'line_total',  it.line_total
        )
        ORDER BY it.sort_order
      )
      FROM public.invoice_items it
      WHERE it.invoice_id = i.id
    ), '[]'::jsonb),
    'settings', (
      SELECT jsonb_build_object(
        'business_name',    s.business_name,
        'business_address', s.business_address,
        'tax_id',           s.tax_id,
        'logo_url',         s.logo_url,
        'signature_url',    s.signature_url,
        'payment_info',     s.payment_info,
        'legal_disclaimer', s.legal_disclaimer
      )
      FROM public.user_settings s
      WHERE s.user_id = i.user_id
    )
  )
  FROM public.invoices i
  WHERE p_token IS NOT NULL
    AND length(p_token) >= 32
    AND i.public_token = p_token
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_invoice(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_invoice(TEXT) TO anon, authenticated;
