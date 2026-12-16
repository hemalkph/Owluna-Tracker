// The web preview has no native Google sign in; the button stays hidden there.
export const googleAvailable = false;

export async function signInWithGoogle(): Promise<string | null> {
  return null;
}

export async function forgetGoogleAccount() {}
