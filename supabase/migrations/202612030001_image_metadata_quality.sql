-- Apply once in the development SQL Editor after reviewing the preflight counts.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION private.article_images_have_alt(document jsonb)
RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT
SET search_path = pg_catalog
AS $$
  WITH RECURSIVE nodes(node) AS (
    SELECT document
    UNION ALL
    SELECT child.value
    FROM nodes
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(node -> 'content') = 'array'
           THEN node -> 'content' ELSE '[]'::jsonb END
    ) AS child(value)
  )
  SELECT NOT EXISTS (
    SELECT 1 FROM nodes
    WHERE node ->> 'type' IN ('image', 'editorialImage')
      AND (jsonb_typeof(node #> '{attrs,alt}') IS DISTINCT FROM 'string'
           OR coalesce(node #>> '{attrs,alt}', '') !~ '[^[:space:]]')
  );
$$;
REVOKE ALL ON FUNCTION private.article_images_have_alt(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.article_images_have_alt(jsonb)
  TO authenticated, service_role;

-- Cover IDs reference media rows; enforcing alt on all media also protects covers.
ALTER TABLE public.media ADD CONSTRAINT media_required_image_metadata
  CHECK (alt_text ~ '[^[:space:]]' AND caption ~ '[^[:space:]]'
         AND credit ~ '[^[:space:]]' AND license ~ '[^[:space:]]');

ALTER TABLE public.articles ADD CONSTRAINT articles_live_images_require_alt
  CHECK (CASE WHEN status IN ('published', 'scheduled')
              THEN private.article_images_have_alt(content_json)
              ELSE true END);
COMMIT;
