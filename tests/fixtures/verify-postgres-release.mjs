import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

const packageDir = process.env.RAWABET_PGLITE_DIR;
assert.ok(packageDir, "Set RAWABET_PGLITE_DIR to the disposable PGlite installation");
const { PGlite } = await import(pathToFileURL(join(packageDir, "dist", "index.js")).href);
const { pg_trgm } = await import(pathToFileURL(join(packageDir, "dist", "contrib", "pg_trgm.js")).href);
const database = await PGlite.create({ extensions: { pg_trgm } });

try {
  // Stand-ins for the managed Supabase schemas. All application DDL below is real Postgres.
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (
      id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb
    );
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
      SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
    $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), auth.jwt()->>'sub')::uuid
    $$;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects (bucket_id text, name text, owner uuid);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
    GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated, service_role;

    CREATE SCHEMA cron;
    CREATE TABLE cron.job (jobname text PRIMARY KEY, schedule text, command text, active boolean DEFAULT true);
    CREATE FUNCTION cron.schedule(job_name text, job_interval text, job_command text)
    RETURNS bigint LANGUAGE sql AS $$
      INSERT INTO cron.job (jobname, schedule, command) VALUES (job_name, job_interval, job_command)
      ON CONFLICT (jobname) DO UPDATE SET schedule = EXCLUDED.schedule, command = EXCLUDED.command
      RETURNING 1::bigint
    $$;
  `);

  const migrationsUrl = new URL("../../supabase/migrations/", import.meta.url);
  const migrations = (await readdir(migrationsUrl)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of migrations) {
    const sql = await readFile(new URL(file, migrationsUrl), "utf8");
    try {
      // PGlite does not run background workers. Cron registration is checked against the fixture above.
      await database.exec(sql.replace(/^CREATE EXTENSION IF NOT EXISTS pg_cron[^;]*;/m, ""));
    } catch (error) {
      throw new Error(`Migration ${file}: ${error.message}`, { cause: error });
    }
  }
  console.log(`Applied ${migrations.length} migrations to isolated PostgreSQL`);

  for (const [file, flag] of [
    ["verify-editorial-invitations.sql", "editorial_invitation_checks_passed"],
    ["verify-review-pin-credentials.sql", "review_pin_credentials_checks_passed"],
    ["verify-firebase-invitation-reservations.sql", "firebase_invitation_reservation_checks_passed"],
    ["verify-firebase-editorial-sessions.sql", "firebase_editorial_session_checks_passed"],
    ["verify-firebase-membership-rls.sql", "firebase_membership_rls_checks_passed"],
    ["verify-article-trash.sql", "article_trash_checks_passed"],
    ["verify-scheduled-publication.sql", "scheduled_publication_checks_passed"],
    ["verify-protected-article-editions.sql", "protected_article_editions_checks_passed"],
    ["verify-editorial-member-removal.sql", "editorial_member_removal_checks_passed"],
  ]) {
    const sql = await readFile(new URL(`../../supabase/checks/${file}`, import.meta.url), "utf8");
    try {
      const results = await database.exec(sql);
      assert.equal(results.at(-1).rows[0][flag], true);
    } catch (error) {
      throw new Error(`Check ${file}: ${error.message}`, { cause: error });
    }
    console.log(`Passed ${file}`);
  }
} finally {
  await database.close();
}
