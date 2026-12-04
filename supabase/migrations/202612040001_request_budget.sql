-- Shared counters for the application. Only the server role can consume a budget.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE TABLE private.request_budget (
  scope text NOT NULL CHECK (scope IN ('login', 'search')),
  client_digest text NOT NULL CHECK (client_digest ~ '^[0-9a-f]{64}$'),
  window_start bigint NOT NULL,
  hits integer NOT NULL CHECK (hits > 0),
  PRIMARY KEY (scope, client_digest)
);
CREATE INDEX request_budget_window_start_idx ON private.request_budget (window_start);
ALTER TABLE private.request_budget ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.request_budget FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON private.request_budget TO service_role;

CREATE FUNCTION public.consume_request_budget(request_scope text, client_digest text)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
DECLARE
  window_seconds integer;
  max_hits integer;
  current_second bigint;
  bucket_start bigint;
  accepted boolean;
BEGIN
  CASE request_scope
    WHEN 'login' THEN window_seconds := 300; max_hits := 10;
    WHEN 'search' THEN window_seconds := 60; max_hits := 60;
    ELSE RAISE EXCEPTION 'Unknown request budget scope' USING ERRCODE = '22023';
  END CASE;
  current_second := floor(extract(epoch FROM clock_timestamp()))::bigint;
  bucket_start := current_second - current_second % window_seconds;

  INSERT INTO private.request_budget AS budget (scope, client_digest, window_start, hits)
  VALUES (request_scope, consume_request_budget.client_digest, bucket_start, 1)
  ON CONFLICT ON CONSTRAINT request_budget_pkey DO UPDATE
    SET window_start = EXCLUDED.window_start,
        hits = CASE WHEN budget.window_start < EXCLUDED.window_start THEN 1 ELSE budget.hits + 1 END
    WHERE budget.window_start < EXCLUDED.window_start
       OR (budget.window_start = EXCLUDED.window_start AND budget.hits < max_hits)
  RETURNING true INTO accepted;

  IF accepted THEN RETURN 0; END IF;
  RETURN greatest(1, (bucket_start + window_seconds - current_second)::integer);
END;
$$;
REVOKE ALL ON FUNCTION public.consume_request_budget(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_request_budget(text, text) TO service_role;
COMMIT;
