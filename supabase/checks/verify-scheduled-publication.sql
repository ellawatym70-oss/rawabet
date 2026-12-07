BEGIN;
DO $$
DECLARE
  chief uuid := gen_random_uuid();
  approved_id uuid := gen_random_uuid();
  legacy_id uuid := gen_random_uuid();
  changed_id uuid := gen_random_uuid();
  pin text := repeat('a',32) || ':' || repeat('b',64);
  future_time timestamptz := clock_timestamp() + interval '1 hour';
  past_time timestamptz := clock_timestamp() - interval '1 hour';
BEGIN
  INSERT INTO auth.users (id) VALUES (chief);
  UPDATE public.profiles SET role = 'editor_in_chief', is_active = true WHERE id = chief;
  PERFORM public.initialize_review_pin(chief, pin);
  INSERT INTO public.articles (id, title, slug, created_by, status)
  VALUES (approved_id, 'Scheduled fixture', 'due-' || approved_id::text, chief, 'draft'),
         (legacy_id, 'Legacy fixture', 'legacy-' || legacy_id::text, chief, 'draft'),
         (changed_id, 'Changed fixture', 'changed-' || changed_id::text, chief, 'draft');

  IF (SELECT count(*) FROM public.approve_article_publication(chief, pin, approved_id, 1, 'scheduled', future_time)) <> 1
    OR (SELECT count(*) FROM public.approve_article_publication(chief, pin, changed_id, 1, 'scheduled', future_time)) <> 1 THEN
    RAISE EXCEPTION 'Eligible publication must be schedulable';
  END IF;
  IF EXISTS (SELECT 1 FROM public.publish_due_approved_articles()) THEN
    RAISE EXCEPTION 'Scheduled fixture was published early';
  END IF;

  UPDATE public.articles SET status = 'scheduled', scheduled_at = past_time
    WHERE id IN (approved_id, legacy_id, changed_id);
  UPDATE private.approved_publication_schedule AS schedule SET due_at = past_time, approved_version = article.version
    FROM public.articles AS article WHERE schedule.article_id = article.id;
  UPDATE public.articles SET title = 'Changed after approval' WHERE id = changed_id;
  IF (SELECT count(*) FROM public.publish_due_approved_articles() WHERE article_id = approved_id) <> 1 THEN
    RAISE EXCEPTION 'The due approved article must publish';
  END IF;
  IF EXISTS (SELECT 1 FROM public.publish_due_approved_articles())
    OR EXISTS (SELECT 1 FROM public.articles WHERE id IN (legacy_id, changed_id) AND status = 'published') THEN
    RAISE EXCEPTION 'Stale schedules or duplicate executions must not publish';
  END IF;
END $$;
ROLLBACK;
SELECT true AS scheduled_publication_checks_passed;
