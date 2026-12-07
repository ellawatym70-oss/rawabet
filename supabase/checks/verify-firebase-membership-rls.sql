-- Verify Firebase membership and the RLS gate with disposable accounts.
BEGIN;
SELECT set_config('rawabet.test.firebase.admin', gen_random_uuid()::text, true),
       set_config('rawabet.test.firebase.member', gen_random_uuid()::text, true);

DO $$
DECLARE
  admin_id uuid := current_setting('rawabet.test.firebase.admin')::uuid;
  member_id uuid := current_setting('rawabet.test.firebase.member')::uuid;
  member_email text := member_id::text || '@fixture.invalid';
  invite text := repeat('f',64);
  registration record;
BEGIN
  INSERT INTO auth.users (id, email) VALUES (admin_id, admin_id::text || '@fixture.invalid'), (member_id, member_email);
  UPDATE public.profiles SET role = 'admin', is_active = true WHERE id = admin_id;
  INSERT INTO private.firebase_editorial_invitations (email, token_digest, invited_by, expires_at, firebase_uid)
    VALUES (member_email, invite, admin_id, now() + interval '1 day', member_id);
  SELECT * INTO registration FROM public.reserve_firebase_invitation(invite);
  IF NOT public.complete_firebase_invitation_registration(invite, registration.lease, 'Firebase test member') THEN
    RAISE EXCEPTION 'The invite should be consumed for the registered account';
  END IF;
  IF public.decide_firebase_membership(admin_id, member_id, 'editor', 'https://securetoken.google.com/rawabet-fixture') THEN
    RAISE EXCEPTION 'Unverified membership must not be approved';
  END IF;
  IF public.record_firebase_membership(member_id, 'wrong@example.invalid') IS NOT NULL THEN
    RAISE EXCEPTION 'A different email cannot confirm membership';
  END IF;
  IF public.record_firebase_membership(member_id, member_email) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Verified email must create a pending request';
  END IF;
  IF NOT public.decide_firebase_membership(admin_id, member_id, 'editor', 'https://securetoken.google.com/rawabet-fixture') THEN
    RAISE EXCEPTION 'An admin must approve a verified membership';
  END IF;
  IF NOT public.open_firebase_editorial_session(member_id, repeat('b',64)) THEN
    RAISE EXCEPTION 'An approved Firebase member must receive a session';
  END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', jsonb_build_object(
  'sub', current_setting('rawabet.test.firebase.member'),
  'iss', 'https://supabase-fixture.invalid/auth/v1',
  'role', 'authenticated'
)::text, true);
DO $$
BEGIN
  IF public.current_user_role() IS NOT NULL THEN
    RAISE EXCEPTION 'A Firebase member must not receive editorial permissions through legacy authentication';
  END IF;
END $$;

SELECT set_config('request.jwt.claims', jsonb_build_object(
  'sub', current_setting('rawabet.test.firebase.member'),
  'iss', 'https://securetoken.google.com/rawabet-fixture',
  'role', 'authenticated'
)::text, true);
DO $$
BEGIN
  IF public.current_user_role() IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.profiles WHERE id = current_setting('rawabet.test.firebase.member')::uuid
  ) THEN
    RAISE EXCEPTION 'A plain Firebase token must not permit access';
  END IF;
END $$;

SELECT set_config('request.jwt.claims', jsonb_build_object(
  'sub', current_setting('rawabet.test.firebase.member'),
  'iss', 'https://securetoken.google.com/rawabet-fixture',
  'role', 'authenticated',
  'rawabet_studio_access', true,
  'rawabet_session', repeat('b',64)
)::text, true);
DO $$
BEGIN
  IF public.current_user_role() IS DISTINCT FROM 'editor'::public.user_role THEN
    RAISE EXCEPTION 'The authenticated session must receive the assigned role';
  END IF;
END $$;

RESET ROLE;
UPDATE private.firebase_editorial_sessions SET last_activity_at = statement_timestamp() - interval '1 hour'
  WHERE proof_digest = repeat('b',64);
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF public.current_user_role() IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.profiles WHERE id = current_setting('rawabet.test.firebase.member')::uuid
  ) THEN
    RAISE EXCEPTION 'An expired tab must lose database access even if its token still exists';
  END IF;
END $$;

ROLLBACK;
SELECT true AS firebase_membership_rls_checks_passed;
