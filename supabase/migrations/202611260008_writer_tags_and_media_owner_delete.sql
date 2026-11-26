-- =============================================================================
-- Migration 0008: Allow Uploaders to Delete Unused Own Media & Writers to Add Tags
-- Aligns public.media DELETE policy with storage.objects DELETE policy and
-- allows writers to insert new tag rows when tagging their own article drafts.
-- =============================================================================

ALTER POLICY media_editorial_delete ON public.media
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'media_manager')
    OR (
      (select public.is_active_editorial_user())
      AND uploaded_by = (select auth.uid())
    )
  );

ALTER POLICY tags_editorial_insert ON public.tags
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor', 'writer')
  );
