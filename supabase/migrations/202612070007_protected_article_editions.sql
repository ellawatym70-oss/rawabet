BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE private.article_editing_copies (
  draft_id uuid PRIMARY KEY REFERENCES public.articles(id) ON DELETE CASCADE,
  original_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  base_version integer NOT NULL,
  base_status public.article_status NOT NULL,
  applied_at timestamptz
);
CREATE UNIQUE INDEX article_one_editing_copy_idx ON private.article_editing_copies (original_id) WHERE applied_at IS NULL;
ALTER TABLE private.article_editing_copies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.article_editing_copies FROM PUBLIC, anon, authenticated;
GRANT SELECT ON private.article_editing_copies TO service_role;

CREATE OR REPLACE FUNCTION private.scheduled_copy_has_current_target(draft_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM private.article_editing_copies AS copy
    JOIN public.articles AS original ON original.id = copy.original_id
    WHERE copy.draft_id = scheduled_copy_has_current_target.draft_id
      AND (copy.applied_at IS NOT NULL OR original.trashed_at IS NOT NULL
        OR original.status NOT IN ('published','scheduled')
        OR NOT (original.version = copy.base_version OR
          (copy.base_status = 'scheduled' AND original.status = 'published' AND original.version = copy.base_version + 1)))
  );
$$;

CREATE FUNCTION public.open_article_editing_copy(target_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  original public.articles%ROWTYPE;
  draft uuid;
  actor uuid := auth.uid();
BEGIN
  IF private.current_user_role() IS NULL OR private.current_user_role() NOT IN ('admin','editor_in_chief','editor') THEN
    RETURN NULL;
  END IF;
  SELECT * INTO original FROM public.articles WHERE id = target_id
    AND status IN ('published','scheduled') AND trashed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT copy.draft_id INTO draft FROM private.article_editing_copies AS copy
    JOIN public.articles AS article ON article.id = copy.draft_id
    WHERE copy.original_id = target_id AND copy.applied_at IS NULL AND article.trashed_at IS NULL
      AND article.status <> 'archived';
  IF FOUND THEN RETURN draft; END IF;
  UPDATE private.article_editing_copies SET applied_at = clock_timestamp()
    WHERE original_id = target_id AND applied_at IS NULL;

  draft := gen_random_uuid();
  INSERT INTO public.articles (
    id, slug, type, kicker, title, subtitle, excerpt, content_json, content_text,
    cover_media_id, reading_time_min, seo_meta, type_data, created_by, is_demo
  ) VALUES (
    draft, 'revision-' || draft::text, original.type, original.kicker, original.title,
    original.subtitle, original.excerpt, original.content_json, original.content_text,
    original.cover_media_id, original.reading_time_min, original.seo_meta, original.type_data, actor, original.is_demo
  );
  INSERT INTO private.article_editing_copies (draft_id, original_id, base_version, base_status)
    VALUES (draft, target_id, original.version, original.status);
  INSERT INTO public.article_authors SELECT draft, user_id, author_role, sort_order FROM public.article_authors WHERE article_id = target_id;
  INSERT INTO public.article_axes SELECT draft, axis_id FROM public.article_axes WHERE article_id = target_id;
  INSERT INTO public.article_angles SELECT draft, angle_id FROM public.article_angles WHERE article_id = target_id;
  INSERT INTO public.article_tags SELECT draft, tag_id FROM public.article_tags WHERE article_id = target_id;
  INSERT INTO public.sources (article_id, kind, title, publisher, url, published_date, note, sort_order)
    SELECT draft, kind, title, publisher, url, published_date, note, sort_order FROM public.sources WHERE article_id = target_id;
  INSERT INTO public.activity_log(actor_id, entity_type, entity_id, action, metadata)
    VALUES(actor, 'article', target_id, 'editing_copy_created', jsonb_build_object('draft_id', draft));
  RETURN draft;
END;
$$;
REVOKE ALL ON FUNCTION public.open_article_editing_copy(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_article_editing_copy(uuid) TO authenticated;

CREATE FUNCTION private.guard_approved_article_content()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') AND OLD.status IN ('published','scheduled')
    AND (NEW.title, NEW.subtitle, NEW.kicker, NEW.excerpt, NEW.slug, NEW.type, NEW.content_json,
         NEW.content_text, NEW.cover_media_id, NEW.reading_time_min, NEW.seo_meta, NEW.type_data)
      IS DISTINCT FROM
        (OLD.title, OLD.subtitle, OLD.kicker, OLD.excerpt, OLD.slug, OLD.type, OLD.content_json,
         OLD.content_text, OLD.cover_media_id, OLD.reading_time_min, OLD.seo_meta, OLD.type_data) THEN
    RAISE EXCEPTION 'Approved content must be changed through an editing copy' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_approved_article_content() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER articles_guard_approved_content BEFORE UPDATE ON public.articles
FOR EACH ROW EXECUTE FUNCTION private.guard_approved_article_content();

CREATE FUNCTION private.guard_approved_article_relationships()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  affected uuid[];
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    affected := CASE TG_OP
      WHEN 'INSERT' THEN ARRAY[NEW.article_id]
      WHEN 'DELETE' THEN ARRAY[OLD.article_id]
      ELSE ARRAY[OLD.article_id, NEW.article_id]
    END;
    IF EXISTS (SELECT 1 FROM public.articles WHERE id = ANY(affected) AND status IN ('published','scheduled')) THEN
      RAISE EXCEPTION 'Approved article relationships must be changed through an editing copy' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_approved_article_relationships() FROM PUBLIC, anon, authenticated;
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['article_authors', 'article_axes', 'article_angles', 'article_tags', 'sources']
  LOOP
    EXECUTE format('CREATE TRIGGER guard_approved_article_relationships BEFORE INSERT OR UPDATE OR DELETE ON public.%I
      FOR EACH ROW EXECUTE FUNCTION private.guard_approved_article_relationships()', table_name);
  END LOOP;
END;
$$;

CREATE FUNCTION private.apply_approved_article_editing_copy()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  copy private.article_editing_copies%ROWTYPE;
BEGIN
  SELECT * INTO copy FROM private.article_editing_copies
    WHERE draft_id = NEW.id AND applied_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN NEW; END IF;
  UPDATE public.articles AS original
    SET title = NEW.title, subtitle = NEW.subtitle, kicker = NEW.kicker, excerpt = NEW.excerpt, type = NEW.type,
        content_json = NEW.content_json, content_text = NEW.content_text,
        cover_media_id = NEW.cover_media_id, reading_time_min = NEW.reading_time_min,
        seo_meta = NEW.seo_meta, type_data = NEW.type_data, facts_reviewed = NEW.facts_reviewed,
        facts_reviewed_by = NEW.facts_reviewed_by, facts_reviewed_at = NEW.facts_reviewed_at,
        status = 'published', scheduled_at = NULL,
        published_at = coalesce(original.published_at, statement_timestamp()), version = original.version + 1
    WHERE original.id = copy.original_id AND original.trashed_at IS NULL
      AND original.status IN ('published','scheduled')
      AND (original.version = copy.base_version OR
        (copy.base_status = 'scheduled' AND original.status = 'published' AND original.version = copy.base_version + 1));
  IF NOT FOUND THEN RAISE EXCEPTION 'Published edition changed before approval' USING ERRCODE = '40001'; END IF;

  DELETE FROM public.article_authors WHERE article_id = copy.original_id;
  INSERT INTO public.article_authors SELECT copy.original_id, user_id, author_role, sort_order FROM public.article_authors WHERE article_id = NEW.id;
  DELETE FROM public.article_axes WHERE article_id = copy.original_id;
  INSERT INTO public.article_axes SELECT copy.original_id, axis_id FROM public.article_axes WHERE article_id = NEW.id;
  DELETE FROM public.article_angles WHERE article_id = copy.original_id;
  INSERT INTO public.article_angles SELECT copy.original_id, angle_id FROM public.article_angles WHERE article_id = NEW.id;
  DELETE FROM public.article_tags WHERE article_id = copy.original_id;
  INSERT INTO public.article_tags SELECT copy.original_id, tag_id FROM public.article_tags WHERE article_id = NEW.id;
  DELETE FROM public.sources WHERE article_id = copy.original_id;
  INSERT INTO public.sources (article_id, kind, title, publisher, url, published_date, note, sort_order)
    SELECT copy.original_id, kind, title, publisher, url, published_date, note, sort_order FROM public.sources WHERE article_id = NEW.id;
  UPDATE private.article_editing_copies SET applied_at = statement_timestamp() WHERE draft_id = NEW.id;
  UPDATE public.articles SET status = 'archived', published_at = NULL, scheduled_at = NULL WHERE id = NEW.id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.apply_approved_article_editing_copy() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER articles_apply_approved_editing_copy AFTER UPDATE OF status ON public.articles
FOR EACH ROW WHEN (NEW.status = 'published' AND OLD.status <> 'published')
EXECUTE FUNCTION private.apply_approved_article_editing_copy();

CREATE FUNCTION public.get_original_article_for_copy(copy_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT original.slug FROM private.article_editing_copies AS copy
  JOIN public.articles AS original ON original.id = copy.original_id WHERE copy.draft_id = copy_id;
$$;
REVOKE ALL ON FUNCTION public.get_original_article_for_copy(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_original_article_for_copy(uuid) TO service_role;
COMMIT;
