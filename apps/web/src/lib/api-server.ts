import "server-only";
import { readVerifiedAccessToken } from "@/lib/auth/amplify-server";

// Calling the Tezera API from the server: server components, server actions, generateMetadata.
// lib/api.ts's apiFetch is the browser's version; it reads the token from the browser's Amplify
// session, which doesn't exist on the server, so server code uses serverApiFetch instead.
//
// API_URL is copied into the build by next.config.ts (`env`). Amplify Hosting only gives build-time
// environment variables to the build, not to the running server, so reading process.env.API_URL at
// request time would be empty on the hosted site and every read would fail.
export const API_URL = process.env.API_URL ?? "http://localhost:4000";

// The events endpoints are switched on with EVENTS_API=1 (in .env.local, or on the Amplify branch)
// once Yevan's SP-11 (create) and SP-12 (read) are merged and deployed. Until then the pages use the
// stand-in data in lib/data/, exactly as before. One switch, so nothing half-reads the API.
export const eventsApiOn = process.env.EVENTS_API === "1";

type ServerApiInit = RequestInit & {
  // send the signed-in user's access token; public reads leave it off so they can be cached
  auth?: boolean;
  // seconds Next may cache a GET for (public pages); leave out to fetch fresh every time
  revalidate?: number;
};

// fetch() against the API. Returns the Response, so callers decide what a 404 or 409 means.
// Throws ApiUnauthenticated when `auth` is set but nobody is signed in.
export async function serverApiFetch(path: string, { auth, revalidate, ...init }: ServerApiInit = {}) {
  const headers = new Headers(init.headers);
  if (auth) {
    const token = await readVerifiedAccessToken();
    if (!token) throw new ApiUnauthenticated();
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  return fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    ...(revalidate === undefined ? { cache: "no-store" } : { next: { revalidate } }),
  });
}

export class ApiUnauthenticated extends Error {
  constructor() {
    super("Not signed in");
  }
}
