import { createClient } from "@supabase/supabase-js";
import type { Account, ApiReply } from "./messages";
import * as z from "zod";

/**
 * The extension's own Supabase session, apart from the website's (sharing one would sign you out of the
 * other when its tokens refresh). Only the background script touches it.
 */
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: false,
    // Refreshed when a request needs it; the background script isn't always running.
    autoRefreshToken: false,
    storage: {
      getItem: async (key) => z.string().nullable().catch(null).parse((await chrome.storage.local.get(key))[key] ?? null),
      setItem: (key, value) => chrome.storage.local.set({ [key]: value }),
      removeItem: (key) => chrome.storage.local.remove(key),
    },
  },
});

/** Sign-in links come back to this page of the website, where connect.ts picks up the code. */
const REDIRECT = `${SITE_URL}/auth/extension?via=extension`;

const stateSchema = z.object({
  auto: z.boolean().catch(true),
  /** A sign-in was started here, so a sign-in link may be used. */
  connecting: z.boolean().catch(false),
  problem: z.string().nullable().catch(null),
});
const readState = async () => stateSchema.parse(await chrome.storage.local.get(["auto", "connecting", "problem"]));

export async function account(): Promise<Account> {
  const [{ data }, { auto, problem }] = await Promise.all([supabase.auth.getSession(), readState()]);
  return { signedIn: data.session !== null, auto, problem };
}

export const setAuto = (auto: boolean) => chrome.storage.local.set({ auto });

/** Opens Google's sign-in. Answers with what went wrong, or null. */
export async function signInWithGoogle(): Promise<string | null> {
  const { data } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: REDIRECT, skipBrowserRedirect: true } });
  if (data.url === null) return "Couldn't start sign-in. Try again.";
  await chrome.storage.local.set({ connecting: true, problem: null });
  await chrome.tabs.create({ url: data.url });
  return null;
}

export async function signInWithEmail(email: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: REDIRECT } });
  if (error) return error.status === 429 ? "Too many requests. Wait a minute and try again." : "Couldn't send the link. Check the address and try again.";
  await chrome.storage.local.set({ connecting: true, problem: null });
  return null;
}

/** Finishes a sign-in from the address of the page it came back to. */
export async function connect(address: string) {
  // A link nobody asked for could sign this browser in to someone else's account.
  if (!(await readState()).connecting) return;
  const params = new URL(address).searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const signIn = async () => {
    if (code !== null) return (await supabase.auth.exchangeCodeForSession(code)).error;
    if (tokenHash !== null) return (await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash })).error;
    return "no code";
  };
  const problem = (await signIn()) === null ? null : "That sign-in link didn't work or has expired. Try again.";
  await chrome.storage.local.set({ connecting: false, problem });
}

export const signOut = () => supabase.auth.signOut({ scope: "local" });

const failureSchema = z.object({ message: z.string() });

/** Calls the website's app API as the signed-in user. */
export async function api(path: string, body?: Record<string, unknown>): Promise<ApiReply> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { kind: "signedOut" };
  try {
    const response = await fetch(`${SITE_URL}/api/v1/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${data.session.access_token}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 401) return { kind: "signedOut" };
    const json: unknown = await response.json();
    if (response.ok) return { kind: "ok", data: json };
    return { kind: "error", message: failureSchema.parse(json).message };
  } catch {
    return { kind: "error", message: "Couldn't reach Lumiere. Check your connection and try again." };
  }
}
