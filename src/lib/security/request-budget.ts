import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { getServerSupabaseSecretEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

type BudgetScope = "login" | "search";
type BudgetResult =
  | { status: "allowed" }
  | { status: "limited"; retryAfter: number }
  | { status: "unavailable" };

export async function checkRequestBudget(
  scope: BudgetScope,
  requestHeaders: Headers
): Promise<BudgetResult> {
  // The deployment ingress must replace this header with one verified client IP.
  const header = process.env.RAWABET_RATE_LIMIT_IP_HEADER?.trim();
  if (!header) return { status: "allowed" };

  try {
    const ip = requestHeaders.get(header)?.trim() ?? "";
    const family = isIP(ip);
    if (!family) return { status: "unavailable" };
    const address = family === 6 ? new URL(`http://[${ip}]`).hostname : ip;
    const { secretKey } = getServerSupabaseSecretEnv();
    const digest = createHmac("sha256", secretKey)
      .update(`rawabet-rate-limit:${scope}:${address}`)
      .digest("hex");
    const { data, error } = await createAdminClient()
      .rpc("consume_request_budget", { request_scope: scope, client_digest: digest })
      .abortSignal(AbortSignal.timeout(3000));

    if (error || data === null || !Number.isInteger(data) || data < 0) {
      return { status: "unavailable" };
    }
    return data === 0 ? { status: "allowed" } : { status: "limited", retryAfter: data };
  } catch {
    return { status: "unavailable" };
  }
}
