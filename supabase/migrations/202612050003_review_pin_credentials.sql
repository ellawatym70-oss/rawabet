BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TABLE private.review_pin_credentials (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  pin_digest text NOT NULL CHECK (pin_digest ~ '^[0-9a-f]{32}:[0-9a-f]{64}$')
);
ALTER TABLE private.review_pin_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.review_pin_credentials FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON private.review_pin_credentials TO service_role;

CREATE FUNCTION public.initialize_review_pin(actor_id uuid, digest text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  PERFORM 1 FROM public.profiles
  WHERE id = actor_id AND is_active AND role = 'editor_in_chief'
  FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO private.review_pin_credentials (profile_id, pin_digest)
  VALUES (actor_id, digest)
  ON CONFLICT (profile_id) DO NOTHING;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_review_pin(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_review_pin(uuid, text) TO service_role;
COMMIT;
