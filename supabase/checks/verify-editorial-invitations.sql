-- Run in a test project after the editorial invitations migration.
BEGIN;

DO $$
DECLARE
  admin_id uuid := gen_random_uuid();
  chief_id uuid := gen_random_uuid();
  rejected_id uuid := gen_random_uuid();
  chief_email text := chief_id::text || '@fixture.invalid';
  rejected_email text := rejected_id::text || '@fixture.invalid';
  first_digest text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  chief_digest text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  rejected_digest text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
BEGIN
  IF has_function_privilege('anon', 'public.find_editorial_invitation(text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.decide_editorial_request(uuid,uuid,public.user_role)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'private.editorial_invitations', 'SELECT') THEN
    RAISE EXCEPTION 'Invitation data and decisions must be server-only';
  END IF;
  INSERT INTO auth.users (id, email, email_confirmed_at)
  VALUES (admin_id, admin_id::text || '@fixture.invalid', now()),
         (chief_id, chief_email, NULL),
         (rejected_id, rejected_email, now());
  UPDATE public.profiles SET role = 'admin', is_active = true WHERE id = admin_id;

  IF public.create_editorial_invitation(chief_id, chief_email, first_digest) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Unprivileged account cannot create an invitation';
  END IF;
  IF public.create_editorial_invitation(admin_id, chief_email, first_digest) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Administrator must be able to issue an invitation';
  END IF;
  IF public.create_editorial_invitation(admin_id, chief_email, chief_digest) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Administrator must be able to issue and replace an unused invitation';
  END IF;
  IF public.find_editorial_invitation(first_digest) IS NOT NULL
    OR public.find_editorial_invitation(chief_digest) IS DISTINCT FROM chief_email THEN
    RAISE EXCEPTION 'A replacement must invalidate the original link';
  END IF;
  IF public.submit_editorial_request(chief_id, chief_digest) IS DISTINCT FROM 'wrong_account'
    OR public.submit_editorial_request(rejected_id, chief_digest) IS DISTINCT FROM 'wrong_account' THEN
    RAISE EXCEPTION 'Unconfirmed and mismatched email must be rejected';
  END IF;
  UPDATE auth.users SET email_confirmed_at = now() WHERE id = chief_id;
  IF public.submit_editorial_request(chief_id, chief_digest) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'A confirmed invited account must create a request';
  END IF;
  IF public.submit_editorial_request(chief_id, chief_digest) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'A repeated submission must be idempotent';
  END IF;
  IF (SELECT count(*) FROM public.list_editorial_requests(admin_id) WHERE profile_id = chief_id) <> 1 THEN
    RAISE EXCEPTION 'A confirmed invited account must create exactly one request';
  END IF;
  BEGIN
    UPDATE public.profiles SET is_active = true WHERE id = chief_id;
    RAISE EXCEPTION 'Direct activation bypassed invitation approval';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  IF public.decide_editorial_request(admin_id, chief_id, 'admin') IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Approval must select an editorial role';
  END IF;
  IF public.decide_editorial_request(admin_id, chief_id, 'editor_in_chief') IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Approval must grant the assigned role';
  END IF;
  IF public.decide_editorial_request(admin_id, chief_id, NULL) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'A completed request cannot be decided twice';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = chief_id AND role = 'editor_in_chief' AND is_active)
    OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = admin_id AND role = 'admin' AND is_active) THEN
    RAISE EXCEPTION 'Approval must activate only the invited account with its assigned role';
  END IF;

  IF public.create_editorial_invitation(admin_id, rejected_email, rejected_digest) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Cannot create the rejection fixture';
  END IF;
  UPDATE private.editorial_invitations SET expires_at = now() - interval '1 hour' WHERE email = rejected_email;
  IF public.submit_editorial_request(rejected_id, rejected_digest) IS DISTINCT FROM 'invalid' THEN
    RAISE EXCEPTION 'Expired invitations must not be accepted';
  END IF;
  UPDATE private.editorial_invitations SET expires_at = now() + interval '1 hour' WHERE email = rejected_email;
  IF public.submit_editorial_request(rejected_id, rejected_digest) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Valid invitation must accept the rejection fixture';
  END IF;
  IF public.decide_editorial_request(admin_id, rejected_id, NULL) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Administrator must be able to reject a pending request';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = rejected_id AND is_active) THEN
    RAISE EXCEPTION 'Rejection must leave the invited account inactive';
  END IF;
END $$;

ROLLBACK;
SELECT true AS editorial_invitation_checks_passed;
