-- =============================================================================
-- Migration 0001: Extensions, Enums, Core Tables & Base Triggers
-- Rawabet (روابط) — Single Source of Truth Schema
-- =============================================================================

-- 1. Extensions in dedicated schema (avoids Security Advisor extension_in_public)
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 2. Private schema for internal non-exposed helpers (RLS recursion guards)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- 3. Explicit PostgreSQL ENUMs (idempotent creation)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'user_role'
  ) THEN
    CREATE TYPE public.user_role AS ENUM (
      'admin',
      'editor_in_chief',
      'editor',
      'writer',
      'media_manager'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'article_type'
  ) THEN
    CREATE TYPE public.article_type AS ENUM (
      'news',
      'article',
      'investigation',
      'interview',
      'story',
      'data_report'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'article_status'
  ) THEN
    CREATE TYPE public.article_status AS ENUM (
      'pitch',
      'draft',
      'in_review',
      'changes_requested',
      'ready',
      'scheduled',
      'published',
      'archived'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'author_role'
  ) THEN
    CREATE TYPE public.author_role AS ENUM (
      'primary',
      'co_author',
      'fact_checker'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'source_kind'
  ) THEN
    CREATE TYPE public.source_kind AS ENUM (
      'study',
      'document',
      'interview',
      'link',
      'data'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'review_note_status'
  ) THEN
    CREATE TYPE public.review_note_status AS ENUM (
      'open',
      'resolved',
      'dismissed'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'collection_status'
  ) THEN
    CREATE TYPE public.collection_status AS ENUM (
      'draft',
      'published',
      'archived'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'subscriber_status'
  ) THEN
    CREATE TYPE public.subscriber_status AS ENUM (
      'pending',
      'active',
      'unsubscribed'
    );
  END IF;
END $$;

-- 4. Reusable timestamp & optimistic-locking trigger functions (locked search_path)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 5. Core Tables

-- 5.1 Editorial Profiles (linked 1:1 to auth.users; deactivated, never deleted)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  full_name text NOT NULL DEFAULT '',
  slug text NOT NULL UNIQUE CHECK (char_length(btrim(slug)) > 0),
  email text UNIQUE,
  role public.user_role NOT NULL DEFAULT 'writer',
  can_review_facts boolean NOT NULL DEFAULT false,
  bio text NOT NULL DEFAULT '',
  avatar_media_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5.2 Media Assets (strictly images only; video uploads blocked at DB + Storage)
CREATE TABLE IF NOT EXISTS public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path text NOT NULL UNIQUE CHECK (char_length(btrim(storage_path)) > 0),
  mime_type text NOT NULL CHECK (
    mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/avif')
  ),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  width integer CHECK (width IS NULL OR width > 0),
  height integer CHECK (height IS NULL OR height > 0),
  alt_text text NOT NULL,
  caption text NOT NULL DEFAULT '',
  credit text NOT NULL DEFAULT '',
  license text NOT NULL DEFAULT '',
  focal_x real NOT NULL DEFAULT 0.5 CHECK (focal_x >= 0 AND focal_x <= 1),
  focal_y real NOT NULL DEFAULT 0.5 CHECK (focal_y >= 0 AND focal_y <= 1),
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Deferred FK from profiles.avatar_media_id -> media(id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_avatar_media_id_fkey'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_avatar_media_id_fkey
      FOREIGN KEY (avatar_media_id) REFERENCES public.media(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 5.3 Taxonomy: Axes, Angles, Tags
CREATE TABLE IF NOT EXISTS public.axes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (char_length(btrim(slug)) > 0),
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.angles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (char_length(btrim(slug)) > 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (char_length(btrim(slug)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5.4 Articles
CREATE TABLE IF NOT EXISTS public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.article_type NOT NULL DEFAULT 'article',
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  subtitle text NOT NULL DEFAULT '',
  excerpt text NOT NULL DEFAULT '',
  slug text NOT NULL UNIQUE CHECK (char_length(btrim(slug)) > 0),
  content_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  content_text text NOT NULL DEFAULT '',
  cover_media_id uuid REFERENCES public.media(id) ON DELETE SET NULL,
  status public.article_status NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  scheduled_at timestamptz,
  reading_time_min integer NOT NULL DEFAULT 1 CHECK (reading_time_min >= 1),
  seo_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  type_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  facts_reviewed boolean NOT NULL DEFAULT false,
  facts_reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  facts_reviewed_at timestamptz,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  search_text text NOT NULL DEFAULT ''
);

-- 5.5 Article Relationships & Slug Redirects
CREATE TABLE IF NOT EXISTS public.article_authors (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  author_role public.author_role NOT NULL DEFAULT 'primary',
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (article_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.article_axes (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  axis_id uuid NOT NULL REFERENCES public.axes(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, axis_id)
);

CREATE TABLE IF NOT EXISTS public.article_angles (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  angle_id uuid NOT NULL REFERENCES public.angles(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, angle_id)
);

CREATE TABLE IF NOT EXISTS public.article_tags (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.article_slug_redirects (
  old_slug text PRIMARY KEY CHECK (char_length(btrim(old_slug)) > 0),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5.6 Collections (Special Dossiers / الملفات)
CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  slug text NOT NULL UNIQUE CHECK (char_length(btrim(slug)) > 0),
  intro text NOT NULL DEFAULT '',
  cover_media_id uuid REFERENCES public.media(id) ON DELETE SET NULL,
  status public.collection_status NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.collection_items (
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, article_id)
);

-- 5.7 Sources, Revisions & Editorial Review Notes
CREATE TABLE IF NOT EXISTS public.sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  kind public.source_kind NOT NULL DEFAULT 'link',
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  publisher text NOT NULL DEFAULT '',
  url text,
  published_date date,
  note text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.article_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  editor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  version integer NOT NULL CHECK (version >= 1),
  snapshot_json jsonb NOT NULL,
  change_summary text NOT NULL DEFAULT '',
  is_public_correction boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.review_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  block_id text,
  body text NOT NULL CHECK (char_length(btrim(body)) > 0),
  status public.review_note_status NOT NULL DEFAULT 'open',
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5.8 Frontpage Curator Slots
CREATE TABLE IF NOT EXISTS public.frontpage_slots (
  slot_key text PRIMARY KEY CHECK (
    slot_key IN (
      'hero',
      'triad_1',
      'triad_2',
      'triad_3',
      'featured_collection',
      'featured_investigation'
    )
  ),
  article_id uuid REFERENCES public.articles(id) ON DELETE SET NULL,
  collection_id uuid REFERENCES public.collections(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT frontpage_slots_single_target_chk CHECK (
    NOT (article_id IS NOT NULL AND collection_id IS NOT NULL)
  )
);

-- 5.9 Newsletter Subscribers, Audit Activity Log & Site Settings
CREATE TABLE IF NOT EXISTS public.subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (char_length(btrim(email)) > 0),
  status public.subscriber_status NOT NULL DEFAULT 'pending',
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type text NOT NULL CHECK (char_length(btrim(entity_type)) > 0),
  entity_id uuid,
  action text NOT NULL CHECK (char_length(btrim(action)) > 0),
  from_status text,
  to_status text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key text PRIMARY KEY CHECK (char_length(btrim(key)) > 0),
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Auth Signup Trigger (creates safe inactive writer profile)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_full_name text;
  v_slug text;
BEGIN
  v_full_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'عضو جديد'
  );
  v_slug := 'member-' || substr(replace(NEW.id::text, '-', ''), 1, 12);

  INSERT INTO public.profiles (
    id,
    full_name,
    slug,
    email,
    role,
    can_review_facts,
    is_active
  )
  VALUES (
    NEW.id,
    v_full_name,
    v_slug,
    NEW.email,
    'writer',
    false,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 7. Optimistic Locking & Published Timestamp Trigger on Articles
CREATE OR REPLACE FUNCTION public.increment_article_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Auto-populate published_at when publishing for the first time
  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at := now();
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Reject stale version writes explicitly sent by callers
    IF NEW.version IS DISTINCT FROM OLD.version AND NEW.version IS DISTINCT FROM (OLD.version + 1) THEN
      RAISE EXCEPTION 'Optimistic lock conflict: stale article version (expected %, got %)', OLD.version, NEW.version
        USING ERRCODE = '40001';
    END IF;

    -- Auto-increment version on substantive content/metadata/status updates
    IF NEW.version = OLD.version AND (
      (
        NEW.type, NEW.title, NEW.subtitle, NEW.excerpt, NEW.slug,
        NEW.content_json, NEW.content_text, NEW.cover_media_id, NEW.status,
        NEW.published_at, NEW.scheduled_at, NEW.reading_time_min,
        NEW.seo_meta, NEW.type_data, NEW.facts_reviewed,
        NEW.facts_reviewed_by, NEW.facts_reviewed_at
      ) IS DISTINCT FROM (
        OLD.type, OLD.title, OLD.subtitle, OLD.excerpt, OLD.slug,
        OLD.content_json, OLD.content_text, OLD.cover_media_id, OLD.status,
        OLD.published_at, OLD.scheduled_at, OLD.reading_time_min,
        OLD.seo_meta, OLD.type_data, OLD.facts_reviewed,
        OLD.facts_reviewed_by, OLD.facts_reviewed_at
      )
    ) THEN
      NEW.version := OLD.version + 1;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_article_version() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER articles_02_increment_version
  BEFORE INSERT OR UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.increment_article_version();

-- 8. Attach updated_at triggers
CREATE OR REPLACE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER media_set_updated_at
  BEFORE UPDATE ON public.media
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER axes_set_updated_at
  BEFORE UPDATE ON public.axes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER angles_set_updated_at
  BEFORE UPDATE ON public.angles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER articles_04_set_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER collections_set_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER review_notes_set_updated_at
  BEFORE UPDATE ON public.review_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER frontpage_slots_set_updated_at
  BEFORE UPDATE ON public.frontpage_slots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER subscribers_set_updated_at
  BEFORE UPDATE ON public.subscribers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE TRIGGER site_settings_set_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
