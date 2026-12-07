BEGIN;

DO $$
DECLARE
  manager uuid := gen_random_uuid();
  member uuid := gen_random_uuid();
  article uuid := gen_random_uuid();
  proof text := repeat('e', 64);
BEGIN
  IF has_function_privilege('anon', 'public.remove_editorial_member(uuid,uuid)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.remove_editorial_member(uuid,uuid)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.remove_editorial_member(uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Only the application server may remove a team member';
  END IF;

  INSERT INTO auth.users (id) VALUES (manager), (member);
  UPDATE public.profiles SET role = 'admin', is_active = true WHERE id = manager;
  UPDATE public.profiles SET role = 'writer', is_active = true WHERE id = member;
  INSERT INTO private.firebase_editorial_identities (profile_id, verified_email, firebase_issuer)
    VALUES (member, 'remove-fixture@example.invalid', 'https://securetoken.google.com/rawabet-fixture');
  INSERT INTO public.articles (id, title, slug, status, created_by)
    VALUES (article, 'Team removal fixture', 'removal-fixture-' || article, 'draft', member);
  IF NOT public.open_firebase_editorial_session(member, proof) THEN
    RAISE EXCEPTION 'Fixture member could not sign in';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', manager::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.profiles SET is_active = false, member_removed_at = clock_timestamp() WHERE id = member;
    RAISE EXCEPTION 'A direct request was able to bypass password confirmation';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  RESET ROLE;

  IF public.remove_editorial_member(manager, manager)
    OR public.remove_editorial_member(member, manager) THEN
    RAISE EXCEPTION 'Team removal must enforce role and self-removal safeguards';
  END IF;
  IF NOT public.remove_editorial_member(manager, member) THEN
    RAISE EXCEPTION 'An administrator must be able to remove a member';
  END IF;
  IF public.remove_editorial_member(manager, member) THEN
    RAISE EXCEPTION 'Retrying the removal must have no effect';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = member AND NOT is_active AND member_removed_at IS NOT NULL)
    OR NOT EXISTS (SELECT 1 FROM public.articles WHERE id = article AND created_by = member)
    OR public.check_firebase_editorial_session(proof, false) IS NOT NULL
    OR (SELECT count(*) FROM public.activity_log
        WHERE actor_id = manager AND entity_id = member AND action = 'removed_from_team') <> 1 THEN
    RAISE EXCEPTION 'Removal must revoke access, preserve work and write exactly one audit entry';
  END IF;
  BEGIN
    UPDATE public.profiles SET is_active = true WHERE id = member;
    RAISE EXCEPTION 'An ordinary update was able to reactivate a removed member';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END $$;

ROLLBACK;
SELECT true AS editorial_member_removal_checks_passed;
