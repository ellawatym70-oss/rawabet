-- =============================================================================
-- Migration 0005: Move SECURITY DEFINER RLS Helpers to Non-Exposed Private Schema
-- Resolves Supabase Security Advisor lint 0029 (authenticated_security_definer_function_executable)
-- while keeping public.* function signatures intact as SECURITY INVOKER wrappers.
-- =============================================================================

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = (select auth.uid())
    AND p.is_active = true;
$$;

CREATE OR REPLACE FUNCTION private.is_active_editorial_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (select auth.uid())
      AND p.is_active = true
      AND p.role IN ('admin', 'editor_in_chief', 'editor', 'writer', 'media_manager')
  );
$$;

CREATE OR REPLACE FUNCTION private.can_current_user_review_facts()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (select auth.uid())
      AND p.is_active = true
      AND (
        p.can_review_facts = true
        OR p.role IN ('admin', 'editor_in_chief', 'editor')
      )
  );
$$;

REVOKE ALL ON FUNCTION private.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_active_editorial_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_current_user_review_facts() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_active_editorial_user() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.can_current_user_review_facts() TO authenticated, service_role;

-- Switch public wrappers to SECURITY INVOKER so Security Advisor lint 0029 clears
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.current_user_role();
$$;

CREATE OR REPLACE FUNCTION public.is_active_editorial_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.is_active_editorial_user();
$$;

CREATE OR REPLACE FUNCTION public.can_current_user_review_facts()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT private.can_current_user_review_facts();
$$;
