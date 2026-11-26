import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    return;
  }
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIdx = token.indexOf("=");
    if (eqIdx !== -1) {
      args[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      args[token.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function slugifyAdminBase(name, id) {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const suffix = id.replace(/-/g, "").slice(0, 8);
  return ascii ? `${ascii}-${suffix}` : `admin-${suffix}`;
}

async function findUserByEmail(supabase, email) {
  const target = email.toLowerCase();
  let page = 1;
  const perPage = 200;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Failed to list auth users: ${error.message}`);
    }
    const found = data.users.find(
      (u) => (u.email ?? "").toLowerCase() === target
    );
    if (found) return found;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  loadLocalEnv();

  const cli = parseCliArgs(process.argv.slice(2));
  const email = (cli.email ?? process.env.BOOTSTRAP_ADMIN_EMAIL ?? "").trim();
  const fullName = (cli.name ?? process.env.BOOTSTRAP_ADMIN_NAME ?? "").trim();
  const password = cli.password ?? process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";

  if (!email || !email.includes("@")) {
    console.error(
      "Usage: npm run bootstrap:admin -- --email admin@example.com --name \"Admin Name\" --password \"StrongPassword!\""
    );
    process.exit(1);
  }
  if (!fullName) {
    console.error("Missing --name (or BOOTSTRAP_ADMIN_NAME).");
    process.exit(1);
  }
  if (!password || password.length < 8) {
    console.error(
      "Missing or too-short --password (or BOOTSTRAP_ADMIN_PASSWORD). Minimum 8 characters."
    );
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !secretKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in environment/.env.local."
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let userId = null;
  const existing = await findUserByEmail(supabase, email);

  if (existing) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: {
        ...(existing.user_metadata ?? {}),
        full_name: fullName,
      },
    });
    if (error || !data.user) {
      throw new Error(`Failed to update existing auth user: ${error?.message}`);
    }
    userId = data.user.id;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !data.user) {
      throw new Error(`Failed to create auth user: ${error?.message}`);
    }
    userId = data.user.id;
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("slug")
    .eq("id", userId)
    .maybeSingle();

  const slug = existingProfile?.slug || slugifyAdminBase(fullName, userId);

  const { error: upsertError } = await supabase.from("profiles").upsert(
    {
      id: userId,
      full_name: fullName,
      slug,
      email,
      role: "admin",
      can_review_facts: true,
      is_active: true,
    },
    { onConflict: "id" }
  );

  if (upsertError) {
    throw new Error(`Failed to upsert admin profile: ${upsertError.message}`);
  }

  console.log(
    `Bootstrap admin ready: id=${userId} email=${email} role=admin is_active=true can_review_facts=true`
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
