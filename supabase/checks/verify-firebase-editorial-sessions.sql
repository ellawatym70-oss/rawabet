-- Run after the Firebase editorial sessions migration. All fixtures roll back.
BEGIN;

DO $$
DECLARE
  member_id uuid := gen_random_uuid();
  proof text := repeat('a', 64);
  initial_activity timestamptz;
BEGIN
  IF has_function_privilege('authenticated', 'public.check_firebase_editorial_session(text,boolean)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'private.firebase_editorial_sessions', 'SELECT') THEN
    RAISE EXCEPTION 'Session state must be restricted to the server';
  END IF;
  INSERT INTO auth.users (id) VALUES (member_id);
  INSERT INTO private.firebase_editorial_identities (profile_id, verified_email, firebase_issuer)
    VALUES (member_id, 'session-fixture@example.invalid', 'https://securetoken.google.com/rawabet-fixture');

  IF public.open_firebase_editorial_session(member_id, proof) THEN
    RAISE EXCEPTION 'Pending accounts must not receive an editorial session';
  END IF;
  UPDATE public.profiles SET is_active = true WHERE id = member_id;
  IF NOT public.open_firebase_editorial_session(member_id, proof) THEN
    RAISE EXCEPTION 'An approved verified account must receive an editorial session';
  END IF;

  UPDATE private.firebase_editorial_sessions SET last_activity_at = clock_timestamp() - interval '59 minutes'
    WHERE proof_digest = proof RETURNING last_activity_at INTO initial_activity;
  IF public.check_firebase_editorial_session(proof, false) IS DISTINCT FROM member_id THEN
    RAISE EXCEPTION 'Checking a tab within the activity window should succeed across reload';
  END IF;
  IF (SELECT last_activity_at FROM private.firebase_editorial_sessions WHERE proof_digest = proof)
    IS DISTINCT FROM initial_activity THEN
    RAISE EXCEPTION 'Background checks must not renew the session';
  END IF;
  IF public.check_firebase_editorial_session(proof, true) IS DISTINCT FROM member_id THEN
    RAISE EXCEPTION 'Real activity can renew an unexpired session';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM private.firebase_editorial_sessions WHERE proof_digest = proof
    AND last_activity_at > initial_activity) THEN
    RAISE EXCEPTION 'Real activity must advance the activity timestamp';
  END IF;
  UPDATE private.firebase_editorial_sessions SET last_activity_at = clock_timestamp() - interval '60 minutes'
    WHERE proof_digest = proof;
  IF public.check_firebase_editorial_session(proof, true) IS NOT NULL THEN
    RAISE EXCEPTION 'Activity cannot resume an expired session';
  END IF;

  proof := repeat('b', 64);
  IF NOT public.open_firebase_editorial_session(member_id, proof) THEN
    RAISE EXCEPTION 'An approved member must be able to open a new session';
  END IF;
  UPDATE public.profiles SET is_active = false WHERE id = member_id;
  IF public.check_firebase_editorial_session(proof, false) IS NOT NULL THEN
    RAISE EXCEPTION 'Deactivation must revoke access without waiting for token expiry';
  END IF;
  UPDATE public.profiles SET is_active = true WHERE id = member_id;
  IF public.check_firebase_editorial_session(proof, false) IS NOT NULL THEN
    RAISE EXCEPTION 'Reactivation must not resurrect an old session';
  END IF;

  proof := repeat('c', 64);
  IF NOT public.open_firebase_editorial_session(member_id, proof) THEN
    RAISE EXCEPTION 'An active member must be able to sign back in';
  END IF;
  PERFORM public.close_firebase_editorial_session(proof);
  IF public.check_firebase_editorial_session(proof, false) IS NOT NULL THEN
    RAISE EXCEPTION 'Signing out must revoke the tab proof';
  END IF;
END $$;

ROLLBACK;
SELECT true AS firebase_editorial_session_checks_passed;
