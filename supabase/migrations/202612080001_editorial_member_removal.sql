BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.profiles
  ADD COLUMN member_removed_at timestamptz,
  ADD CONSTRAINT removed_editorial_member_is_inactive CHECK (member_removed_at IS NULL OR NOT is_active);

CREATE FUNCTION private.guard_editorial_member_removal()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') AND
    (CASE WHEN TG_OP = 'INSERT' THEN NEW.member_removed_at IS NOT NULL
          ELSE NEW.member_removed_at IS DISTINCT FROM OLD.member_removed_at END) THEN
    RAISE EXCEPTION 'Team removal requires verified server authorization' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.guard_editorial_member_removal() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_guard_editorial_member_removal
  BEFORE INSERT OR UPDATE OF member_removed_at ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.guard_editorial_member_removal();

CREATE FUNCTION public.remove_editorial_member(actor_id uuid, member_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF actor_id IS NULL OR member_id IS NULL OR actor_id = member_id THEN RETURN false; END IF;

  -- Serialize competing removals of the acting administrator and the target.
  PERFORM 1 FROM public.profiles WHERE id IN (actor_id, member_id) ORDER BY id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.profiles
    WHERE id = actor_id AND role = 'admin' AND is_active) THEN RETURN false; END IF;

  UPDATE public.profiles SET is_active = false, member_removed_at = clock_timestamp()
    WHERE id = member_id AND member_removed_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO public.activity_log (actor_id, entity_type, entity_id, action)
    VALUES (actor_id, 'profile', member_id, 'removed_from_team');
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_editorial_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_editorial_member(uuid, uuid) TO service_role;

COMMIT;
