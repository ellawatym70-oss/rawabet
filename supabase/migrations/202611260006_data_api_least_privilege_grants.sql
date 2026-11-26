-- =============================================================================
-- Migration 0006: Least-Privilege Data API Grants (public schema)
-- Rawabet (روابط) — Explicit table privileges for anon, authenticated & service_role
-- Note: RLS remains enforced on every table; profiles.email remains hidden from anon.
-- =============================================================================

-- 1. Server-only service_role (full privileges on public tables & sequences)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 2. Revoke unnecessary DDL/bulk privileges from client roles
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- 3. Public read-only (anon) — ONLY public/published tables (RLS filters rows)
--    Explicitly excluded: subscribers, activity_log, review_notes, and profiles.email/role.
GRANT SELECT ON
  public.axes,
  public.angles,
  public.tags,
  public.media,
  public.articles,
  public.article_authors,
  public.article_axes,
  public.article_angles,
  public.article_tags,
  public.article_slug_redirects,
  public.collections,
  public.collection_items,
  public.sources,
  public.article_revisions,
  public.frontpage_slots,
  public.site_settings,
  public.public_authors
TO anon;

-- 4. Authenticated editorial users (RLS enforces per-role & per-row RBAC)
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.public_authors TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.media,
  public.axes,
  public.angles,
  public.tags,
  public.articles,
  public.article_authors,
  public.article_axes,
  public.article_angles,
  public.article_tags,
  public.article_slug_redirects,
  public.collections,
  public.collection_items,
  public.sources,
  public.article_revisions,
  public.review_notes,
  public.frontpage_slots,
  public.subscribers,
  public.site_settings
TO authenticated;

-- activity_log is strictly append-only (no UPDATE or DELETE privileges)
GRANT SELECT, INSERT ON public.activity_log TO authenticated;
