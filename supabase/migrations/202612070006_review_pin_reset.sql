BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE FUNCTION public.reset_review_pin(actor_id uuid, digest text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = actor_id AND is_active AND role = 'editor_in_chief' FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE private.review_pin_credentials SET pin_digest = digest WHERE profile_id = actor_id;
  RETURN FOUND;
END;
$$;
GRANT UPDATE (pin_digest) ON private.review_pin_credentials TO service_role;
REVOKE ALL ON FUNCTION public.reset_review_pin(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_review_pin(uuid, text) TO service_role;
COMMIT;
