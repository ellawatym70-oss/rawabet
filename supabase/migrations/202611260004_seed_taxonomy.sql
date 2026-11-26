-- =============================================================================
-- Migration 0004: Official Taxonomy, Frontpage Slot Keys & Default Settings
-- Rawabet (روابط) — Zero fake articles, zero fake users (idempotent)
-- =============================================================================

-- 1. Official 3 Axes (المحاور الثلاثة)
INSERT INTO public.axes (name, slug, description, sort_order)
VALUES
  (
    'الأسباب',
    'causes',
    'جذور إدمان الشاشات وآليات تصميم اقتصاد الانتباه.',
    1
  ),
  (
    'المخاطر',
    'risks',
    'أثر الشاشات المفرطة على الأسرة والطفولة والصحة النفسية والروابط.',
    2
  ),
  (
    'الحلول',
    'solutions',
    'مسارات التعافي والاتزان الرقمي وتجارب التغيير الواقعية.',
    3
  )
ON CONFLICT (slug) DO NOTHING;

-- 2. Official 10 Angles (الزوايا العشر)
INSERT INTO public.angles (name, slug, sort_order)
VALUES
  ('الأسرة', 'family', 1),
  ('الأطفال', 'children', 2),
  ('المدرسة والجامعة', 'school-university', 3),
  ('الدين والمجتمع', 'religion-society', 4),
  ('الأندية والرياضة', 'clubs-sports', 5),
  ('العمل', 'work', 6),
  ('الصحة النفسية والجسدية', 'mental-physical-health', 7),
  ('اقتصاد الانتباه', 'attention-economy', 8),
  ('الألعاب', 'gaming', 9),
  ('المحتوى القصير', 'short-form-content', 10)
ON CONFLICT (slug) DO NOTHING;

-- 3. Initial Frontpage Curator Slots (unassigned NULL targets)
INSERT INTO public.frontpage_slots (slot_key, article_id, collection_id)
VALUES
  ('hero', NULL, NULL),
  ('triad_1', NULL, NULL),
  ('triad_2', NULL, NULL),
  ('triad_3', NULL, NULL),
  ('featured_collection', NULL, NULL),
  ('featured_investigation', NULL, NULL)
ON CONFLICT (slot_key) DO NOTHING;

-- 4. Default Public Site Settings
INSERT INTO public.site_settings (key, value)
VALUES
  ('site_name', '{"ar": "روابط", "en": "Rawabet"}'::jsonb),
  ('tagline', '{"ar": "ما الذي انقطع؟"}'::jsonb),
  ('numeral_style', '{"article": "arabic_indic", "studio": "western"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
