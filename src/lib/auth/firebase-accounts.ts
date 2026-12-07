const identityEndpoint = "https://identitytoolkit.googleapis.com/v1/";
const hostingTokenEndpoint = "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

export async function getFirebaseHostingToken(request: typeof fetch = fetch): Promise<string> {
  const response = await request(hostingTokenEndpoint, {
    headers: { "Metadata-Flavor": "Google" }, redirect: "error",
    cache: "no-store", signal: AbortSignal.timeout(3000),
  });
  if (!response.ok || response.headers.get("Metadata-Flavor") !== "Google") {
    throw new Error("Firebase hosting credentials are unavailable");
  }
  const { access_token: credential } = await response.json();
  if (typeof credential !== "string" || !credential) {
    throw new Error("Firebase hosting credentials are unavailable");
  }
  return credential;
}

interface FirebaseAccountConfig {
  projectId: string;
  apiKey: string;
  signInUrl?: string;
}

interface FirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

interface NewFirebaseAccount {
  uid: string;
  email: string;
  name: string;
  password: string;
}

export function createFirebaseAccounts(config: FirebaseAccountConfig, request: typeof fetch = fetch) {
  if (typeof window !== "undefined") throw new Error("Firebase account operations are server-only");

  async function post(method: string, body: Record<string, unknown>, hostingToken?: string) {
    const endpoint = new URL(`${identityEndpoint}accounts:${method}`);
    if (!hostingToken) endpoint.searchParams.set("key", config.apiKey);
    const headers = new Headers({ "Content-Type": "application/json" });
    if (hostingToken) headers.set("Authorization", `Bearer ${hostingToken}`);

    const response = await request(endpoint, {
      method: "POST", headers, body: JSON.stringify(body), redirect: "error",
      cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (response.status >= 500) throw new Error("Firebase Authentication is unavailable");
    return response.ok ? response.json() : null;
  }

  return {
    async create({ uid, email, name, password }: NewFirebaseAccount): Promise<boolean> {
      const created = await post("signUp", {
        targetProjectId: config.projectId,
        localId: uid,
        displayName: name,
        email,
        password,
        emailVerified: false,
      }, await getFirebaseHostingToken(request));
      return created?.localId === uid;
    },
    async signIn(email: string, password: string): Promise<FirebaseIdentity | null> {
      const result = await post("signInWithPassword", { email, password, returnSecureToken: true });
      if (typeof result?.idToken !== "string" || typeof result.localId !== "string") return null;
      const account = await post("lookup", { idToken: result.idToken });
      const user = account?.users?.[0];
      if (user?.localId !== result.localId || user?.email?.toLowerCase() !== email.toLowerCase() || user.disabled) {
        return null;
      }
      return { uid: user.localId, email: user.email, emailVerified: user.emailVerified === true, idToken: result.idToken };
    },
    async sendVerification(idToken: string): Promise<boolean> {
      if (!config.signInUrl) throw new Error("Firebase verification return URL is unavailable");
      return Boolean(await post("sendOobCode", {
        requestType: "VERIFY_EMAIL", idToken, continueUrl: config.signInUrl,
      }));
    },
    async verifyEmailCode(code: string): Promise<{ uid: string; email: string } | null> {
      const result = await post("update", { oobCode: code });
      return result?.emailVerified === true && typeof result.localId === "string" && typeof result.email === "string"
        ? { uid: result.localId, email: result.email }
        : null;
    },
    async getAccountByUid(uid: string): Promise<{ email: string; emailVerified: boolean } | null> {
      const account = await post("lookup", { localId: [uid], targetProjectId: config.projectId },
        await getFirebaseHostingToken(request));
      const user = account?.users?.[0];
      if (!user || user.localId !== uid || user.disabled || typeof user.email !== "string") return null;
      return { email: user.email, emailVerified: user.emailVerified === true };
    },
    async exchangeCustomToken(token: string): Promise<string | null> {
      const result = await post("signInWithCustomToken", { token, returnSecureToken: true });
      return typeof result?.idToken === "string" ? result.idToken : null;
    },
  };
}
