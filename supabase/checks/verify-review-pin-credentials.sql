-- Verifies the deployed credential initializer with rolled-back fixtures.
BEGIN;

SELECT set_config('rawabet.test.pin.chief', gen_random_uuid()::text, true),
       set_config('rawabet.test.pin.editor', gen_random_uuid()::text, true);

INSERT INTO auth.users (id)
VALUES (current_setting('rawabet.test.pin.chief')::uuid),
       (current_setting('rawabet.test.pin.editor')::uuid);
UPDATE public.profiles SET role = 'editor_in_chief', is_active = true
WHERE id = current_setting('rawabet.test.pin.chief')::uuid;
UPDATE public.profiles SET role = 'editor', is_active = true
WHERE id = current_setting('rawabet.test.pin.editor')::uuid;

DO $$
BEGIN
  IF has_function_privilege('anon', 'public.initialize_review_pin(uuid,text)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.initialize_review_pin(uuid,text)', 'EXECUTE')
    OR has_table_privilege('authenticated', 'private.review_pin_credentials', 'SELECT') THEN
    RAISE EXCEPTION 'Review credentials must be accessible only to the application server';
  END IF;
END $$;

SET LOCAL ROLE service_role;
DO $$
DECLARE
  chief_id uuid := current_setting('rawabet.test.pin.chief')::uuid;
  editor_id uuid := current_setting('rawabet.test.pin.editor')::uuid;
  first_digest text := repeat('a',32) || ':' || repeat('b',64);
  second_digest text := repeat('c',32) || ':' || repeat('d',64);
BEGIN
  IF public.initialize_review_pin(editor_id, first_digest) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'An ordinary editor must not initialize a review PIN';
  END IF;
  IF public.initialize_review_pin(chief_id, first_digest) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'An active chief editor must be able to initialize a PIN';
  END IF;
  IF public.initialize_review_pin(chief_id, second_digest) IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Repeated initialization must not replace an existing PIN';
  END IF;
  IF (SELECT pin_digest FROM private.review_pin_credentials WHERE profile_id = chief_id)
    IS DISTINCT FROM first_digest THEN
    RAISE EXCEPTION 'The original credential must be preserved';
  END IF;
END $$;

ROLLBACK;
SELECT true AS review_pin_credentials_checks_passed;
