BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE private.editorial_invitations (
  email text PRIMARY KEY,
  token_digest text NOT NULL UNIQUE CHECK (token_digest ~ '^[a-f0-9]{64}$'),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'pending', 'approved', 'rejected')),
  expires_at timestamptz NOT NULL,
  requested_at timestamptz,
  decided_at timestamptz
);
CREATE UNIQUE INDEX editorial_invitations_profile_idx ON private.editorial_invitations (profile_id) WHERE profile_id IS NOT NULL;
ALTER TABLE private.editorial_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.editorial_invitations FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.create_editorial_invitation(admin_id uuid, invited_email text, invitation_digest text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = admin_id AND role = 'admin' AND is_active FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF invited_email IS NULL OR invited_email <> lower(btrim(invited_email)) OR (
    EXISTS (SELECT 1 FROM auth.users AS account JOIN public.profiles AS profile ON profile.id = account.id
      WHERE lower(account.email) = invited_email AND profile.is_active)
  ) THEN RETURN false; END IF;

  INSERT INTO private.editorial_invitations AS invitation (email, token_digest, invited_by, expires_at)
  VALUES (invited_email, invitation_digest, admin_id, clock_timestamp() + interval '7 days')
  ON CONFLICT (email) DO UPDATE
    SET token_digest = EXCLUDED.token_digest, invited_by = EXCLUDED.invited_by,
        expires_at = EXCLUDED.expires_at, status = 'invited', profile_id = NULL,
        requested_at = NULL, decided_at = NULL
    WHERE invitation.status IN ('invited', 'rejected');
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.find_editorial_invitation(invitation_digest text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT email FROM private.editorial_invitations
  WHERE token_digest = invitation_digest AND status = 'invited' AND expires_at > now();
$$;

CREATE FUNCTION public.submit_editorial_request(account_id uuid, invitation_digest text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target private.editorial_invitations%ROWTYPE;
BEGIN
  SELECT * INTO target FROM private.editorial_invitations WHERE token_digest = invitation_digest FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users WHERE id = account_id
      AND lower(email) = target.email AND email_confirmed_at IS NOT NULL
  ) THEN RETURN 'wrong_account'; END IF;
  IF target.profile_id = account_id AND target.status <> 'invited' THEN RETURN target.status; END IF;
  IF target.status <> 'invited' OR target.expires_at <= clock_timestamp() THEN RETURN 'invalid'; END IF;
  PERFORM 1 FROM public.profiles WHERE id = account_id AND NOT is_active FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;

  UPDATE private.editorial_invitations SET status = 'pending', profile_id = account_id, requested_at = clock_timestamp()
  WHERE email = target.email;
  RETURN 'pending';
END;
$$;

CREATE FUNCTION public.list_editorial_requests(admin_id uuid)
RETURNS TABLE (profile_id uuid, email text, full_name text, requested_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT invitation.profile_id, invitation.email, profile.full_name, invitation.requested_at
  FROM private.editorial_invitations AS invitation
  JOIN public.profiles AS profile ON profile.id = invitation.profile_id
  WHERE invitation.status = 'pending'
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = admin_id AND role = 'admin' AND is_active)
  ORDER BY invitation.requested_at, invitation.profile_id;
$$;

CREATE FUNCTION public.decide_editorial_request(
  admin_id uuid, target_id uuid, assigned_role public.user_role
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target private.editorial_invitations%ROWTYPE;
BEGIN
  IF admin_id = target_id OR assigned_role = 'admin' THEN RETURN false; END IF;
  PERFORM 1 FROM public.profiles WHERE id = admin_id AND role = 'admin' AND is_active FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  SELECT * INTO target FROM private.editorial_invitations
    WHERE profile_id = target_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM 1 FROM public.profiles WHERE id = target_id AND NOT is_active FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF assigned_role IS NOT NULL THEN
    PERFORM 1 FROM auth.users WHERE id = target_id AND lower(email) = target.email
      AND email_confirmed_at IS NOT NULL FOR SHARE;
    IF NOT FOUND THEN RETURN false; END IF;
  END IF;

  UPDATE private.editorial_invitations
    SET status = CASE WHEN assigned_role IS NULL THEN 'rejected' ELSE 'approved' END, decided_at = clock_timestamp()
    WHERE email = target.email;
  IF assigned_role IS NOT NULL THEN
    UPDATE public.profiles SET role = assigned_role, is_active = true, can_review_facts = false WHERE id = target_id;
  END IF;
  INSERT INTO public.activity_log (actor_id, entity_type, entity_id, action, metadata)
  VALUES (admin_id, 'profile', target_id,
    CASE WHEN assigned_role IS NULL THEN 'join_rejected' ELSE 'join_approved' END,
    jsonb_build_object('role', assigned_role));
  RETURN true;
END;
$$;

CREATE FUNCTION private.guard_invited_profile_activation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT OLD.is_active AND NEW.is_active AND EXISTS (
    SELECT 1 FROM private.editorial_invitations AS invitation
    WHERE invitation.status <> 'approved'
      AND (invitation.profile_id = NEW.id OR invitation.email = lower(NEW.email))
  ) THEN
    RAISE EXCEPTION 'Review the invitation before activating this profile' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER profiles_guard_invited_activation BEFORE UPDATE OF is_active ON public.profiles
FOR EACH ROW EXECUTE FUNCTION private.guard_invited_profile_activation();

REVOKE ALL ON FUNCTION private.guard_invited_profile_activation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_editorial_invitation(uuid, text, text),
  public.find_editorial_invitation(text), public.submit_editorial_request(uuid, text),
  public.list_editorial_requests(uuid), public.decide_editorial_request(uuid, uuid, public.user_role)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_editorial_invitation(uuid, text, text),
  public.find_editorial_invitation(text), public.submit_editorial_request(uuid, text),
  public.list_editorial_requests(uuid), public.decide_editorial_request(uuid, uuid, public.user_role)
TO service_role;
COMMIT;
