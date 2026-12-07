-- Run after the Firebase invitation migration. Fixtures are rolled back.
BEGIN;

DO $$
DECLARE
  admin_id uuid := gen_random_uuid();
  first_digest text := repeat('a', 64);
  new_digest text := repeat('b', 64);
  invited_email text := admin_id::text || '@fixture.invalid';
  first_claim record;
  next_claim record;
BEGIN
  IF has_function_privilege('authenticated', 'public.reserve_firebase_invitation(text)', 'EXECUTE')
    OR has_table_privilege('anon', 'private.firebase_editorial_invitations', 'SELECT') THEN
    RAISE EXCEPTION 'Invitation reservations must be restricted to the server';
  END IF;
  INSERT INTO auth.users (id) VALUES (admin_id);
  UPDATE public.profiles SET role = 'admin', is_active = true WHERE id = admin_id;

  IF NOT public.issue_firebase_invitation(admin_id, invited_email, first_digest) THEN
    RAISE EXCEPTION 'Administrator must be able to create an invitation';
  END IF;
  SELECT * INTO first_claim FROM public.reserve_firebase_invitation(first_digest);
  IF first_claim.firebase_uid IS NULL OR first_claim.email <> invited_email THEN
    RAISE EXCEPTION 'A reservation must bind email and a stable Firebase account ID';
  END IF;
  IF EXISTS (SELECT 1 FROM public.reserve_firebase_invitation(first_digest)) THEN
    RAISE EXCEPTION 'A second reservation must be blocked while the first is active';
  END IF;
  IF public.issue_firebase_invitation(admin_id, invited_email, new_digest) THEN
    RAISE EXCEPTION 'An active reservation must not be replaced';
  END IF;
  IF public.complete_firebase_invitation(first_digest, gen_random_uuid()) THEN
    RAISE EXCEPTION 'A different lease cannot consume a reservation';
  END IF;
  PERFORM public.release_firebase_invitation(first_digest, first_claim.lease);
  IF NOT public.issue_firebase_invitation(admin_id, invited_email, new_digest) THEN
    RAISE EXCEPTION 'Administrator must be able to replace an unused invitation';
  END IF;
  IF EXISTS (SELECT 1 FROM public.reserve_firebase_invitation(first_digest)) THEN
    RAISE EXCEPTION 'The rotated invitation must be invalid';
  END IF;
  UPDATE private.firebase_editorial_invitations SET expires_at = clock_timestamp() - interval '1 second'
    WHERE token_digest = new_digest;
  IF EXISTS (SELECT 1 FROM public.reserve_firebase_invitation(new_digest)) THEN
    RAISE EXCEPTION 'An expired invitation must not reserve a registration';
  END IF;
  UPDATE private.firebase_editorial_invitations SET expires_at = clock_timestamp() + interval '1 minute'
    WHERE token_digest = new_digest;
  SELECT * INTO next_claim FROM public.reserve_firebase_invitation(new_digest);
  IF next_claim.firebase_uid IS DISTINCT FROM first_claim.firebase_uid THEN
    RAISE EXCEPTION 'A replacement must retain the same account identity';
  END IF;
  IF NOT public.complete_firebase_invitation(new_digest, next_claim.lease) THEN
    RAISE EXCEPTION 'A valid lease must be consumable';
  END IF;
  PERFORM public.release_firebase_invitation(new_digest, next_claim.lease);
  IF EXISTS (SELECT 1 FROM public.reserve_firebase_invitation(new_digest))
    OR public.issue_firebase_invitation(admin_id, invited_email, first_digest) THEN
    RAISE EXCEPTION 'A consumed registration cannot be redeemed or reissued';
  END IF;
END $$;

ROLLBACK;
SELECT true AS firebase_invitation_reservation_checks_passed;
