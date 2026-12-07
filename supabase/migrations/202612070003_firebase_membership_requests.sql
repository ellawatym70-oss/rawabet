BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE private.firebase_editorial_invitations
  ADD COLUMN display_name text CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 100),
  ADD COLUMN verified_at timestamptz,
  ADD COLUMN decision text CHECK (decision IN ('approved', 'rejected')),
  ADD COLUMN decided_at timestamptz;

CREATE FUNCTION public.complete_firebase_invitation_registration(invitation_digest text, registration_lease uuid, member_name text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF char_length(btrim(member_name)) NOT BETWEEN 2 AND 100 OR member_name IS NULL THEN RETURN false; END IF;
  UPDATE private.firebase_editorial_invitations AS invitation
  SET registered_at = clock_timestamp(), display_name = btrim(member_name), lease_id = NULL, lease_until = NULL
  WHERE invitation.token_digest = invitation_digest AND invitation.lease_id = registration_lease
    AND invitation.lease_until > clock_timestamp() AND invitation.registered_at IS NULL;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.record_firebase_membership(firebase_id uuid, confirmed_email text)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  current_decision text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM private.firebase_editorial_identities
    WHERE profile_id = firebase_id AND verified_email = confirmed_email
  ) THEN RETURN 'approved'; END IF;
  UPDATE private.firebase_editorial_invitations AS invitation
    SET verified_at = coalesce(verified_at, clock_timestamp())
    WHERE invitation.firebase_uid = firebase_id AND invitation.email = confirmed_email
      AND invitation.registered_at IS NOT NULL AND invitation.display_name IS NOT NULL
    RETURNING coalesce(invitation.decision, 'pending') INTO current_decision;
  RETURN current_decision;
END;
$$;

CREATE FUNCTION public.link_existing_firebase_admin(admin_id uuid, confirmed_email text, firebase_issuer text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = admin_id AND is_active AND role = 'admin'
    AND lower(email) = confirmed_email FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO private.firebase_editorial_identities(profile_id, verified_email, firebase_issuer, allow_legacy_login)
    VALUES (admin_id, confirmed_email, firebase_issuer, true)
    ON CONFLICT (profile_id) DO NOTHING;
  RETURN EXISTS (SELECT 1 FROM private.firebase_editorial_identities
    WHERE profile_id = admin_id AND verified_email = confirmed_email);
END;
$$;

CREATE FUNCTION public.list_firebase_memberships(admin_id uuid)
RETURNS TABLE (firebase_uid uuid, email text, display_name text, verified_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT invitation.firebase_uid, invitation.email, invitation.display_name, invitation.verified_at
  FROM private.firebase_editorial_invitations AS invitation
  WHERE invitation.verified_at IS NOT NULL AND invitation.decision IS NULL
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = admin_id AND is_active AND role = 'admin')
  ORDER BY invitation.verified_at, invitation.firebase_uid;
$$;

CREATE FUNCTION public.decide_firebase_membership(admin_id uuid, firebase_id uuid, assigned_role public.user_role, firebase_issuer text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  expected_email text;
BEGIN
  IF admin_id = firebase_id OR assigned_role = 'admin' THEN RETURN false; END IF;
  PERFORM 1 FROM public.profiles WHERE id = admin_id AND is_active AND role = 'admin' FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT email INTO expected_email FROM private.firebase_editorial_invitations
    WHERE firebase_uid = firebase_id AND verified_at IS NOT NULL AND decision IS NULL FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF assigned_role IS NOT NULL THEN
    PERFORM 1 FROM public.profiles WHERE id = firebase_id AND NOT is_active AND email = expected_email FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
    INSERT INTO private.firebase_editorial_identities (profile_id, verified_email, firebase_issuer)
      VALUES (firebase_id, expected_email, firebase_issuer);
    UPDATE public.profiles SET role = assigned_role, is_active = true WHERE id = firebase_id;
  END IF;
  UPDATE private.firebase_editorial_invitations
    SET decision = CASE WHEN assigned_role IS NULL THEN 'rejected' ELSE 'approved' END,
        decided_at = clock_timestamp()
    WHERE firebase_uid = firebase_id;
  INSERT INTO public.activity_log (actor_id, entity_type, entity_id, action, metadata)
  VALUES (admin_id, 'profile', firebase_id,
    CASE WHEN assigned_role IS NULL THEN 'join_rejected' ELSE 'join_approved' END,
    jsonb_build_object('role', assigned_role, 'provider', 'firebase'));
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_firebase_invitation_registration(text, uuid, text),
  public.link_existing_firebase_admin(uuid, text, text),
  public.record_firebase_membership(uuid, text), public.list_firebase_memberships(uuid),
  public.decide_firebase_membership(uuid, uuid, public.user_role, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_firebase_invitation_registration(text, uuid, text),
  public.link_existing_firebase_admin(uuid, text, text),
  public.record_firebase_membership(uuid, text), public.list_firebase_memberships(uuid),
  public.decide_firebase_membership(uuid, uuid, public.user_role, text) TO service_role;
COMMIT;
