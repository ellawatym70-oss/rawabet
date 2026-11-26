-- =============================================================================
-- Migration 0003: Strict Row Level Security, Anti-Escalation & Storage Bucket
-- Rawabet (روابط) — Server & Database RBAC Enforcement
-- =============================================================================

-- 1. Enable RLS on EVERY table in public
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.axes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.angles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_axes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_angles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_slug_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.frontpage_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- 2. SECURITY DEFINER STABLE RBAC Helpers (locked search_path = '')
--    Prevent infinite recursion on profiles & enforce active account status.

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = (select auth.uid())
    AND p.is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.is_active_editorial_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (select auth.uid())
      AND p.is_active = true
      AND p.role IN ('admin', 'editor_in_chief', 'editor', 'writer', 'media_manager')
  );
$$;

CREATE OR REPLACE FUNCTION public.can_current_user_review_facts()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (select auth.uid())
      AND p.is_active = true
      AND (
        p.can_review_facts = true
        OR p.role IN ('admin', 'editor_in_chief', 'editor')
      )
  );
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_editorial_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_current_user_review_facts() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_editorial_user() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_current_user_review_facts() TO authenticated, service_role;

-- Internal non-exposed helpers to break articles <-> article_authors RLS cycle
CREATE OR REPLACE FUNCTION private.is_article_member(p_article_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.articles a
    WHERE a.id = p_article_id
      AND (
        a.created_by = (select auth.uid())
        OR EXISTS (
          SELECT 1
          FROM public.article_authors aa
          WHERE aa.article_id = a.id
            AND aa.user_id = (select auth.uid())
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION private.is_article_editable_by_writer(p_article_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.articles a
    WHERE a.id = p_article_id
      AND a.status IN ('pitch', 'draft', 'changes_requested')
      AND (
        a.created_by = (select auth.uid())
        OR EXISTS (
          SELECT 1
          FROM public.article_authors aa
          WHERE aa.article_id = a.id
            AND aa.user_id = (select auth.uid())
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION private.is_article_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_article_editable_by_writer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_article_member(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_article_editable_by_writer(uuid) TO authenticated, service_role;

-- 3. Column-Level Email Protection & Anti-Escalation on Profiles
--    Anon NEVER has SELECT privilege on email, role, can_review_facts, or updated_at.
REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT (id, full_name, slug, bio, avatar_media_id, is_active, created_at)
  ON public.profiles TO anon;

-- Safe public view (security_invoker = true so RLS applies cleanly without advisor warnings)
CREATE OR REPLACE VIEW public.public_authors
WITH (security_invoker = true) AS
SELECT
  id,
  full_name,
  slug,
  bio,
  avatar_media_id
FROM public.profiles
WHERE is_active = true;

GRANT SELECT ON public.public_authors TO anon, authenticated;

-- Anti-escalation trigger: non-admins can ONLY update full_name, bio, avatar_media_id
CREATE OR REPLACE FUNCTION public.guard_profile_privilege_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF public.current_user_role() = 'admin' THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.can_review_facts IS DISTINCT FROM OLD.can_review_facts
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.slug IS DISTINCT FROM OLD.slug THEN
    RAISE EXCEPTION 'Forbidden: only active admins may modify role, can_review_facts, is_active, email, or slug'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_profile_privilege_columns() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER profiles_guard_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privilege_columns();

-- 4. Workflow Transition Guard Trigger on Articles (enforces OLD -> NEW status rules)
CREATE OR REPLACE FUNCTION public.guard_article_transitions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_role public.user_role;
  v_can_review boolean;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  v_role := public.current_user_role();
  v_can_review := public.can_current_user_review_facts();

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Forbidden: active editorial account required'
      USING ERRCODE = '42501';
  END IF;

  -- Only admin, editor_in_chief, editor, or fact reviewers may modify facts_reviewed fields
  IF NOT v_can_review AND (
    NEW.facts_reviewed IS DISTINCT FROM OLD.facts_reviewed
    OR NEW.facts_reviewed_by IS DISTINCT FROM OLD.facts_reviewed_by
    OR NEW.facts_reviewed_at IS DISTINCT FROM OLD.facts_reviewed_at
  ) THEN
    RAISE EXCEPTION 'Forbidden: insufficient privilege to update fact-review verification'
      USING ERRCODE = '42501';
  END IF;

  IF v_role IN ('admin', 'editor_in_chief') THEN
    RETURN NEW;
  END IF;

  IF v_role = 'editor' THEN
    IF OLD.status = 'archived' OR NEW.status = 'archived' THEN
      RAISE EXCEPTION 'Forbidden: only admin or editor_in_chief may archive articles'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.status = 'published' AND NEW.status <> 'published' THEN
      RAISE EXCEPTION 'Forbidden: only admin or editor_in_chief may unpublish articles'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF v_role = 'writer' THEN
    -- Fact-checking writers on an in_review article may ONLY update facts_reviewed fields
    IF OLD.status = 'in_review' THEN
      IF NOT v_can_review OR NEW.status <> 'in_review' THEN
        RAISE EXCEPTION 'Forbidden: writers cannot edit articles once submitted for review'
          USING ERRCODE = '42501';
      END IF;
      IF (
        NEW.type, NEW.title, NEW.subtitle, NEW.excerpt, NEW.slug,
        NEW.content_json, NEW.content_text, NEW.cover_media_id, NEW.status,
        NEW.published_at, NEW.scheduled_at, NEW.reading_time_min,
        NEW.seo_meta, NEW.type_data, NEW.created_by
      ) IS DISTINCT FROM (
        OLD.type, OLD.title, OLD.subtitle, OLD.excerpt, OLD.slug,
        OLD.content_json, OLD.content_text, OLD.cover_media_id, OLD.status,
        OLD.published_at, OLD.scheduled_at, OLD.reading_time_min,
        OLD.seo_meta, OLD.type_data, OLD.created_by
      ) THEN
        RAISE EXCEPTION 'Forbidden: fact reviewers may only update fact-review fields on in_review articles'
          USING ERRCODE = '42501';
      END IF;
      RETURN NEW;
    END IF;

    IF OLD.status NOT IN ('pitch', 'draft', 'changes_requested')
       OR NEW.status NOT IN ('pitch', 'draft', 'changes_requested', 'in_review') THEN
      RAISE EXCEPTION 'Forbidden: writers may only edit own pitch/draft/changes_requested articles and submit to in_review'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.published_at IS DISTINCT FROM OLD.published_at
       OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at
       OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'Forbidden: writers cannot alter publishing schedule or article creator'
        USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Forbidden: role % cannot update articles', v_role
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.guard_article_transitions() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER articles_01_guard_transitions
  BEFORE UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_article_transitions();

-- 5. Policies for all public tables (single permissive policy per role/action)

-- profiles
CREATE POLICY profiles_anon_select
  ON public.profiles FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY profiles_auth_select
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.is_active_editorial_user())
  );

CREATE POLICY profiles_auth_insert
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) = 'admin');

CREATE POLICY profiles_auth_update
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    (select public.current_user_role()) = 'admin'
    OR (
      id = (select auth.uid())
      AND (select public.is_active_editorial_user())
    )
  )
  WITH CHECK (
    (select public.current_user_role()) = 'admin'
    OR (
      id = (select auth.uid())
      AND (select public.is_active_editorial_user())
    )
  );

-- articles
CREATE POLICY articles_anon_select
  ON public.articles FOR SELECT
  TO anon
  USING (status = 'published');

CREATE POLICY articles_auth_select
  ON public.articles FOR SELECT
  TO authenticated
  USING (
    status = 'published'
    OR (
      (select public.is_active_editorial_user())
      AND (
        (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
        OR (select public.can_current_user_review_facts())
        OR (select private.is_article_member(id))
      )
    )
  );

CREATE POLICY articles_auth_insert
  ON public.articles FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.is_active_editorial_user())
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief')
      OR (
        (select public.current_user_role()) = 'editor'
        AND status <> 'archived'
      )
      OR (
        (select public.current_user_role()) = 'writer'
        AND created_by = (select auth.uid())
        AND status IN ('pitch', 'draft', 'in_review')
        AND facts_reviewed = false
        AND published_at IS NULL
        AND scheduled_at IS NULL
      )
    )
  );

CREATE POLICY articles_auth_update
  ON public.articles FOR UPDATE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.current_user_role()) = 'editor'
      AND status <> 'archived'
    )
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select public.is_active_editorial_user())
      AND status IN ('pitch', 'draft', 'changes_requested')
      AND (select private.is_article_member(id))
    )
    OR (
      (select public.can_current_user_review_facts())
      AND status = 'in_review'
    )
  )
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.current_user_role()) = 'editor'
      AND status <> 'archived'
    )
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select public.is_active_editorial_user())
      AND status IN ('pitch', 'draft', 'changes_requested', 'in_review')
      AND (select private.is_article_member(id))
    )
    OR (
      (select public.can_current_user_review_facts())
      AND status = 'in_review'
    )
  );

CREATE POLICY articles_auth_delete
  ON public.articles FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

-- article_authors
CREATE POLICY article_authors_anon_select
  ON public.article_authors FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY article_authors_auth_select
  ON public.article_authors FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id)
  );

CREATE POLICY article_authors_auth_insert
  ON public.article_authors FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

CREATE POLICY article_authors_auth_update
  ON public.article_authors FOR UPDATE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  )
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

CREATE POLICY article_authors_auth_delete
  ON public.article_authors FOR DELETE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

-- article_axes
CREATE POLICY article_axes_anon_select
  ON public.article_axes FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY article_axes_auth_select
  ON public.article_axes FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id));

CREATE POLICY article_axes_auth_insert
  ON public.article_axes FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

CREATE POLICY article_axes_auth_delete
  ON public.article_axes FOR DELETE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

-- article_angles
CREATE POLICY article_angles_anon_select
  ON public.article_angles FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY article_angles_auth_select
  ON public.article_angles FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id));

CREATE POLICY article_angles_auth_insert
  ON public.article_angles FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

CREATE POLICY article_angles_auth_delete
  ON public.article_angles FOR DELETE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

-- article_tags
CREATE POLICY article_tags_anon_select
  ON public.article_tags FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY article_tags_auth_select
  ON public.article_tags FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id));

CREATE POLICY article_tags_auth_insert
  ON public.article_tags FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

CREATE POLICY article_tags_auth_delete
  ON public.article_tags FOR DELETE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

-- article_slug_redirects
CREATE POLICY article_slug_redirects_anon_select
  ON public.article_slug_redirects FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY article_slug_redirects_auth_select
  ON public.article_slug_redirects FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id));

CREATE POLICY article_slug_redirects_auth_insert
  ON public.article_slug_redirects FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor'));

CREATE POLICY article_slug_redirects_auth_update
  ON public.article_slug_redirects FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY article_slug_redirects_auth_delete
  ON public.article_slug_redirects FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

-- taxonomy (axes, angles, tags)
CREATE POLICY axes_public_select
  ON public.axes FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY axes_admin_insert
  ON public.axes FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY axes_admin_update
  ON public.axes FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY axes_admin_delete
  ON public.axes FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY angles_public_select
  ON public.angles FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY angles_admin_insert
  ON public.angles FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY angles_admin_update
  ON public.angles FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY angles_admin_delete
  ON public.angles FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY tags_public_select
  ON public.tags FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY tags_editorial_insert
  ON public.tags FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor'));

CREATE POLICY tags_editorial_update
  ON public.tags FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY tags_editorial_delete
  ON public.tags FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

-- collections & collection_items & frontpage_slots
CREATE POLICY collections_anon_select
  ON public.collections FOR SELECT
  TO anon
  USING (status = 'published');

CREATE POLICY collections_auth_select
  ON public.collections FOR SELECT
  TO authenticated
  USING (
    status = 'published'
    OR (select public.is_active_editorial_user())
  );

CREATE POLICY collections_admin_insert
  ON public.collections FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY collections_admin_update
  ON public.collections FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY collections_admin_delete
  ON public.collections FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY collection_items_anon_select
  ON public.collection_items FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_id AND c.status = 'published'
    )
    AND EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY collection_items_auth_select
  ON public.collection_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_id
        AND (c.status = 'published' OR (select public.is_active_editorial_user()))
    )
  );

CREATE POLICY collection_items_admin_insert
  ON public.collection_items FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY collection_items_admin_update
  ON public.collection_items FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY collection_items_admin_delete
  ON public.collection_items FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY frontpage_slots_public_select
  ON public.frontpage_slots FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY frontpage_slots_admin_insert
  ON public.frontpage_slots FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY frontpage_slots_admin_update
  ON public.frontpage_slots FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY frontpage_slots_admin_delete
  ON public.frontpage_slots FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

-- sources
CREATE POLICY sources_anon_select
  ON public.sources FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY sources_auth_select
  ON public.sources FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id));

CREATE POLICY sources_auth_insert
  ON public.sources FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
    OR (
      (select public.can_current_user_review_facts())
      AND EXISTS (
        SELECT 1 FROM public.articles a
        WHERE a.id = article_id AND a.status = 'in_review'
      )
    )
  );

CREATE POLICY sources_auth_update
  ON public.sources FOR UPDATE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
    OR (
      (select public.can_current_user_review_facts())
      AND EXISTS (
        SELECT 1 FROM public.articles a
        WHERE a.id = article_id AND a.status = 'in_review'
      )
    )
  )
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
    OR (
      (select public.can_current_user_review_facts())
      AND EXISTS (
        SELECT 1 FROM public.articles a
        WHERE a.id = article_id AND a.status = 'in_review'
      )
    )
  );

CREATE POLICY sources_auth_delete
  ON public.sources FOR DELETE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
    OR (
      (select public.current_user_role()) = 'writer'
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

-- article_revisions
CREATE POLICY article_revisions_anon_select
  ON public.article_revisions FOR SELECT
  TO anon
  USING (
    is_public_correction = true
    AND EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_id AND a.status = 'published'
    )
  );

CREATE POLICY article_revisions_auth_select
  ON public.article_revisions FOR SELECT
  TO authenticated
  USING (
    (
      is_public_correction = true
      AND EXISTS (
        SELECT 1 FROM public.articles a
        WHERE a.id = article_id AND a.status = 'published'
      )
    )
    OR (
      (select public.is_active_editorial_user())
      AND EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_id)
    )
  );

CREATE POLICY article_revisions_auth_insert
  ON public.article_revisions FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.current_user_role()) = 'editor'
      AND is_public_correction = false
    )
    OR (
      (select public.current_user_role()) = 'writer'
      AND is_public_correction = false
      AND (select private.is_article_editable_by_writer(article_id))
    )
  );

CREATE POLICY article_revisions_auth_update
  ON public.article_revisions FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY article_revisions_auth_delete
  ON public.article_revisions FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

-- review_notes (strictly NO anon access)
CREATE POLICY review_notes_auth_select
  ON public.review_notes FOR SELECT
  TO authenticated
  USING (
    (select public.is_active_editorial_user())
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
      OR (select public.can_current_user_review_facts())
      OR (select private.is_article_member(article_id))
    )
  );

CREATE POLICY review_notes_auth_insert
  ON public.review_notes FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.is_active_editorial_user())
    AND author_id = (select auth.uid())
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
      OR (select public.can_current_user_review_facts())
      OR (select private.is_article_member(article_id))
    )
  );

CREATE POLICY review_notes_auth_update
  ON public.review_notes FOR UPDATE
  TO authenticated
  USING (
    (select public.is_active_editorial_user())
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
      OR (select public.can_current_user_review_facts())
      OR author_id = (select auth.uid())
    )
  )
  WITH CHECK (
    (select public.is_active_editorial_user())
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor')
      OR (select public.can_current_user_review_facts())
      OR author_id = (select auth.uid())
    )
  );

CREATE POLICY review_notes_auth_delete
  ON public.review_notes FOR DELETE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief')
    OR (
      (select public.is_active_editorial_user())
      AND author_id = (select auth.uid())
    )
  );

-- media
CREATE POLICY media_public_select
  ON public.media FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY media_editorial_insert
  ON public.media FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.is_active_editorial_user())
    AND (uploaded_by IS NULL OR uploaded_by = (select auth.uid()))
  );

CREATE POLICY media_editorial_update
  ON public.media FOR UPDATE
  TO authenticated
  USING (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor', 'media_manager')
    OR (
      (select public.is_active_editorial_user())
      AND uploaded_by = (select auth.uid())
    )
  )
  WITH CHECK (
    (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor', 'media_manager')
    OR (
      (select public.is_active_editorial_user())
      AND uploaded_by = (select auth.uid())
    )
  );

CREATE POLICY media_editorial_delete
  ON public.media FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief', 'media_manager'));

-- subscribers (strictly admin & editor_in_chief only)
CREATE POLICY subscribers_admin_select
  ON public.subscribers FOR SELECT
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY subscribers_admin_insert
  ON public.subscribers FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY subscribers_admin_update
  ON public.subscribers FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'))
  WITH CHECK ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

CREATE POLICY subscribers_admin_delete
  ON public.subscribers FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief'));

-- activity_log (immutable append-only; readable by admin, editor_in_chief, editor)
CREATE POLICY activity_log_editorial_select
  ON public.activity_log FOR SELECT
  TO authenticated
  USING ((select public.current_user_role()) IN ('admin', 'editor_in_chief', 'editor'));

CREATE POLICY activity_log_editorial_insert
  ON public.activity_log FOR INSERT
  TO authenticated
  WITH CHECK (
    (select public.is_active_editorial_user())
    AND actor_id = (select auth.uid())
  );

-- site_settings (public read, admin-only write)
CREATE POLICY site_settings_public_select
  ON public.site_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY site_settings_admin_insert
  ON public.site_settings FOR INSERT
  TO authenticated
  WITH CHECK ((select public.current_user_role()) = 'admin');

CREATE POLICY site_settings_admin_update
  ON public.site_settings FOR UPDATE
  TO authenticated
  USING ((select public.current_user_role()) = 'admin')
  WITH CHECK ((select public.current_user_role()) = 'admin');

CREATE POLICY site_settings_admin_delete
  ON public.site_settings FOR DELETE
  TO authenticated
  USING ((select public.current_user_role()) = 'admin');

-- 6. Image-Only Supabase Storage Bucket ('media') & Object RLS
--    Strictly blocks video uploads per Zero-Egress YouTube rule (max 5MB).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'media',
  'media',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY rawabet_media_public_select
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'media');

CREATE POLICY rawabet_media_editorial_insert
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'media'
    AND (select public.is_active_editorial_user())
  );

CREATE POLICY rawabet_media_editorial_update
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'media'
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'media_manager')
      OR (
        (select public.is_active_editorial_user())
        AND owner = (select auth.uid())
      )
    )
  )
  WITH CHECK (
    bucket_id = 'media'
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'media_manager')
      OR (
        (select public.is_active_editorial_user())
        AND owner = (select auth.uid())
      )
    )
  );

CREATE POLICY rawabet_media_editorial_delete
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'media'
    AND (
      (select public.current_user_role()) IN ('admin', 'editor_in_chief', 'media_manager')
      OR (
        (select public.is_active_editorial_user())
        AND owner = (select auth.uid())
      )
    )
  );
