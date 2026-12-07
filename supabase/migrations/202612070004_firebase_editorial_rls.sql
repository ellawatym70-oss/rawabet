BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION private.editorial_request_has_valid_identity()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN coalesce(auth.jwt()->>'iss', '') LIKE 'https://securetoken.google.com/%' THEN EXISTS (
      SELECT 1 FROM private.firebase_editorial_identities AS identity
      JOIN private.firebase_editorial_sessions AS session ON session.profile_id = identity.profile_id
      JOIN public.profiles AS profile ON profile.id = identity.profile_id
      WHERE identity.profile_id = auth.uid()
        AND identity.firebase_issuer = auth.jwt()->>'iss'
        AND auth.jwt()->>'rawabet_studio_access' = 'true'
        AND session.proof_digest = auth.jwt()->>'rawabet_session'
        AND session.last_activity_at > statement_timestamp() - interval '60 minutes'
        AND profile.is_active
    )
    ELSE NOT EXISTS (
      SELECT 1 FROM private.firebase_editorial_identities AS identity
      WHERE identity.profile_id = auth.uid() AND NOT identity.allow_legacy_login
    )
  END;
$$;
REVOKE ALL ON FUNCTION private.editorial_request_has_valid_identity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.editorial_request_has_valid_identity() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS public.user_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT role FROM public.profiles
  WHERE id = auth.uid() AND is_active AND (SELECT private.editorial_request_has_valid_identity());
$$;

CREATE OR REPLACE FUNCTION private.is_active_editorial_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (SELECT private.current_user_role()) IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION private.can_current_user_review_facts()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active
      AND (can_review_facts OR role IN ('admin', 'editor_in_chief', 'editor'))
      AND (SELECT private.editorial_request_has_valid_identity())
  );
$$;

-- Preserve all existing permissive ownership and role policies, adding a session requirement.
DO $$
DECLARE
  item record;
BEGIN
  FOR item IN
    SELECT n.nspname AS schema_name, c.relname AS table_name
    FROM pg_catalog.pg_class AS c
    JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
    WHERE c.relrowsecurity AND (
      (n.nspname = 'public' AND c.relname IN (
        'profiles', 'articles', 'article_authors', 'article_axes', 'article_angles',
        'article_tags', 'sources', 'review_notes', 'article_revisions', 'media',
        'frontpage_slots', 'collections', 'collection_items', 'axes', 'angles',
        'tags', 'site_settings', 'activity_log', 'article_slug_redirects'
      )) OR (n.nspname = 'storage' AND c.relname = 'objects')
    )
  LOOP
    EXECUTE format('CREATE POLICY firebase_editorial_session ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated
      USING ((SELECT private.editorial_request_has_valid_identity()))
      WITH CHECK ((SELECT private.editorial_request_has_valid_identity()))',
      item.schema_name, item.table_name);
  END LOOP;
END;
$$;
COMMIT;
