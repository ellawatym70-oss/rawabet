-- Run after 202612040001 in the development SQL Editor. The test rolls back its counters.
BEGIN;

SET LOCAL ROLE service_role;
DO $$
DECLARE
  fixture_digest text := repeat(md5(gen_random_uuid()::text), 2);
  result integer;
BEGIN
  IF extract(epoch FROM clock_timestamp())::bigint % 60 >= 55 THEN
    RAISE EXCEPTION 'The test window is about to reset. Run this check again in a few seconds.';
  END IF;
  FOR attempt IN 1..10 LOOP
    IF public.consume_request_budget('login', fixture_digest) <> 0 THEN
      RAISE EXCEPTION 'A login attempt within the budget was denied';
    END IF;
  END LOOP;
  result := public.consume_request_budget('login', fixture_digest);
  IF result NOT BETWEEN 1 AND 300 THEN
    RAISE EXCEPTION 'The extra login attempt did not receive a retry time';
  END IF;
  FOR attempt IN 1..60 LOOP
    IF public.consume_request_budget('search', fixture_digest) <> 0 THEN
      RAISE EXCEPTION 'A search request within the budget was denied';
    END IF;
  END LOOP;
  result := public.consume_request_budget('search', fixture_digest);
  IF result NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'The extra search request did not receive a retry time';
  END IF;
END;
$$;

RESET ROLE;
SELECT
  NOT has_function_privilege('anon', 'public.consume_request_budget(text,text)', 'EXECUTE')
    AS anonymous_blocked,
  NOT has_function_privilege('authenticated', 'public.consume_request_budget(text,text)', 'EXECUTE')
    AS signed_in_blocked,
  has_function_privilege('service_role', 'public.consume_request_budget(text,text)', 'EXECUTE')
    AS server_allowed,
  true AS budget_behavior_passed;
ROLLBACK;
