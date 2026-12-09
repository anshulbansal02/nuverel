import { createClientOnlyFn } from "@tanstack/react-start";

export const signInWithSavedPasskey = createClientOnlyFn(async () =>
  (await import("./passkey.client")).signInWithSavedPasskey(),
);

export const savePasskey = createClientOnlyFn(async () =>
  (await import("./passkey.client")).savePasskey(),
);

export function sendAuthRequest(path: "code" | "sign-out", body: object = {}) {
  return fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
