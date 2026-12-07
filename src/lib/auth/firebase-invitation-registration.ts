export interface FirebaseInvitationReservation {
  uid: string;
  email: string;
  lease: string;
  suggestedName?: string;
}

interface RegistrationInput {
  invite: string;
  name: string;
  password: string;
}

interface RegistrationDependencies {
  reserve(invite: string): Promise<FirebaseInvitationReservation | null>;
  create(account: { uid: string; email: string; name: string; password: string }): Promise<boolean>;
  signIn(email: string, password: string): Promise<{ uid: string; email: string; idToken: string } | null>;
  finalize(invite: string, lease: string, name: string): Promise<boolean>;
  release(invite: string, lease: string): Promise<void>;
  sendVerification(idToken: string): Promise<boolean>;
}

export type FirebaseRegistrationResult =
  | "invalid_invitation" | "unavailable" | "verification_sent" | "verification_required";

export async function registerInvitedFirebaseAccount(
  input: RegistrationInput, dependencies: RegistrationDependencies,
): Promise<FirebaseRegistrationResult> {
  const { invite, password } = input;
  const name = input.name.trim();
  if (name.length < 2 || name.length > 100 || password.length < 8 || password.length > 128) {
    return "invalid_invitation";
  }

  let reservation: FirebaseInvitationReservation | null;
  try {
    reservation = await dependencies.reserve(invite);
  } catch {
    return "unavailable";
  }
  if (!reservation) return "invalid_invitation";
  const { uid, email, lease } = reservation;
  const displayName = reservation.suggestedName ?? name;

  let identity;
  try {
    // A previous attempt may have created the Firebase account before the DB write succeeded.
    await dependencies.create({ uid, email, name: displayName, password });
    identity = await dependencies.signIn(email, password);
    if (identity?.uid !== uid || identity.email.toLowerCase() !== email ||
        !await dependencies.finalize(invite, lease, displayName)) {
      return "unavailable";
    }
  } catch {
    return "unavailable";
  } finally {
    // This only clears the same active reservation. Finalized invitations remain spent.
    await dependencies.release(invite, lease).catch(() => {});
  }

  try {
    return await dependencies.sendVerification(identity.idToken) ? "verification_sent" : "verification_required";
  } catch {
    return "verification_required";
  }
}
