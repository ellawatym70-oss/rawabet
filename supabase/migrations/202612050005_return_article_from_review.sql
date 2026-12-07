BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.return_article_from_review(
  actor_id uuid, target_article_id uuid, expected_version integer, review_comment text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF review_comment IS NULL OR char_length(btrim(review_comment)) NOT BETWEEN 5 AND 2000 THEN
    RETURN false;
  END IF;
  PERFORM 1 FROM public.profiles
  WHERE id = actor_id AND is_active AND role = 'editor_in_chief'
  FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;

  UPDATE public.articles
    SET status = 'changes_requested', version = version + 1
    WHERE id = target_article_id AND version = expected_version
      AND status = 'in_review' AND trashed_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public.review_notes (article_id, author_id, body)
    VALUES (target_article_id, actor_id, btrim(review_comment));
  INSERT INTO public.activity_log (actor_id, entity_type, entity_id, action, from_status, to_status)
    VALUES (actor_id, 'article', target_article_id, 'status_changed', 'in_review', 'changes_requested');
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.return_article_from_review(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.return_article_from_review(uuid, uuid, integer, text) TO service_role;

CREATE FUNCTION private.require_review_return()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'changes_requested' AND OLD.status <> 'changes_requested'
    AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    RAISE EXCEPTION 'Use the review decision workflow' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.require_review_return() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER articles_guard_review_return
  BEFORE UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION private.require_review_return();
COMMIT;
