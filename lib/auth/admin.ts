import "server-only";
import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/errors";

async function check(): Promise<{ db: SupabaseClient; user: User | null; isAdmin: boolean }> {
  const db = createSupabaseServerClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return { db, user: null, isAdmin: false };
  const { data: isAdmin, error } = await db.rpc("is_admin");
  return { db, user: data.user, isAdmin: !error && isAdmin === true };
}

/** For admin pages: redirects when not signed in or not an admin. */
export async function requireAdmin() {
  const r = await check();
  if (!r.user) redirect("/admin/login");
  if (!r.isAdmin) redirect("/admin/login?error=not_admin");
  return { db: r.db, user: r.user };
}

type AdminApi =
  | { ok: true; db: SupabaseClient; user: User }
  | { ok: false; response: ReturnType<typeof jsonError> };

/** For admin API routes: returns a 401/403 response instead of redirecting. */
export async function requireAdminApi(): Promise<AdminApi> {
  const r = await check();
  if (!r.user) return { ok: false, response: jsonError(401, "Please sign in.", "unauthenticated") };
  if (!r.isAdmin) return { ok: false, response: jsonError(403, "Admin access only.", "not_authorized") };
  return { ok: true, db: r.db, user: r.user };
}
