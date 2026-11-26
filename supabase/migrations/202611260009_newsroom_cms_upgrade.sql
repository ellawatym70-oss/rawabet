-- =============================================================================
-- Migration 0009: Newsroom CMS Upgrade (Kicker, Demo Flag, Writer Delete RLS, Angle Search)
-- Rawabet (روابط) — Task #06.5
-- =============================================================================

-- 1. Add kicker & is_demo columns safely
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS kicker text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE public.collections
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE public.media
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- 2. Partial index for rapid demo identification & purge
CREATE INDEX IF NOT EXISTS idx_articles_is_demo
  ON public.articles (is_demo)
  WHERE is_demo = true;

-- 3. Include kicker inside Arabic normalized search_text trigger
CREATE OR REPLACE FUNCTION public.update_article_search_text()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.search_text := public.normalize_arabic(
    coalesce(NEW.kicker, '') || ' ' ||
    coalesce(NEW.title, '') || ' ' ||
    coalesce(NEW.subtitle, '') || ' ' ||
    coalesce(NEW.excerpt, '') || ' ' ||
    coalesce(NEW.content_text, '')
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER articles_03_search_text
  BEFORE INSERT OR UPDATE OF kicker, title, subtitle, excerpt, content_text ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_article_search_text();

-- 4. Enforce exact DELETE RLS policy on public.articles:
--    - admin / editor_in_chief: any article
--    - writer: own pitch or draft ONLY
--    - editor / media_manager: denied
ALTER POLICY articles_auth_delete ON public.articles
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select public.is_active_editorial_user())
      AND created_by = (select auth.uid())
      AND status IN ('pitch', 'draft')
    )
  );

-- 5. Unambiguous 6-parameter search_published_articles overload returning kicker + optional filter_angle_slug
--    (keeps 5-arg signature backwards-compatible with zero destructive DROP)
CREATE OR REPLACE FUNCTION public.search_published_articles(
  search_query text,
  filter_type public.article_type,
  filter_axis_slug text,
  page_limit integer,
  page_offset integer,
  filter_angle_slug text
)
RETURNS TABLE (
  id uuid,
  slug text,
  type public.article_type,
  kicker text,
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
    a.kicker,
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
      filter_angle_slug IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.article_angles aang
        JOIN public.angles ang ON ang.id = aang.angle_id
        WHERE aang.article_id = a.id
          AND ang.slug = filter_angle_slug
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

GRANT EXECUTE ON FUNCTION public.search_published_articles(text, public.article_type, text, integer, integer, text)
  TO anon, authenticated, service_role;
