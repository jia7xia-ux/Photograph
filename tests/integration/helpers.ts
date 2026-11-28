import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import pg from "pg";

/**
 * Integration tests run against a real PostgreSQL server.
 * Set TEST_DATABASE_URL to a superuser connection, e.g.
 *   postgres://postgres@localhost:54329/postgres
 * (scripts/test-db.sh starts one). Each test file gets a fresh database.
 */
export const TEST_URL = process.env.TEST_DATABASE_URL;

const root = path.resolve(__dirname, "../..");

export async function freshDatabase(name: string): Promise<string> {
  const admin = new pg.Client({ connectionString: TEST_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${name} with (force)`);
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = new URL(TEST_URL!);
  url.pathname = `/${name}`;
  const db = new pg.Client({ connectionString: url.toString() });
  await db.connect();
  await db.query(readFileSync(path.join(root, "tests/integration/supabase-stubs.sql"), "utf8"));
  const dir = path.join(root, "supabase/migrations");
  for (const f of readdirSync(dir).sort()) {
    await db.query(readFileSync(path.join(dir, f), "utf8"));
  }
  await db.query(readFileSync(path.join(root, "supabase/seed.sql"), "utf8"));
  await db.end();
  return url.toString();
}

export type Role = "anon" | "authenticated" | "service_role";

/** Run fn inside a transaction as a Supabase role (and user id for authenticated). */
export async function as<T>(client: pg.Client, role: Role, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await client.query("begin");
  try {
    await client.query(`set local role ${role}`);
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    const r = await fn();
    await client.query("commit");
    return r;
  } catch (e) {
    await client.query("rollback");
    throw e;
  }
}

export async function connect(url: string) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  return c;
}

export async function makeUser(client: pg.Client, admin: boolean): Promise<string> {
  const id = randomUUID();
  await client.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id}@test.local`]);
  if (admin) await client.query("insert into public.admin_profiles (user_id) values ($1)", [id]);
  return id;
}

export async function futureDate(client: pg.Client, days: number): Promise<string> {
  const { rows } = await client.query("select (public.sg_today() + $1::int)::text as d", [days]);
  return rows[0].d;
}

interface BookingArgs {
  date: string;
  slot?: string;
  estimate?: number;
}

/** Enter a booking the way the admin API does (deposit received -> confirmed). */
export async function createBooking(client: pg.Client, adminId: string, a: BookingArgs) {
  const est = a.estimate ?? 120;
  return as(client, "authenticated", adminId, async () => {
    const { rows } = await client.query(
      `select public.admin_create_booking($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) as r`,
      ["Test Customer", "+6591234567", a.date, a.slot ?? "14:00", 2, 2, "indoor", "[]", JSON.stringify({ total_price: est }), est, 30, est - 30, null],
    );
    return rows[0].r as { id: string; booking_number: string; status: string };
  });
}

export async function rpc(client: pg.Client, userId: string | null, sql: string, params: unknown[] = []) {
  return as(client, userId ? "authenticated" : "anon", userId, async () => (await client.query(sql, params)).rows);
}

export async function errorOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "no error";
  } catch (e) {
    return (e as Error).message;
  }
}
