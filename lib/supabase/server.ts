import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/**
 * Supabase must always be read live. Next.js 14 otherwise keeps fetch results
 * in its Data Cache indefinitely (even on force-dynamic pages, and the host
 * keeps that cache across deploys), so new photos, prices and booked slots
 * would never reach visitors.
 */
export const noStoreFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });

/** Client bound to the visitor's session cookies. RLS applies. */
export function createSupabaseServerClient() {
  const cookieStore = cookies();
  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    global: { fetch: noStoreFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component; the middleware refreshes cookies.
        }
      },
    },
  });
}

/** Anonymous client for public data (no cookies). RLS applies as anon. */
export function createSupabasePublicClient() {
  return createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: noStoreFetch },
  });
}
