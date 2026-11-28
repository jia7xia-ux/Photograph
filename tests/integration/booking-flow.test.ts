import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type pg from "pg";
import { as, connect, createBooking, errorOf, freshDatabase, futureDate, makeUser, rpc, TEST_URL } from "./helpers";

describe.skipIf(!TEST_URL)("database: bookings and availability", () => {
  let db: pg.Client;
  let admin: string;
  let user: string;

  beforeAll(async () => {
    db = await connect(await freshDatabase("dudu7_test_flow"));
    admin = await makeUser(db, true);
    user = await makeUser(db, false);
  });
  afterAll(async () => {
    await db?.end();
  });

  const row = async (id: string) => (await db.query("select * from bookings where id = $1", [id])).rows[0];
  const events = async (id: string) =>
    (await db.query("select action, new_value from booking_events where booking_id = $1 order by created_at, id", [id])).rows;
  const pub = async (date: string, slot: string) =>
    (await rpc(db, null, "select slot_status from get_public_availability($1, $1) where slot_time = $2::time", [date, slot]))[0].slot_status;
  // Moves a booking's date into the past (as if the shoot already happened).
  const backdate = (id: string) => db.query("update bookings set booking_date = sg_today() - 1 where id = $1", [id]);

  it("entering a booking confirms it and locks the slot", async () => {
    const date = await futureDate(db, 7);
    expect(await pub(date, "14:00")).toBe("available");
    const b = await createBooking(db, admin, { date });
    expect(b.status).toBe("confirmed");
    expect(b.booking_number).toMatch(/^D7-\d{6}-[0-9A-F]{5}$/);
    expect(await pub(date, "14:00")).toBe("booked");
    expect((await events(b.id)).map((e) => e.action)).toEqual(["booking_created"]);
  });

  it("a booking can be entered without customer name or WhatsApp", async () => {
    const date = await futureDate(db, 17);
    const [{ r }] = await rpc(
      db,
      admin,
      "select admin_create_booking(null, '', $1, '10:30', 2, 1, 'indoor', '[]', '{}', 100, 30, 70, 'Chloe, Kent Ridge') as r",
      [date],
    );
    const b = await row(r.id);
    expect(b.customer_name).toBeNull();
    expect(b.whatsapp).toBeNull();
    expect(b.customer_notes).toBe("Chloe, Kent Ridge");
    expect(await pub(date, "10:30")).toBe("booked");
    // an invalid number is still refused when one is given
    expect(await errorOf(rpc(db, admin, "select admin_create_booking(null, 'abc', $1, '14:00', 2, 1, 'indoor', '[]', '{}', 100, 30, 70, null)", [date]))).toMatch(/whatsapp_check/);
  });

  it("a second booking for the same slot is refused, with nothing saved", async () => {
    const date = await futureDate(db, 8);
    await createBooking(db, admin, { date });
    expect(await errorOf(createBooking(db, admin, { date }))).toBe("slot_taken");
    const n = await db.query("select count(*)::int n from bookings where booking_date = $1", [date]);
    expect(n.rows[0].n).toBe(1);
  });

  it("closed slots and past dates cannot be booked; booked slots cannot be closed", async () => {
    const date = await futureDate(db, 9);
    await rpc(db, admin, "select set_slot_availability($1, '10:30', false, 'Holiday')", [date]);
    expect(await pub(date, "10:30")).toBe("closed");
    expect(await errorOf(createBooking(db, admin, { date, slot: "10:30" }))).toBe("slot_unavailable");
    await createBooking(db, admin, { date, slot: "16:00" });
    expect(await errorOf(rpc(db, admin, "select set_slot_availability($1, '16:00', false, null)", [date]))).toBe("slot_has_confirmed_booking");
    expect(await errorOf(createBooking(db, admin, { date: await futureDate(db, -1) }))).toBe("slot_unavailable");
  });

  it("customers see today as unavailable (book at least one day ahead)", async () => {
    const rows = await rpc(db, null, "select distinct slot_status from get_public_availability(sg_today(), sg_today())");
    expect(rows.map((r) => r.slot_status)).toEqual(["past"]);
  });

  it("cancel releases the slot and keeps the record", async () => {
    const date = await futureDate(db, 10);
    const b = await createBooking(db, admin, { date });
    await rpc(db, admin, "select cancel_booking($1, 'Customer changed plans')", [b.id]);
    expect((await row(b.id)).status).toBe("cancelled");
    expect(await pub(date, "14:00")).toBe("available");
    const again = await createBooking(db, admin, { date });
    expect(again.status).toBe("confirmed");
    expect(await errorOf(rpc(db, admin, "select cancel_booking($1, null)", [b.id]))).toBe("invalid_status");
    const ev = await events(b.id);
    expect(ev.at(-1)).toMatchObject({ action: "booking_cancelled", new_value: { reason: "Customer changed plans" } });
  });

  it("completing records the actual amount, only after the shoot date", async () => {
    const b = await createBooking(db, admin, { date: await futureDate(db, 11), estimate: 146 });
    expect(await errorOf(rpc(db, admin, "select complete_booking($1, 150, null)", [b.id]))).toBe("shoot_not_finished");
    await backdate(b.id);
    expect(await errorOf(rpc(db, admin, "select complete_booking($1, -5, null)", [b.id]))).toBe("invalid_amount");
    await rpc(db, admin, "select complete_booking($1, 160.5, 'Extra 20 minutes')", [b.id]);
    const r = await row(b.id);
    expect(r.status).toBe("completed");
    expect(Number(r.actual_amount)).toBe(160.5);
    expect(Number(r.total_price)).toBe(146); // estimate unchanged
    expect(r.completed_at).not.toBeNull();
    expect(await errorOf(rpc(db, admin, "select complete_booking($1, 10, null)", [b.id]))).toBe("invalid_status");
    expect(await errorOf(rpc(db, admin, "select cancel_booking($1, null)", [b.id]))).toBe("invalid_status");

    await rpc(db, admin, "select update_actual_amount($1, 155, 'Typo')", [b.id]);
    expect(Number((await row(b.id)).actual_amount)).toBe(155);
    const ev = await events(b.id);
    expect(ev.map((e) => e.action)).toEqual(["booking_created", "booking_completed", "amount_updated"]);
    expect(ev[1].new_value).toMatchObject({ actual_amount: 160.5, note: "Extra 20 minutes" });
  });

  it("a completed booking cannot exist without an amount (table constraint)", async () => {
    const b = await createBooking(db, admin, { date: await futureDate(db, 12) });
    await expect(db.query("update bookings set status = 'completed' where id = $1", [b.id])).rejects.toThrow(/check constraint/);
  });

  describe("permissions (RLS and grants)", () => {
    it("anon cannot read bookings, events or availability", async () => {
      for (const t of ["bookings", "booking_events", "availability", "admin_profiles"]) {
        expect(await errorOf(rpc(db, null, `select * from ${t}`))).toMatch(/permission denied/);
      }
    });

    it("anon cannot call admin functions", async () => {
      const b = await createBooking(db, admin, { date: await futureDate(db, 13) });
      expect(await errorOf(rpc(db, null, "select cancel_booking($1, null)", [b.id]))).toMatch(/permission denied/);
      expect(await errorOf(rpc(db, null, "select complete_booking($1, 1, null)", [b.id]))).toMatch(/permission denied/);
      expect(await errorOf(rpc(db, null, "select admin_create_booking('x','+6591234567',sg_today()+30,'10:30',2,1,'indoor','[]','{}',1,0,1,null)"))).toMatch(/permission denied/);
    });

    it("a signed-in non-admin sees nothing and cannot act", async () => {
      expect(await rpc(db, user, "select * from bookings")).toHaveLength(0);
      const b = await createBooking(db, admin, { date: await futureDate(db, 14) });
      expect(await errorOf(rpc(db, user, "select cancel_booking($1, null)", [b.id]))).toBe("not_authorized");
      expect(await errorOf(rpc(db, user, "select update_actual_amount($1, 1, null)", [b.id]))).toBe("not_authorized");
      expect(await errorOf(createBooking(db, user, { date: await futureDate(db, 15) }))).toBe("not_authorized");
      expect(await errorOf(rpc(db, user, "select set_slot_availability(sg_today() + 20, '10:30', false, null)"))).toBe("not_authorized");
    });

    it("nobody, not even an admin, edits bookings directly", async () => {
      const b = await createBooking(db, admin, { date: await futureDate(db, 16) });
      expect(await errorOf(rpc(db, admin, "update bookings set actual_amount = 1 where id = $1", [b.id]))).toMatch(/permission denied/);
      expect(await errorOf(rpc(db, admin, "insert into booking_events (booking_id, action) values ($1, 'booking_created')", [b.id]))).toMatch(/permission denied/);
    });

    it("anon cannot change prices, props or settings; admin can", async () => {
      expect(await errorOf(rpc(db, null, "update pricing_config set config_value = 1"))).toMatch(/permission denied/);
      expect(await errorOf(rpc(db, null, "update props set price = 0"))).toMatch(/permission denied/);
      expect(await errorOf(rpc(db, null, "update site_settings set value = '\"x\"'"))).toMatch(/permission denied/);
      const r = await as(db, "authenticated", user, async () => db.query("update pricing_config set config_value = 1"));
      expect(r.rowCount).toBe(0);
      await as(db, "authenticated", admin, async () => db.query("update pricing_config set config_value = 55 where config_key = 'base_hourly_rate'"));
      const c = await db.query("select config_value, updated_by from pricing_config where config_key = 'base_hourly_rate'");
      expect(Number(c.rows[0].config_value)).toBe(55);
      expect(c.rows[0].updated_by).toBe(admin);
    });

    it("visitors see only published photos and never the original path; inactive props hidden", async () => {
      await db.query(
        `insert into photos (title, category, original_path, display_path, thumbnail_path, is_published)
         values ('pub', 'portrait', '2026/a.jpg', 'display/a.webp', 'thumb/a.webp', true),
                ('hidden', 'portrait', '2026/b.jpg', 'display/b.webp', 'thumb/b.webp', false)`,
      );
      expect((await rpc(db, null, "select title from photos")).map((r) => r.title)).toEqual(["pub"]);
      expect(await errorOf(rpc(db, null, "select original_path from photos"))).toMatch(/permission denied/);
      await db.query("update props set is_active = false where slug = 'small-lion'");
      expect((await rpc(db, null, "select slug from props")).map((r) => r.slug)).not.toContain("small-lion");
    });

    it("the public calendar exposes no customer data", async () => {
      const rows = await rpc(db, null, "select * from get_public_availability(sg_today(), sg_today() + 3)");
      expect(Object.keys(rows[0]).sort()).toEqual(["slot_date", "slot_status", "slot_time"]);
    });
  });
});
