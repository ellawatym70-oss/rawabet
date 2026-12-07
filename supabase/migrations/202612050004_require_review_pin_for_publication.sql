BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.read_review_pin_digest(actor_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT credential.pin_digest
  FROM private.review_pin_credentials AS credential
  JOIN public.profiles AS profile ON profile.id = credential.profile_id
  WHERE profile.id = actor_id AND profile.is_active AND profile.role = 'editor_in_chief';
$$;
REVOKE ALL ON FUNCTION public.read_review_pin_digest(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.read_review_pin_digest(uuid) TO service_role;

CREATE FUNCTION public.approve_article_publication(
  actor_id uuid, verified_digest text, article_id uuid, expected_version integer,
  target_status public.article_status, publish_at timestamptz
)
RETURNS TABLE (id uuid, status public.article_status, version integer, published_at timestamptz, scheduled_at timestamptz)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF target_status IS NULL OR target_status NOT IN ('published', 'scheduled')
    OR (target_status = 'scheduled' AND (publish_at IS NULL OR publish_at <= clock_timestamp())) THEN
    RETURN;
  END IF;

  PERFORM 1 FROM public.profiles AS profile
  JOIN private.review_pin_credentials AS credential ON credential.profile_id = profile.id
  WHERE profile.id = actor_id AND profile.is_active AND profile.role = 'editor_in_chief'
    AND credential.pin_digest = verified_digest
  FOR SHARE OF profile;
  IF NOT FOUND THEN RETURN; END IF;

  RETURN QUERY UPDATE public.articles AS article
    SET status = target_status,
        version = article.version + 1,
        scheduled_at = CASE WHEN target_status = 'scheduled' THEN publish_at END,
        published_at = CASE WHEN target_status = 'published'
          THEN coalesce(article.published_at, clock_timestamp()) ELSE article.published_at END
    WHERE article.id = article_id AND article.version = expected_version
      AND article.trashed_at IS NULL AND article.status <> 'archived'
    RETURNING article.id, article.status, article.version, article.published_at, article.scheduled_at;
END;
$$;
REVOKE ALL ON FUNCTION public.approve_article_publication(uuid, text, uuid, integer, public.article_status, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_article_publication(uuid, text, uuid, integer, public.article_status, timestamptz) TO service_role;

CREATE FUNCTION private.require_verified_publication()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN RETURN NEW; END IF;
  IF NEW.status IN ('published', 'scheduled') AND (
    OLD.status IS DISTINCT FROM NEW.status OR OLD.scheduled_at IS DISTINCT FROM NEW.scheduled_at
    OR OLD.published_at IS DISTINCT FROM NEW.published_at
  ) THEN
    RAISE EXCEPTION 'Publication must use the verified server workflow' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.require_verified_publication() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER articles_03_require_verified_publication
  BEFORE UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION private.require_verified_publication();
COMMIT;
