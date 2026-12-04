-- Read-only. Run after all migrations on the intended environment.
-- Each *_ready flag should be true. Each *_demo_* count should be zero for release.
SELECT
  (SELECT count(*) = 3 FROM public.axes
   WHERE slug IN ('causes', 'risks', 'solutions')) AS axes_ready,
  (SELECT count(*) = 10 FROM public.angles
   WHERE slug IN ('family', 'children', 'school-university', 'work',
                  'religion-society', 'clubs-sports', 'mental-physical-health', 'attention-economy',
                  'gaming', 'short-form-content')) AS topics_ready,
  (SELECT count(*) = 6 FROM public.frontpage_slots
   WHERE slot_key IN ('hero', 'triad_1', 'triad_2', 'triad_3',
                      'featured_collection', 'featured_investigation')) AS slots_ready,
  (SELECT count(*) = 3 FROM public.site_settings
   WHERE key IN ('site_name', 'tagline', 'numeral_style')) AS settings_ready,
  (SELECT count(*) FROM public.articles
   WHERE is_demo AND status IN ('published', 'scheduled')) AS live_demo_articles,
  (SELECT count(*) FROM public.collections
   WHERE is_demo AND status = 'published') AS live_demo_collections,
  (SELECT count(*) FROM public.media WHERE is_demo) AS stored_demo_media;
