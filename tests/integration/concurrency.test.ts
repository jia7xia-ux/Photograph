import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type pg from "pg";
import { connect, freshDatabase, futureDate, makeUser, TEST_URL } from "./helpers";

/**
 * Two admin sessions enter a booking for the same date and slot at the same
 * moment, on two separate database connections. Exactly one must win.
 */
describe.skipIf(!TEST_URL)("database: concurrent booking entry", () => {
  let setup: pg.Client;
  let c1: pg.Client;
  let c2: pg.Client;
  let admin1: string;
  let admin2: string;

  beforeAll(async () => {
    const url = await freshDatabase("dudu7_test_conc");
    setup = await connect(url);
    c1 = await connect(url);
    c2 = await connect(url);
    admin1 = await makeUser(setup, true);
    admin2 = await makeUser(setup, true);
  });
  afterAll(async () => {
    await Promise.all([setup?.end(), c1?.end(), c2?.end()]);
  });

  const SQL = "select public.admin_create_booking($1,'C','+6591234567',$2,'14:00',2,1,'indoor','[]','{}',100,30,70,null)";
  const begin = async (c: pg.Client, admin: string) => {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claim.sub', $1, true)", [admin]);
  };
  async function enter(c: pg.Client, admin: string, date: string, name: string) {
    await begin(c, admin);
    try {
      await c.query(SQL.replace("$1,'C'", `'${name}'`).replace("$2", "$1"), [date]);
      await c.query("commit");
      return "ok";
    } catch (e) {
      await c.query("rollback");
      return (e as Error).message;
    }
  }

  it("forced overlap: the second session waits, then fails with slot_taken", async () => {
    const date = await futureDate(setup, 5);
    await begin(c1, admin1);
    await c1.query(SQL.replace("$1,'C'", "'First'").replace("$2", "$1"), [date]);

    let settled = false;
    const second = enter(c2, admin2, date, "Second").then((r) => {
      settled = true;
      return r;
    });
    await new Promise((r) => setTimeout(r, 400));
    expect(settled).toBe(false);
    await c1.query("commit");
    expect(await second).toBe("slot_taken");

    const rows = await setup.query("select customer_name from bookings where booking_date = $1", [date]);
    expect(rows.rows.map((r) => r.customer_name)).toEqual(["First"]);
  });

  it("50 rounds of simultaneous entry: always exactly one booking", async () => {
    for (let i = 0; i < 50; i++) {
      const date = await futureDate(setup, 30 + i);
      const results = await Promise.all([enter(c1, admin1, date, "A"), enter(c2, admin2, date, "B")]);
      expect(results.filter((r) => r === "ok")).toHaveLength(1);
      expect(results.filter((r) => r === "slot_taken")).toHaveLength(1);
      const n = await setup.query("select count(*)::int as n from bookings where booking_date = $1", [date]);
      expect(n.rows[0].n).toBe(1);
    }
  });
});
