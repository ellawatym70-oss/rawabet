import { z } from "zod";

// Zod's dynamic code probe triggers CSP reports when these helpers run in the browser.
if (typeof window !== "undefined") z.config({ jitless: true });

const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined))
  .pipe(z.url().optional());

const publicSupabaseSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({
    message:
      "Missing or invalid NEXT_PUBLIC_SUPABASE_URL. Set it in .env.local or your deployment environment.",
  }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .trim()
    .min(1, {
      message:
        "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (sb_publishable_...). Set it in .env.local.",
    }),
});

const serverSupabaseSecretSchema = publicSupabaseSchema.extend({
  SUPABASE_SECRET_KEY: z
    .string()
    .trim()
    .min(1, {
      message:
        "Missing SUPABASE_SECRET_KEY (sb_secret_...). This variable is strictly server-only.",
    }),
});

/**
 * Returns the validated canonical public site URL when configured, or undefined
 * so static builds succeed cleanly before deployment variables are set.
 */
export function getPublicSiteUrl(): URL | undefined {
  const parsed = optionalUrlSchema.safeParse(process.env.NEXT_PUBLIC_SITE_URL);
  if (!parsed.success || !parsed.data) {
    return undefined;
  }
  return new URL(parsed.data);
}

/**
 * Checks whether the public Supabase URL and publishable key are configured
 * without throwing during unconfigured local builds or staging checks.
 */
export function isSupabaseConfigured(): boolean {
  const result = publicSupabaseSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  });
  return result.success;
}

/**
 * Validates and returns the public Supabase URL and publishable key at runtime.
 */
export function getPublicSupabaseEnv(): {
  url: string;
  publishableKey: string;
} {
  const parsed = publicSupabaseSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  });

  return {
    url: parsed.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: parsed.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

/**
 * Validates and returns server-only Supabase admin credentials.
 * Throws immediately if called from a browser context.
 */
export function getServerSupabaseSecretEnv(): {
  url: string;
  secretKey: string;
} {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: getServerSupabaseSecretEnv() cannot be called in a browser context."
    );
  }

  const parsed = serverSupabaseSecretSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? "",
  });

  return {
    url: parsed.NEXT_PUBLIC_SUPABASE_URL,
    secretKey: parsed.SUPABASE_SECRET_KEY,
  };
}
