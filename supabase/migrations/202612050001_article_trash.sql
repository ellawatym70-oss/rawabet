BEGIN;

ALTER TABLE public.articles ADD COLUMN trashed_at timestamptz,
  ADD COLUMN trashed_from_status public.article_status;
ALTER TABLE public.articles ADD CONSTRAINT articles_trashed_status_check
  CHECK ((trashed_at IS NULL AND trashed_from_status IS NULL)
    OR (trashed_at IS NOT NULL AND trashed_from_status IS NOT NULL AND status = 'archived' AND scheduled_at IS NULL));
CREATE INDEX articles_trashed_at_idx ON public.articles (trashed_at, id)
  WHERE trashed_at IS NOT NULL;

-- Exclude trash from existing article queries and all policies that join them.
CREATE POLICY articles_hide_trash ON public.articles AS RESTRICTIVE
  FOR SELECT TO anon, authenticated USING (trashed_at IS NULL);
CREATE POLICY articles_insert_outside_trash ON public.articles AS RESTRICTIVE
  FOR INSERT TO authenticated WITH CHECK (trashed_at IS NULL);
CREATE POLICY articles_update_outside_trash ON public.articles AS RESTRICTIVE
  FOR UPDATE TO authenticated USING (trashed_at IS NULL) WITH CHECK (trashed_at IS NULL);
-- The separate, explicit demo cleanup can still purge active demo fixtures.
CREATE POLICY articles_delete_demo_only ON public.articles AS RESTRICTIVE
  FOR DELETE TO authenticated USING (is_demo AND trashed_at IS NULL
    AND (select private.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE FUNCTION private.move_articles_to_trash(article_ids uuid[])
RETURNS TABLE (article_slug text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();
  actor_role public.user_role := private.current_user_role();
  moved_at timestamptz;
  requested_count integer;
  authorized_count integer := 0;
  target record;
BEGIN
  IF actor_role IS NULL OR actor_role NOT IN ('admin', 'editor_in_chief', 'writer') THEN
    RAISE EXCEPTION 'Article trash is not available for this role' USING ERRCODE = '42501';
  END IF;
  IF coalesce(cardinality(article_ids), 0) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Select between 1 and 100 articles' USING ERRCODE = '22023';
  END IF;

  SELECT count(DISTINCT requested.id) INTO requested_count FROM unnest(article_ids) AS requested(id);
  FOR target IN
    SELECT a.id, a.slug, a.status, a.created_by FROM public.articles a
    WHERE a.id = ANY(article_ids) AND a.trashed_at IS NULL
    ORDER BY a.id FOR UPDATE
  LOOP
    IF actor_role = 'writer' AND (target.created_by <> actor OR target.status NOT IN ('pitch', 'draft')) THEN
      RAISE EXCEPTION 'An article cannot be moved to trash by this user' USING ERRCODE = '42501';
    END IF;
    authorized_count := authorized_count + 1;
    INSERT INTO public.activity_log (actor_id, entity_type, entity_id, action, from_status, to_status)
    VALUES (actor, 'article', target.id, 'trashed', target.status, 'archived');
  END LOOP;
  IF requested_count = 0 OR authorized_count <> requested_count THEN
    RAISE EXCEPTION 'One or more articles are unavailable' USING ERRCODE = '42501';
  END IF;

  moved_at := clock_timestamp();
  UPDATE public.frontpage_slots SET article_id = NULL WHERE article_id = ANY(article_ids);
  RETURN QUERY UPDATE public.articles AS a
    SET trashed_at = moved_at, trashed_from_status = a.status, status = 'archived',
      scheduled_at = NULL, version = a.version + 1
    WHERE a.id = ANY(article_ids) RETURNING a.slug;
END;
$$;

CREATE FUNCTION private.list_article_trash(page_offset integer)
RETURNS TABLE (id uuid, title text, trashed_at timestamptz, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT a.id, a.title, a.trashed_at, a.trashed_at + interval '720 hours'
  FROM public.articles a
  WHERE a.trashed_at > statement_timestamp() - interval '720 hours'
    AND ((select private.current_user_role()) IN ('admin', 'editor_in_chief')
      OR ((select private.current_user_role()) = 'writer' AND a.created_by = (select auth.uid())
        AND a.trashed_from_status IN ('pitch', 'draft')))
  ORDER BY a.trashed_at DESC, a.id DESC
  LIMIT 31 OFFSET greatest(0, page_offset);
$$;

CREATE FUNCTION private.restore_trashed_article(article_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  actor uuid := auth.uid();
  actor_role public.user_role := private.current_user_role();
  target public.articles%ROWTYPE;
BEGIN
  IF actor_role IS NULL OR actor_role NOT IN ('admin', 'editor_in_chief', 'writer') THEN
    RETURN false;
  END IF;
  SELECT a.* INTO target FROM public.articles a
  WHERE a.id = restore_trashed_article.article_id AND a.trashed_at IS NOT NULL
    AND (actor_role IN ('admin', 'editor_in_chief')
      OR (a.created_by = actor AND a.trashed_from_status IN ('pitch', 'draft')))
  FOR UPDATE;
  IF NOT FOUND OR target.trashed_at <= clock_timestamp() - interval '720 hours' THEN
    RETURN false;
  END IF;

  UPDATE public.articles AS a SET trashed_at = NULL, trashed_from_status = NULL, status = 'draft', scheduled_at = NULL,
    published_at = NULL, version = a.version + 1 WHERE a.id = target.id;
  INSERT INTO public.activity_log (actor_id, entity_type, entity_id, action, from_status, to_status)
  VALUES (actor, 'article', target.id, 'restored', 'archived', 'draft');
  RETURN true;
END;
$$;

CREATE FUNCTION public.move_articles_to_trash(article_ids uuid[])
RETURNS TABLE (article_slug text) LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT * FROM private.move_articles_to_trash(article_ids); $$;

CREATE FUNCTION public.list_article_trash(page_offset integer)
RETURNS TABLE (id uuid, title text, trashed_at timestamptz, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$ SELECT * FROM private.list_article_trash(page_offset); $$;

CREATE FUNCTION public.restore_trashed_article(article_id uuid)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.restore_trashed_article(article_id); $$;

-- The demo cleanup must still see references from articles hidden by trash RLS.
CREATE FUNCTION private.article_trash_has_media(media_ids uuid[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (select private.current_user_role()) IN ('admin', 'editor_in_chief') AND EXISTS (
    SELECT 1 FROM public.articles a
    WHERE a.trashed_at > statement_timestamp() - interval '720 hours'
      AND a.cover_media_id = ANY(media_ids)
  );
$$;

CREATE FUNCTION public.article_trash_has_media(media_ids uuid[])
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$ SELECT private.article_trash_has_media(media_ids); $$;

REVOKE ALL ON FUNCTION private.move_articles_to_trash(uuid[]), private.list_article_trash(integer),
  private.restore_trashed_article(uuid), public.move_articles_to_trash(uuid[]),
  public.list_article_trash(integer), public.restore_trashed_article(uuid),
  private.article_trash_has_media(uuid[]), public.article_trash_has_media(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.move_articles_to_trash(uuid[]), private.list_article_trash(integer),
  private.restore_trashed_article(uuid), public.move_articles_to_trash(uuid[]),
  public.list_article_trash(integer), public.restore_trashed_article(uuid),
  private.article_trash_has_media(uuid[]), public.article_trash_has_media(uuid[]) TO authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('rawabet-purge-expired-article-trash', '*/15 * * * *', $job$
  DELETE FROM public.articles AS a
  WHERE a.trashed_at <= statement_timestamp() - interval '720 hours';
$job$);

COMMIT;
