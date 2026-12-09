import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/client";

const auth = createAuthClient({ plugins: [passkeyClient()] });

export async function signInWithSavedPasskey() {
  const result = await auth.signIn.passkey();
  return Boolean(result.data);
}

export async function savePasskey() {
  const result = await auth.passkey.addPasskey();
  return Boolean(result.data);
}
