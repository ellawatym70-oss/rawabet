-- Keep the role restriction at the database boundary as well as in Studio.
CREATE FUNCTION private.guard_chief_editor_workflow()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  restricted_change boolean;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    restricted_change := NEW.status NOT IN ('pitch', 'draft')
      OR NEW.published_at IS NOT NULL OR NEW.scheduled_at IS NOT NULL;
    IF restricted_change THEN
      RAISE EXCEPTION 'Articles must start as a pitch or draft' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  restricted_change :=
    (NEW.status IS DISTINCT FROM OLD.status AND (
      NEW.status IN ('published', 'scheduled', 'ready', 'changes_requested')
      OR (OLD.status = 'scheduled' AND NEW.status <> 'archived')
    ))
    OR NEW.published_at IS DISTINCT FROM OLD.published_at
    OR (NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at AND NEW.status <> 'archived');

  IF restricted_change AND private.current_user_role() IS DISTINCT FROM 'editor_in_chief' THEN
    RAISE EXCEPTION 'Editor-in-chief required for publication and review decisions'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.guard_chief_editor_workflow() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER articles_02_guard_chief_workflow
  BEFORE INSERT OR UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION private.guard_chief_editor_workflow();
