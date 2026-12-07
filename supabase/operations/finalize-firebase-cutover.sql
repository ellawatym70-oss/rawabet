-- Run only after the owner verifies Firebase sign-in for the administrator and editor-in-chief.
BEGIN;
SET LOCAL lock_timeout = '5s';

LOCK TABLE public.profiles, private.firebase_editorial_identities IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.profiles AS profile
    WHERE profile.is_active AND NOT EXISTS (
      SELECT 1 FROM private.firebase_editorial_identities AS identity
      WHERE identity.profile_id = profile.id
    )
  ) THEN
    RAISE EXCEPTION 'Active accounts without Firebase must be migrated before cutover';
  END IF;
  IF (SELECT count(DISTINCT role) FROM public.profiles
      WHERE is_active AND role IN ('admin', 'editor_in_chief')) <> 2 THEN
    RAISE EXCEPTION 'Cutover requires an active administrator and editor-in-chief';
  END IF;

  UPDATE private.firebase_editorial_identities SET allow_legacy_login = false WHERE allow_legacy_login;
END $$;

COMMIT;

SELECT NOT EXISTS (
  SELECT 1 FROM private.firebase_editorial_identities WHERE allow_legacy_login
) AS legacy_access_closed;
