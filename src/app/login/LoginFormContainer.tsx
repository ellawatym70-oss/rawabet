"use client";

import { useSearchParams } from "next/navigation";
import { safeRedirectPath } from "@/lib/auth/rbac";
import { LoginForm } from "./LoginForm";

export function LoginFormContainer({ firebaseEnabled, legacyAllowed }: { firebaseEnabled: boolean; legacyAllowed: boolean }) {
  const params = useSearchParams();
  const candidate = safeRedirectPath(params.get("next"), "/studio");
  return <LoginForm nextPath={candidate === "/login" ? "/studio" : candidate}
    firebaseEnabled={firebaseEnabled} legacyAllowed={legacyAllowed} />;
}
