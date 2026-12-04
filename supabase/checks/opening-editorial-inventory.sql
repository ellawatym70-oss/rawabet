-- Read-only. Reports counts only, one row per opening format in the PRD.
WITH formats (format, position) AS (
  VALUES ('investigation'::public.article_type, 1),
         ('interview'::public.article_type, 2),
         ('story'::public.article_type, 3)
),
candidates AS (
  SELECT a.id, a.type, a.status, a.facts_reviewed, a.title, a.excerpt,
         a.content_text, a.type_data, a.cover_media_id,
         m.alt_text AS cover_alt, m.credit AS cover_credit, m.license AS cover_license,
         EXISTS (SELECT 1 FROM public.sources s WHERE s.article_id = a.id) AS has_source
  FROM public.articles a
  LEFT JOIN public.media m ON m.id = a.cover_media_id
  WHERE a.type IN (SELECT format FROM formats)
    AND a.status <> 'archived'
    AND NOT a.is_demo
)
SELECT
  f.format,
  count(c.id) AS candidates,
  count(c.id) FILTER (WHERE c.status IN ('ready', 'scheduled', 'published')) AS ready_or_later,
  count(c.id) FILTER (WHERE c.facts_reviewed IS NOT TRUE) AS facts_review_pending,
  count(c.id) FILTER (WHERE NOT c.has_source) AS without_sources,
  count(c.id) FILTER (
    WHERE char_length(btrim(c.title)) < 5 OR char_length(btrim(c.excerpt)) < 15
       OR char_length(btrim(c.content_text)) < 30
  ) AS incomplete_text,
  count(c.id) FILTER (
    WHERE (f.format = 'investigation'
           AND coalesce(c.type_data ->> 'question', '') !~ '[^[:space:]]'
           AND coalesce(c.type_data ->> 'methodology', '') !~ '[^[:space:]]')
       OR (f.format = 'interview'
           AND (coalesce(c.type_data ->> 'guest_name', '') !~ '[^[:space:]]'
                OR coalesce(c.type_data ->> 'guest_role', '') !~ '[^[:space:]]'))
  ) AS incomplete_format_fields,
  count(c.id) FILTER (
    WHERE c.cover_media_id IS NOT NULL
      AND (coalesce(c.cover_alt, '') !~ '[^[:space:]]'
           OR coalesce(c.cover_credit, '') !~ '[^[:space:]]'
           OR coalesce(c.cover_license, '') !~ '[^[:space:]]')
  ) AS incomplete_cover_details
FROM formats f
LEFT JOIN candidates c ON c.type = f.format
GROUP BY f.format, f.position
ORDER BY f.position;
