import { createClient } from "@supabase/supabase-js";
import { connection, NextResponse } from "next/server";
import { getPublicSupabaseEnv, isSupabaseConfigured } from "@/lib/env";
import type { Database } from "@/types/database";

type HealthDatabaseStatus = "connected" | "unconfigured" | "error";

export async function GET() {
  await connection();

  const timestamp = new Date().toISOString();
  const headers = {
    "Cache-Control": "no-store",
  };

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        status: "ok",
        timestamp,
        app: "rawabet",
        database: "unconfigured" satisfies HealthDatabaseStatus,
      },
      { status: 200, headers }
    );
  }

  try {
    const { url, publishableKey } = getPublicSupabaseEnv();
    const supabase = createClient<Database>(url, publishableKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: {
        fetch: (input, init) =>
          fetch(input, {
            ...init,
            signal: init?.signal ?? AbortSignal.timeout(4000),
          }),
      },
    });

    const { error } = await supabase
      .from("axes")
      .select("id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json(
        {
          status: "degraded",
          timestamp,
          app: "rawabet",
          database: "error" satisfies HealthDatabaseStatus,
        },
        { status: 503, headers }
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        timestamp,
        app: "rawabet",
        database: "connected" satisfies HealthDatabaseStatus,
      },
      { status: 200, headers }
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        timestamp,
        app: "rawabet",
        database: "error" satisfies HealthDatabaseStatus,
      },
      { status: 503, headers }
    );
  }
}
