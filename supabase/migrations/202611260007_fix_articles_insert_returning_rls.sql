-- =============================================================================
-- Migration 0007: Fix Articles INSERT ... RETURNING RLS Snapshot Evaluation
-- Evaluates created_by = (select auth.uid()) directly on the article tuple so
-- INSERT ... RETURNING * succeeds in the same statement without STABLE snapshot lag,
-- while delegating co-author lookup to private.is_article_coauthor().
-- =============================================================================

CREATE OR REPLACE FUNCTION private.is_article_coauthor(p_article_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.article_authors aa
    WHERE aa.article_id = p_article_id
      AND aa.user_id = (select auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION private.is_article_coauthor(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_article_coauthor(uuid) TO authenticated, service_role;

ALTER POLICY articles_auth_select ON public.articles
  USING (
    status = 'published'
    OR (
      (select public.is_active_editorial_user())
      AND (
        (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
        OR (select public.can_current_user_review_facts())
        OR created_by = (select auth.uid())
        OR (select private.is_article_coauthor(id))
      )
    )
  );

ALTER POLICY articles_auth_update ON public.articles
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.current_user_role()) = 'editor'
      AND status <> 'archived'
    )
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select public.is_active_editorial_user())
      AND status IN ('pitch', 'draft', 'changes_requested')
      AND (
        created_by = (select auth.uid())
        OR (select private.is_article_coauthor(id))
      )
    )
    OR (
      (select public.can_current_user_review_facts())
      AND status = 'in_review'
    )
  )
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.current_user_role()) = 'editor'
      AND status <> 'archived'
    )
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select public.is_active_editorial_user())
      AND status IN ('pitch', 'draft', 'changes_requested', 'in_review')
      AND (
        created_by = (select auth.uid())
        OR (select private.is_article_coauthor(id))
      )
    )
    OR (
      (select public.can_current_user_review_facts())
      AND status = 'in_review'
    )
  );
