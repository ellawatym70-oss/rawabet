-- Run in a dedicated test project after the article trash migration.
-- Creates only isolated fixtures, rolls them back, and returns a status row.
BEGIN;

SELECT set_config('rawabet.test.trash.writer', gen_random_uuid()::text, true),
       set_config('rawabet.test.trash.admin', gen_random_uuid()::text, true),
       set_config('rawabet.test.trash.draft', gen_random_uuid()::text, true),
       set_config('rawabet.test.trash.public', gen_random_uuid()::text, true);

INSERT INTO auth.users (id)
VALUES (current_setting('rawabet.test.trash.writer')::uuid),
       (current_setting('rawabet.test.trash.admin')::uuid);
UPDATE public.profiles SET is_active = true, role = 'writer'
WHERE id = current_setting('rawabet.test.trash.writer')::uuid;
UPDATE public.profiles SET is_active = true, role = 'admin'
WHERE id = current_setting('rawabet.test.trash.admin')::uuid;

INSERT INTO public.articles (id, title, slug, created_by, status, content_json)
SELECT fixture.id, 'Article trash rollback fixture', 'trash-check-' || fixture.id::text,
       current_setting('rawabet.test.trash.writer')::uuid, fixture.status,
       '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
FROM (VALUES (current_setting('rawabet.test.trash.draft')::uuid, 'draft'::public.article_status),
             (current_setting('rawabet.test.trash.public')::uuid, 'published'::public.article_status)) AS fixture(id, status);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', current_setting('rawabet.test.trash.writer'), true);
DO $$
DECLARE
  draft_id uuid := current_setting('rawabet.test.trash.draft')::uuid;
  published_id uuid := current_setting('rawabet.test.trash.public')::uuid;
BEGIN
  BEGIN
    PERFORM public.move_articles_to_trash(ARRAY[draft_id, published_id]);
    RAISE EXCEPTION 'Mixed-permission bulk deletion should fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF NOT EXISTS (SELECT 1 FROM public.articles WHERE id = draft_id) THEN
    RAISE EXCEPTION 'Rejected bulk operation must leave the eligible draft intact';
  END IF;
  IF (SELECT count(*) FROM public.move_articles_to_trash(ARRAY[draft_id])) <> 1 THEN
    RAISE EXCEPTION 'Writer must be able to move their own draft to trash';
  END IF;
  IF EXISTS (SELECT 1 FROM public.articles WHERE id = draft_id) THEN
    RAISE EXCEPTION 'Writer-owned draft must move out of the ordinary list';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.list_article_trash(0) AS t
      WHERE t.id = draft_id AND t.expires_at - t.trashed_at = interval '720 hours') THEN
    RAISE EXCEPTION 'Writer must see the exact retention deadline';
  END IF;
  IF NOT public.restore_trashed_article(draft_id) THEN
    RAISE EXCEPTION 'Writer must be able to restore their own draft';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.articles WHERE id = draft_id AND status = 'draft' AND version = 3) THEN
    RAISE EXCEPTION 'Restore must return the article to draft at the next version';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', current_setting('rawabet.test.trash.admin'), true);
DO $$
DECLARE published_id uuid := current_setting('rawabet.test.trash.public')::uuid;
BEGIN
  DELETE FROM public.articles WHERE id = published_id;
  IF NOT EXISTS (SELECT 1 FROM public.articles WHERE id = published_id) THEN
    RAISE EXCEPTION 'Ordinary articles must be protected from direct hard delete';
  END IF;
  IF (SELECT count(*) FROM public.move_articles_to_trash(ARRAY[published_id])) <> 1 THEN
    RAISE EXCEPTION 'Admin must be able to move published content to trash';
  END IF;
END $$;

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.articles WHERE id = current_setting('rawabet.test.trash.public')::uuid)
    OR has_function_privilege('anon', 'public.list_article_trash(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous users must not see trash';
  END IF;
END $$;

RESET ROLE;
UPDATE public.articles SET trashed_at = statement_timestamp() - interval '720 hours'
WHERE id = current_setting('rawabet.test.trash.public')::uuid;
SET LOCAL ROLE authenticated;
DO $$
DECLARE published_id uuid := current_setting('rawabet.test.trash.public')::uuid;
BEGIN
  IF public.restore_trashed_article(published_id)
    OR EXISTS (SELECT 1 FROM public.list_article_trash(0) WHERE id = published_id) THEN
    RAISE EXCEPTION 'Expired articles must not be listed or restored';
  END IF;
END $$;

RESET ROLE;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'rawabet-purge-expired-article-trash' AND active) THEN
    RAISE EXCEPTION 'Article trash cron job is missing or disabled';
  END IF;
  -- Exercise the cleanup filter on this fixture only.
  DELETE FROM public.articles WHERE id = current_setting('rawabet.test.trash.public')::uuid
    AND trashed_at <= statement_timestamp() - interval '720 hours';
  IF NOT FOUND THEN RAISE EXCEPTION 'Expired fixture should be eligible for purge'; END IF;
END $$;
ROLLBACK;
SELECT true AS article_trash_checks_passed;
