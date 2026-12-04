-- Run in the development project's SQL Editor. Returns counts only.
WITH RECURSIVE live_articles AS (
  SELECT id, cover_media_id, content_json
  FROM public.articles
  WHERE status IN ('published', 'scheduled')
),
nodes (article_id, node) AS (
  SELECT id, content_json FROM live_articles
  UNION ALL
  SELECT nodes.article_id, child.value
  FROM nodes
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN jsonb_typeof(node -> 'content') = 'array'
         THEN node -> 'content' ELSE '[]'::jsonb END
  ) AS child(value)
)
SELECT
  (SELECT count(*) FROM public.media
   WHERE coalesce(alt_text, '') !~ '[^[:space:]]'
      OR coalesce(caption, '') !~ '[^[:space:]]'
      OR coalesce(credit, '') !~ '[^[:space:]]'
      OR coalesce(license, '') !~ '[^[:space:]]'
  ) AS media_missing_metadata,
  (SELECT count(*) FROM live_articles a
   LEFT JOIN public.media m ON m.id = a.cover_media_id
   WHERE a.cover_media_id IS NOT NULL
     AND coalesce(m.alt_text, '') !~ '[^[:space:]]'
  ) AS articles_missing_cover_alt,
  (SELECT count(DISTINCT article_id) FROM nodes
   WHERE node ->> 'type' IN ('image', 'editorialImage')
     AND (jsonb_typeof(node #> '{attrs,alt}') IS DISTINCT FROM 'string'
          OR coalesce(node #>> '{attrs,alt}', '') !~ '[^[:space:]]')
  ) AS articles_missing_inline_alt;
