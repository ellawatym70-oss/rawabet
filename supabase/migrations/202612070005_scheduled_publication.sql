BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE private.approved_publication_schedule (
  article_id uuid PRIMARY KEY REFERENCES public.articles(id) ON DELETE CASCADE,
  approved_version integer NOT NULL,
  due_at timestamptz NOT NULL
);
CREATE INDEX approved_publication_schedule_due_idx ON private.approved_publication_schedule (due_at, article_id);
ALTER TABLE private.approved_publication_schedule ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.approved_publication_schedule FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON private.approved_publication_schedule TO service_role;

CREATE FUNCTION private.track_approved_publication_schedule()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF OLD.status = 'scheduled' AND NEW.status <> 'scheduled' THEN
    DELETE FROM private.approved_publication_schedule WHERE article_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.track_approved_publication_schedule() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER articles_track_approved_schedule
AFTER UPDATE OF status, scheduled_at ON public.articles
FOR EACH ROW EXECUTE FUNCTION private.track_approved_publication_schedule();

CREATE FUNCTION private.scheduled_copy_has_current_target(draft_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT true $$;
REVOKE ALL ON FUNCTION private.scheduled_copy_has_current_target(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.scheduled_copy_has_current_target(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.approve_article_publication(
  actor_id uuid, verified_digest text, article_id uuid, expected_version integer,
  target_status public.article_status, publish_at timestamptz
)
RETURNS TABLE (id uuid, status public.article_status, version integer, published_at timestamptz, scheduled_at timestamptz)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF target_status IS NULL OR target_status NOT IN ('published', 'scheduled')
    OR (target_status = 'scheduled' AND (publish_at IS NULL OR publish_at <= clock_timestamp())) THEN
    RETURN;
  END IF;
  PERFORM 1 FROM public.profiles AS profile
  JOIN private.review_pin_credentials AS credential ON credential.profile_id = profile.id
  WHERE profile.id = actor_id AND profile.is_active AND profile.role = 'editor_in_chief'
    AND credential.pin_digest = verified_digest FOR SHARE OF profile;
  IF NOT FOUND THEN RETURN; END IF;

  RETURN QUERY WITH approved AS (
    UPDATE public.articles AS article
    SET status = target_status, version = article.version + 1,
        scheduled_at = CASE WHEN target_status = 'scheduled' THEN publish_at END,
        published_at = CASE WHEN target_status = 'published'
          THEN coalesce(article.published_at, clock_timestamp()) ELSE article.published_at END
    WHERE article.id = approve_article_publication.article_id AND article.version = expected_version
      AND article.trashed_at IS NULL AND article.status <> 'archived'
    RETURNING article.id, article.status, article.version, article.published_at, article.scheduled_at
  ), queued AS (
    INSERT INTO private.approved_publication_schedule (article_id, approved_version, due_at)
    SELECT approved.id, approved.version, approved.scheduled_at FROM approved WHERE approved.status = 'scheduled'
    ON CONFLICT ON CONSTRAINT approved_publication_schedule_pkey DO UPDATE
      SET approved_version = EXCLUDED.approved_version, due_at = EXCLUDED.due_at
  )
  SELECT approved.id, approved.status, approved.version, approved.published_at, approved.scheduled_at FROM approved;
END;
$$;

CREATE FUNCTION public.publish_due_approved_articles()
RETURNS TABLE (article_id uuid, article_slug text, section_slugs text[])
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  WITH due AS (
    SELECT article.id
    FROM private.approved_publication_schedule AS schedule
    JOIN public.articles AS article ON article.id = schedule.article_id
    WHERE schedule.due_at <= statement_timestamp()
      AND article.status = 'scheduled' AND article.scheduled_at = schedule.due_at
      AND article.version = schedule.approved_version AND article.trashed_at IS NULL
      AND private.scheduled_copy_has_current_target(article.id)
    ORDER BY schedule.due_at, schedule.article_id
    LIMIT 50
    FOR UPDATE OF article SKIP LOCKED
  ), published AS (
    UPDATE public.articles AS article
    SET status = 'published', published_at = statement_timestamp(),
        scheduled_at = NULL, version = article.version + 1
    FROM due WHERE article.id = due.id
    RETURNING article.id, article.slug
  ), recorded AS (
    INSERT INTO public.activity_log (entity_type, entity_id, action, from_status, to_status, metadata)
    SELECT 'article', id, 'published', 'scheduled', 'published', '{"trigger":"schedule"}'::jsonb FROM published
  )
  SELECT p.id, p.slug, ARRAY(
    SELECT axis.slug FROM public.article_axes AS link
    JOIN public.axes AS axis ON link.axis_id = axis.id WHERE link.article_id = p.id
  ) FROM published AS p;
$$;
REVOKE ALL ON FUNCTION public.publish_due_approved_articles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_due_approved_articles() TO service_role;
COMMIT;
