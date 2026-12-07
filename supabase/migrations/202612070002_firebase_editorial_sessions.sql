BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE private.firebase_editorial_identities (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  verified_email text NOT NULL UNIQUE CHECK (verified_email = lower(btrim(verified_email))),
  firebase_issuer text NOT NULL CHECK (firebase_issuer LIKE 'https://securetoken.google.com/%'),
  allow_legacy_login boolean NOT NULL DEFAULT false,
  linked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE private.firebase_editorial_sessions (
  proof_digest text PRIMARY KEY CHECK (proof_digest ~ '^[a-f0-9]{64}$'),
  profile_id uuid NOT NULL REFERENCES private.firebase_editorial_identities(profile_id) ON DELETE CASCADE,
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX firebase_editorial_sessions_profile_idx ON private.firebase_editorial_sessions (profile_id);
CREATE INDEX firebase_editorial_sessions_activity_idx ON private.firebase_editorial_sessions (last_activity_at);

ALTER TABLE private.firebase_editorial_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.firebase_editorial_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.firebase_editorial_identities, private.firebase_editorial_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON private.firebase_editorial_sessions TO service_role;
GRANT SELECT, INSERT, DELETE ON private.firebase_editorial_identities TO service_role;

CREATE FUNCTION public.open_firebase_editorial_session(actor_id uuid, digest text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = actor_id AND is_active FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO private.firebase_editorial_sessions (profile_id, proof_digest)
  SELECT profile_id, digest FROM private.firebase_editorial_identities WHERE profile_id = actor_id;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.check_firebase_editorial_session(digest text, active_interaction boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  actor_id uuid;
BEGIN
  SELECT session.profile_id INTO actor_id
  FROM private.firebase_editorial_sessions AS session
  WHERE session.proof_digest = digest
    AND session.last_activity_at > clock_timestamp() - interval '60 minutes';
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM 1 FROM public.profiles WHERE id = actor_id AND is_active FOR SHARE;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF active_interaction THEN
    UPDATE private.firebase_editorial_sessions AS session
      SET last_activity_at = clock_timestamp()
      WHERE session.proof_digest = digest
        AND session.last_activity_at > clock_timestamp() - interval '60 minutes'
      RETURNING session.profile_id INTO actor_id;
    IF NOT FOUND THEN RETURN NULL; END IF;
  END IF;
  RETURN actor_id;
END;
$$;

CREATE FUNCTION public.close_firebase_editorial_session(digest text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  DELETE FROM private.firebase_editorial_sessions WHERE proof_digest = digest;
$$;

CREATE FUNCTION private.close_inactive_firebase_sessions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM private.firebase_editorial_sessions WHERE profile_id = NEW.id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER profiles_close_firebase_sessions
AFTER UPDATE OF is_active ON public.profiles
FOR EACH ROW WHEN (OLD.is_active AND NOT NEW.is_active)
EXECUTE FUNCTION private.close_inactive_firebase_sessions();

REVOKE ALL ON FUNCTION private.close_inactive_firebase_sessions() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.open_firebase_editorial_session(uuid, text),
  public.check_firebase_editorial_session(text, boolean), public.close_firebase_editorial_session(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_firebase_editorial_session(uuid, text),
  public.check_firebase_editorial_session(text, boolean), public.close_firebase_editorial_session(text) TO service_role;
COMMIT;
