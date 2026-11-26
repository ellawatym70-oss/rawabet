-- =============================================================================
-- Migration 0002: Arabic Normalization, Search RPC & Performance Indexes
-- Rawabet (روابط)
-- =============================================================================

-- 1. Immutable Arabic text normalizer (locked search_path)
--    Strips diacritics (tashkeel U+064B..U+065F, U+0670) and tatweel (U+0640),
--    normalizes أ/إ/آ -> ا, ى -> ي, ة -> ه, lowercases Latin text, and collapses whitespace.
CREATE OR REPLACE FUNCTION public.normalize_arabic(input text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean text;
BEGIN
  IF input IS NULL THEN
    RETURN '';
  END IF;

  -- Remove Arabic tashkeel (U+064B-U+065F, U+0670) and tatweel (U+0640)
  v_clean := regexp_replace(input, E'[\u064B-\u065F\u0670\u0640]+', '', 'g');

  -- Normalize Alef variants, Alef Maksura, and Teh Marbuta
  v_clean := translate(v_clean, 'أإآىة', 'ااايه');

  -- Lowercase Latin characters and collapse repeated whitespace
  v_clean := btrim(regexp_replace(lower(v_clean), '\s+', ' ', 'g'));

  RETURN v_clean;
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalize_arabic(text) TO anon, authenticated, service_role;

-- 2. Trigger to keep articles.search_text normalized automatically
CREATE OR REPLACE FUNCTION public.update_article_search_text()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.search_text := public.normalize_arabic(
    coalesce(NEW.title, '') || ' ' ||
    coalesce(NEW.subtitle, '') || ' ' ||
    coalesce(NEW.excerpt, '') || ' ' ||
    coalesce(NEW.content_text, '')
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.update_article_search_text() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER articles_03_search_text
  BEFORE INSERT OR UPDATE OF title, subtitle, excerpt, content_text ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_article_search_text();

-- 3. High-Value Partial, Composite & Trigram Search Indexes
CREATE INDEX IF NOT EXISTS articles_published_at_idx
  ON public.articles (published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS articles_published_type_at_idx
  ON public.articles (type, published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS articles_status_updated_at_idx
  ON public.articles (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS articles_search_text_trgm_idx
  ON public.articles USING gin (search_text extensions.gin_trgm_ops);

-- 4. Covering Indexes for ALL Foreign Keys & Editorial Lookups
CREATE INDEX IF NOT EXISTS profiles_avatar_media_id_idx
  ON public.profiles (avatar_media_id);

CREATE INDEX IF NOT EXISTS media_uploaded_by_idx
  ON public.media (uploaded_by);

CREATE INDEX IF NOT EXISTS articles_cover_media_id_idx
  ON public.articles (cover_media_id);

CREATE INDEX IF NOT EXISTS articles_facts_reviewed_by_idx
  ON public.articles (facts_reviewed_by);

CREATE INDEX IF NOT EXISTS articles_created_by_idx
  ON public.articles (created_by);

CREATE INDEX IF NOT EXISTS article_authors_user_id_idx
  ON public.article_authors (user_id);

CREATE INDEX IF NOT EXISTS article_axes_axis_id_idx
  ON public.article_axes (axis_id);

CREATE INDEX IF NOT EXISTS article_angles_angle_id_idx
  ON public.article_angles (angle_id);

CREATE INDEX IF NOT EXISTS article_tags_tag_id_idx
  ON public.article_tags (tag_id);

CREATE INDEX IF NOT EXISTS article_slug_redirects_article_id_idx
  ON public.article_slug_redirects (article_id);

CREATE INDEX IF NOT EXISTS collections_cover_media_id_idx
  ON public.collections (cover_media_id);

CREATE INDEX IF NOT EXISTS collections_created_by_idx
  ON public.collections (created_by);

CREATE INDEX IF NOT EXISTS collections_published_at_idx
  ON public.collections (published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS collection_items_article_id_idx
  ON public.collection_items (article_id);

CREATE INDEX IF NOT EXISTS sources_article_id_sort_idx
  ON public.sources (article_id, sort_order);

CREATE INDEX IF NOT EXISTS article_revisions_article_id_version_idx
  ON public.article_revisions (article_id, version DESC);

CREATE INDEX IF NOT EXISTS article_revisions_editor_id_idx
  ON public.article_revisions (editor_id);

CREATE INDEX IF NOT EXISTS review_notes_article_id_status_idx
  ON public.review_notes (article_id, status);

CREATE INDEX IF NOT EXISTS review_notes_author_id_idx
  ON public.review_notes (author_id);

CREATE INDEX IF NOT EXISTS review_notes_resolved_by_idx
  ON public.review_notes (resolved_by);

CREATE INDEX IF NOT EXISTS frontpage_slots_article_id_idx
  ON public.frontpage_slots (article_id);

CREATE INDEX IF NOT EXISTS frontpage_slots_collection_id_idx
  ON public.frontpage_slots (collection_id);

CREATE INDEX IF NOT EXISTS frontpage_slots_updated_by_idx
  ON public.frontpage_slots (updated_by);

CREATE INDEX IF NOT EXISTS activity_log_actor_id_idx
  ON public.activity_log (actor_id);

CREATE INDEX IF NOT EXISTS activity_log_entity_created_idx
  ON public.activity_log (entity_type, entity_id, created_at DESC);

CREATE INDEX IF NOT EXISTS activity_log_created_at_idx
  ON public.activity_log (created_at DESC);

CREATE INDEX IF NOT EXISTS site_settings_updated_by_idx
  ON public.site_settings (updated_by);

-- 5. Safe Lightweight Arabic Search RPC (SECURITY INVOKER; omits content_json/content_text)
CREATE OR REPLACE FUNCTION public.search_published_articles(
  search_query text,
  filter_type public.article_type DEFAULT NULL,
  filter_axis_slug text DEFAULT NULL,
  page_limit integer DEFAULT 12,
  page_offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  slug text,
  type public.article_type,
  title text,
  subtitle text,
  excerpt text,
  cover_media_id uuid,
  published_at timestamptz,
  reading_time_min integer,
  similarity_score real,
  total_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_norm text;
  v_like text;
  v_limit integer;
  v_offset integer;
BEGIN
  v_norm := public.normalize_arabic(search_query);
  v_like := '%' || replace(replace(replace(v_norm, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_limit := LEAST(GREATEST(COALESCE(page_limit, 12), 1), 50);
  v_offset := GREATEST(COALESCE(page_offset, 0), 0);

  RETURN QUERY
  SELECT
    a.id,
    a.slug,
    a.type,
    a.title,
    a.subtitle,
    a.excerpt,
    a.cover_media_id,
    a.published_at,
    a.reading_time_min,
    CASE
      WHEN v_norm = '' THEN 1.0::real
      ELSE GREATEST(
        extensions.word_similarity(v_norm, public.normalize_arabic(a.title)),
        extensions.word_similarity(v_norm, a.search_text)
      )::real
    END AS similarity_score,
    count(*) OVER () AS total_count
  FROM public.articles a
  WHERE a.status = 'published'
    AND (filter_type IS NULL OR a.type = filter_type)
    AND (
      filter_axis_slug IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.article_axes aa
        JOIN public.axes ax ON ax.id = aa.axis_id
        WHERE aa.article_id = a.id
          AND ax.slug = filter_axis_slug
      )
    )
    AND (
      v_norm = ''
      OR a.search_text LIKE v_like ESCAPE '\'
      OR v_norm OPERATOR(extensions.<%) a.search_text
    )
  ORDER BY
    CASE WHEN v_norm = '' THEN 0 ELSE 1 END,
    similarity_score DESC,
    a.published_at DESC NULLS LAST
  LIMIT v_limit
  OFFSET v_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.search_published_articles(text, public.article_type, text, integer, integer)
  TO anon, authenticated, service_role;
