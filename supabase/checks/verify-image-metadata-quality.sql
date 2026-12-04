-- Read-only. All three results should be true.
SELECT
  EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
          WHERE conrelid = 'public.media'::regclass AND contype = 'c'
            AND conname = 'media_required_image_metadata' AND convalidated)
    AS media_rule_active,
  EXISTS (SELECT 1 FROM pg_catalog.pg_constraint
          WHERE conrelid = 'public.articles'::regclass AND contype = 'c'
            AND conname = 'articles_live_images_require_alt' AND convalidated)
    AS article_rule_active,
  (SELECT bool_and(private.article_images_have_alt(doc) = expected)
   FROM (VALUES
     ('{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb, true),
     ('{"type":"doc","content":[{"type":"image","attrs":{"alt":"كتب"}}]}', true),
     ('{"type":"editorialImage","attrs":{"alt":"مكتبة"}}', true),
     ('{"type":"doc","content":[{"type":"blockquote","content":[{"type":"editorialImage","attrs":{"alt":"  "}}]}]}', false),
     ('{"type":"image"}', false),
     ('{"type":"image","attrs":{"alt":42}}', false)
   ) AS examples(doc, expected)) AS image_examples_pass;
