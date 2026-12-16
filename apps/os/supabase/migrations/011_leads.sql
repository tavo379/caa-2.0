-- =============================================================================
-- CACAO OS - LEADS (messages from the website contact form)
-- Run this migration in the Supabase SQL Editor.
--
-- The website posts to apps/os /api/leads, which calls submit_lead() as the
-- anon role. Anonymous callers never read or write the table directly: the
-- function is the only door, and it validates and rate-limits what comes in.
--
-- Until this file is run, /api/leads still emails the lead to the studio; it
-- just cannot store it.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT,
  service TEXT,
  budget TEXT,
  timeline TEXT,
  message TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'es' CHECK (lang IN ('es', 'en')),
  source_url TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'converted', 'archived')),
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_leads_user_id ON public.leads(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON public.leads(status);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- No INSERT policy on purpose: rows are created only through submit_lead().
CREATE POLICY "Users can view own leads"
  ON public.leads FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own leads"
  ON public.leads FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own leads"
  ON public.leads FOR DELETE
  USING (auth.uid() = user_id);

-- =============================================================================
-- FUNCTION: submit_lead
-- Stores one contact-form message for the owner of this single-user app.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.submit_lead(
  p_name TEXT,
  p_email TEXT,
  p_message TEXT,
  p_company TEXT DEFAULT NULL,
  p_service TEXT DEFAULT NULL,
  p_budget TEXT DEFAULT NULL,
  p_timeline TEXT DEFAULT NULL,
  p_lang TEXT DEFAULT 'es',
  p_source_url TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner UUID;
  v_id UUID;
  v_email TEXT := lower(trim(p_email));
BEGIN
  IF p_name IS NULL OR length(trim(p_name)) = 0 OR length(p_name) > 200 THEN
    RAISE EXCEPTION 'invalid_name';
  END IF;
  IF v_email IS NULL OR length(v_email) > 320 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'invalid_email';
  END IF;
  IF p_message IS NULL OR length(trim(p_message)) = 0 OR length(p_message) > 5000 THEN
    RAISE EXCEPTION 'invalid_message';
  END IF;

  -- Rate limits: per sender and for the whole form.
  IF (SELECT count(*) FROM public.leads
      WHERE email = v_email AND created_at > NOW() - INTERVAL '10 minutes') >= 3 THEN
    RAISE EXCEPTION 'rate_limited';
  END IF;
  IF (SELECT count(*) FROM public.leads
      WHERE created_at > NOW() - INTERVAL '1 hour') >= 40 THEN
    RAISE EXCEPTION 'rate_limited';
  END IF;

  -- Single-user app: every lead belongs to the first (only) account.
  SELECT id INTO v_owner FROM auth.users ORDER BY created_at ASC LIMIT 1;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'no_owner';
  END IF;

  INSERT INTO public.leads (
    name, email, company, service, budget, timeline, message, lang, source_url, user_id
  ) VALUES (
    trim(p_name),
    v_email,
    NULLIF(left(trim(COALESCE(p_company, '')), 200), ''),
    NULLIF(left(trim(COALESCE(p_service, '')), 200), ''),
    NULLIF(left(trim(COALESCE(p_budget, '')), 100), ''),
    NULLIF(left(trim(COALESCE(p_timeline, '')), 100), ''),
    trim(p_message),
    CASE WHEN p_lang = 'en' THEN 'en' ELSE 'es' END,
    NULLIF(left(COALESCE(p_source_url, ''), 500), ''),
    v_owner
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_lead(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_lead(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
