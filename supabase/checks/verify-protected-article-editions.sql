BEGIN;
SELECT set_config('rawabet.test.editions.chief', gen_random_uuid()::text, true),
       set_config('rawabet.test.editions.original', gen_random_uuid()::text, true);

INSERT INTO auth.users (id) VALUES (current_setting('rawabet.test.editions.chief')::uuid);
UPDATE public.profiles SET role = 'editor_in_chief', is_active = true
WHERE id = current_setting('rawabet.test.editions.chief')::uuid;
INSERT INTO public.articles (id, slug, title, status, created_by)
VALUES (current_setting('rawabet.test.editions.original')::uuid, 'stable-edition',
  'Approved title', 'published', current_setting('rawabet.test.editions.chief')::uuid);
INSERT INTO public.sources (article_id, title) VALUES (current_setting('rawabet.test.editions.original')::uuid, 'Original source');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', current_setting('rawabet.test.editions.chief'), true);
DO $$
DECLARE
  source uuid := current_setting('rawabet.test.editions.original')::uuid;
  draft uuid;
BEGIN
  BEGIN
    UPDATE public.articles SET title = 'Direct update' WHERE id = source;
    RAISE EXCEPTION 'Published article edits must require a copy';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.sources SET title = 'Direct update' WHERE article_id = source;
    RAISE EXCEPTION 'Published sources must require a copy';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  draft := public.open_article_editing_copy(source);
  IF draft IS NULL OR draft IS DISTINCT FROM public.open_article_editing_copy(source) THEN
    RAISE EXCEPTION 'Opening editing twice must return the existing copy';
  END IF;
  PERFORM set_config('rawabet.test.editions.draft', draft::text, true);
  UPDATE public.articles SET title = 'Reviewed title' WHERE id = draft;
  UPDATE public.sources SET title = 'Reviewed source' WHERE article_id = draft;
  IF (SELECT title FROM public.articles WHERE id = source) <> 'Approved title'
    OR (SELECT title FROM public.sources WHERE article_id = source) <> 'Original source' THEN
    RAISE EXCEPTION 'Unapproved changes reached the public edition';
  END IF;
END $$;

RESET ROLE;
DO $$
DECLARE
  chief uuid := current_setting('rawabet.test.editions.chief')::uuid;
  source uuid := current_setting('rawabet.test.editions.original')::uuid;
  draft uuid := current_setting('rawabet.test.editions.draft')::uuid;
  pin text := repeat('a',32) || ':' || repeat('b',64);
  current_version integer;
BEGIN
  PERFORM public.initialize_review_pin(chief, pin);
  SELECT version INTO current_version FROM public.articles WHERE id = draft;
  IF NOT EXISTS (SELECT 1 FROM public.approve_article_publication(chief, pin, draft, current_version, 'published', NULL)) THEN
    RAISE EXCEPTION 'Approved edition must be promoted';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.articles WHERE id = source AND title = 'Reviewed title' AND slug = 'stable-edition'
    AND status = 'published') OR NOT EXISTS (
    SELECT 1 FROM public.sources WHERE article_id = source AND title = 'Reviewed source'
  ) THEN RAISE EXCEPTION 'Promotion must retain the article ID and slug and update its sources'; END IF;
  IF (SELECT status FROM public.articles WHERE id = draft) <> 'archived' THEN
    RAISE EXCEPTION 'A promoted copy must not create a second public URL';
  END IF;
END $$;
ROLLBACK;
SELECT true AS protected_article_editions_checks_passed;
