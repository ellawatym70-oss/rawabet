BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE private.firebase_editorial_invitations (
  email text PRIMARY KEY CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 254),
  token_digest text NOT NULL UNIQUE CHECK (token_digest ~ '^[a-f0-9]{64}$'),
  firebase_uid uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  suggested_name text CHECK (char_length(btrim(suggested_name)) BETWEEN 2 AND 100),
  expires_at timestamptz NOT NULL,
  lease_id uuid,
  lease_until timestamptz,
  registered_at timestamptz,
  CHECK ((lease_id IS NULL) = (lease_until IS NULL)),
  CHECK (registered_at IS NULL OR lease_id IS NULL)
);
ALTER TABLE private.firebase_editorial_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.firebase_editorial_invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE private.firebase_editorial_invitations TO service_role;

CREATE FUNCTION public.issue_firebase_invitation(admin_id uuid, invited_email text, invitation_digest text, member_name text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = admin_id AND is_active AND role = 'admin' FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(email) = invited_email AND is_active)
    THEN RETURN false; END IF;

  INSERT INTO private.firebase_editorial_invitations AS invitation (email, token_digest, invited_by, suggested_name, expires_at)
  VALUES (invited_email, invitation_digest, admin_id, btrim(member_name), clock_timestamp() + interval '7 days')
  ON CONFLICT (email) DO UPDATE
    SET token_digest = EXCLUDED.token_digest, invited_by = EXCLUDED.invited_by, suggested_name = EXCLUDED.suggested_name,
        expires_at = EXCLUDED.expires_at, lease_id = NULL, lease_until = NULL
    WHERE invitation.registered_at IS NULL
      AND (invitation.lease_until IS NULL OR invitation.lease_until <= clock_timestamp());
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.reserve_firebase_invitation(invitation_digest text)
RETURNS TABLE (firebase_uid uuid, email text, lease uuid, suggested_name text)
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  UPDATE private.firebase_editorial_invitations AS invitation
  SET lease_id = gen_random_uuid(), lease_until = clock_timestamp() + interval '2 minutes'
  WHERE invitation.token_digest = invitation_digest AND invitation.registered_at IS NULL
    AND invitation.expires_at > clock_timestamp()
    AND (invitation.lease_until IS NULL OR invitation.lease_until <= clock_timestamp())
  RETURNING invitation.firebase_uid, invitation.email, invitation.lease_id, invitation.suggested_name;
$$;

CREATE FUNCTION public.complete_firebase_invitation(invitation_digest text, registration_lease uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
BEGIN
  UPDATE private.firebase_editorial_invitations AS invitation
    SET registered_at = clock_timestamp(), lease_id = NULL, lease_until = NULL
  WHERE invitation.token_digest = invitation_digest AND invitation.lease_id = registration_lease
    AND invitation.lease_until > clock_timestamp() AND invitation.registered_at IS NULL;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.release_firebase_invitation(invitation_digest text, registration_lease uuid)
RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = ''
AS $$
  UPDATE private.firebase_editorial_invitations AS invitation
    SET lease_id = NULL, lease_until = NULL
  WHERE invitation.token_digest = invitation_digest AND invitation.lease_id = registration_lease
    AND invitation.registered_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.issue_firebase_invitation(uuid, text, text, text),
  public.reserve_firebase_invitation(text), public.complete_firebase_invitation(text, uuid),
  public.release_firebase_invitation(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_firebase_invitation(uuid, text, text, text),
  public.reserve_firebase_invitation(text), public.complete_firebase_invitation(text, uuid),
  public.release_firebase_invitation(text, uuid) TO service_role;
COMMIT;
