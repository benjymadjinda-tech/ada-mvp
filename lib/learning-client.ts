import { getSession } from "@/lib/auth";

export async function learningFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const session = await getSession();
  if (!session?.access_token) {
    throw new Error("Ta session a expiré. Reconnecte-toi pour continuer.");
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.access_token}`);

  return fetch(input, {
    ...init,
    headers,
    cache: "no-store"
  });
}
