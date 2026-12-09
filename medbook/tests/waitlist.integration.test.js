const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");

// node:test runs this file in its own process. The legacy API suite uses the
// same database but truncates tables in a different schema.
const schema = `t007_${randomUUID().replaceAll("-", "")}`;
const database = new URL(
  process.env.DATABASE_URL || "postgres://medbook:medbook@localhost:55432/medbook",
);
const options = database.searchParams.get("options") ?? process.env.PGOPTIONS ?? "";
database.searchParams.set("options", `${options} -c search_path=${schema}`.trim());
process.env.DATABASE_URL = database.toString();

const { pool } = require("../src/db/pool");
const { migrate } = require("../src/db/migrate");
const { bookAppointment } = require("../src/services/appointmentService");
const { dispatchNextAvailableSlot: dispatch } = require("../src/services/waitlistService");
const { findForUpdate } = require("../src/repositories/slotRepository");

let schemaCreated = false;
let faultInstalled = false;

test.before(async () => {
  await pool.query(`create schema "${schema}"`);
  schemaCreated = true;
  await migrate();
  const spec = readFileSync(path.join(__dirname, "../doc/specs/waitlist-feature.md"), "utf8");
  const ddl = spec.match(/## 4\. Data Model\b[\s\S]*?```sql\r?\n([\s\S]+?)\r?\n```/)?.[1];
  assert.ok(ddl, "Expected frozen DDL in the waitlist specification");
  await pool.query(ddl);
  await pool.query(`
    create sequence event_write_attempts;
    create function fail_event_update() returns trigger language plpgsql as $$
    begin
      if nextval('event_write_attempts') <= tg_argv[1]::integer then
        raise exception 'forced T007 event write failure' using errcode = tg_argv[0];
      end if;
      return new;
    end;
    $$;
  `);
});

test.beforeEach(async () => {
  await pool.query(`
    truncate patients, specializations, slots restart identity cascade;
    alter sequence event_write_attempts restart with 1;
    insert into specializations(name) values ('Heart'), ('Skin');
    insert into doctors(name, title, room, specialization_id)
    values ('One', 'Doctor', '1', 1), ('Two', 'Doctor', '2', 1), ('Three', 'Doctor', '3', 2);
    insert into patients(name, phone, waitlist_priority)
    values ('Patient 1', 'demo', 1), ('Patient 2', 'demo', 3), ('Patient 3', 'demo', 3),
           ('Patient 4', 'demo', 3), ('Patient 5', 'demo', null), ('Patient 6', 'demo', 2),
           ('Patient 7', 'demo', 3);
  `);
});

test.afterEach(async () => {
  if (faultInstalled) {
    await pool.query("drop trigger t007_event_fault on slot_availability_events");
    faultInstalled = false;
  }
});

test.after(async () => {
  try {
    if (schemaCreated) await pool.query(`drop schema "${schema}" cascade`);
  } finally {
    await pool.end();
  }
});

async function read(sql, params) {
  const { rows } = await pool.query(sql, params);
  return rows[0];
}

async function slot(start, end, doctorId = 1, daysAhead = 2) {
  const row = await read(
    `insert into slots(doctor_id, date, start_time, end_time)
     values ($1, (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date + $4::integer, $2, $3)
     returning id`,
    [doctorId, start, end, daysAhead],
  );
  return row.id;
}

async function entry(patientId, doctorId = null, specializationId = 1, createdAt = "2020-01-01T00:00:00Z") {
  const row = await read(
    `insert into waiting_list_entries(patient_id, specialization_id, doctor_id, created_at)
     values ($1, $2, $3, $4) returning id`,
    [patientId, specializationId, doctorId, createdAt],
  );
  return row.id;
}

async function event(slotId) {
  const row = await read(
    `insert into slot_availability_events(slot_id, source_type)
     values ($1, 'staff_reopened') returning id`,
    [slotId],
  );
  return row.id;
}

function snapshot(slotId, eventId) {
  return read(
    `select (select status from slots where id = $1) as status,
       (select count(*)::int from slot_dispatch_holds where slot_id = $1) as holds,
       (select count(*)::int from slot_offers where slot_id = $1) as offers,
       (select count(*)::int from appointments where slot_id = $1) as appointments,
       (select processed_at is not null from slot_availability_events where id = $2) as processed`,
    [slotId, eventId],
  );
}

const AVAILABLE = { status: "available", holds: 0, offers: 0, appointments: 0, processed: true };
const HELD = { status: "booked", holds: 1, offers: 1, appointments: 0, processed: true };

async function withBlocker(run) {
  const client = await pool.connect();
  const inFlight = [];
  const start = (operation) => {
    const result = operation();
    result.catch(() => {});
    inFlight.push(result);
    return result;
  };

  try {
    await client.query("begin");
    return await run(client, start);
  } finally {
    try {
      await client.query("rollback");
    } finally {
      client.release();
      await Promise.allSettled(inFlight);
    }
  }
}

async function waitForBlockedQueries(blocker, queryPattern, expected = 1) {
  const { rows: [{ pid }] } = await blocker.query("select pg_backend_pid() as pid");
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const { count } = await read(
      `with recursive blocked(pid) as (
         select $1::integer
         union
         select a.pid from pg_stat_activity a
         join blocked b on b.pid = any(pg_blocking_pids(a.pid))
         where a.datname = current_database() and a.wait_event_type = 'Lock'
       )
       select count(*)::int as count from blocked join pg_stat_activity using (pid)
       where pid <> $1 and query like $2`,
      [pid, queryPattern],
    );
    if (count >= expected) return;
    await delay(10);
  }
  assert.fail(`Expected ${expected} blocked queries matching ${queryPattern}`);
}

function raceForSlot(slotId, first, second) {
  return withBlocker(async (blocker, start) => {
    await blocker.query("select id from slots where id = $1 for update", [slotId]);
    const queryPattern = "%from slots where id = $1 for update%";
    const results = [start(first)];
    await waitForBlockedQueries(blocker, queryPattern);
    results.push(start(second));
    const outcomes = Promise.allSettled(results);
    await waitForBlockedQueries(blocker, queryPattern, 2);
    await blocker.query("commit");
    return outcomes;
  });
}

async function failEventWrites(sqlState, count) {
  // These test-only values become PostgreSQL trigger arguments.
  assert.match(sqlState, /^[A-Z0-9]{5}$/);
  assert.ok(Number.isInteger(count) && count > 0);
  await pool.query(`
    create trigger t007_event_fault before update on slot_availability_events
    for each row execute function fail_event_update('${sqlState}', '${count}')
  `);
  faultInstalled = true;
}

test("ranks available work by date, time and ID and ranks entries by doctor, creation time and ID", async () => {
  const nextDay = await slot("08:00", "08:30", 1, 3);
  const later = await slot("11:00", "11:30");
  const first = await slot("09:00", "09:30");
  const second = await slot("09:00", "09:30");
  await event(nextDay);
  await event(later);
  const secondWork = await event(second);
  const firstWork = await event(first);
  await entry(2);
  await entry(4, 1, 1, "2020-01-02T00:00:00Z");
  const firstEntry = await entry(3, 1);
  await entry(7, 1);

  const issued = await dispatch();
  assert.equal(issued.status, "issued");
  assert.equal(issued.eventId, firstWork);
  assert.equal(issued.offer.waiting_list_entry_id, firstEntry);
  assert.equal(issued.offer.status, "pending");
  assert.equal(issued.offer.expires_at - issued.offer.created_at, 15 * 60 * 1000);
  assert.deepEqual(await snapshot(first, firstWork), HELD);

  const next = await dispatch();
  assert.equal(next.eventId, secondWork);
  assert.equal(next.offer.patient_id, 7);
});

test("medical priority outranks an exact doctor match and invalid candidates are excluded", async () => {
  const target = await slot("09:00", "09:30");
  await event(target);
  await entry(1, 1);
  await entry(3, 2);
  await entry(4, 3, 2);
  await entry(5, 1);
  await entry(6);
  assert.equal((await dispatch()).offer.patient_id, 6);
});

test("excludes overlapping active appointments but allows adjacent and cancelled appointments", async () => {
  const target = await slot("09:00", "09:30");
  const overlaps = await slot("09:10", "09:40", 2);
  const adjacent = await slot("08:30", "09:00", 2);
  await event(target);
  await entry(2, 1);
  await entry(3, 1, 1, "2020-01-02T00:00:00Z");
  await pool.query(
    `insert into appointments(patient_id, slot_id, status)
     values (2, $1, 'confirmed'), (3, $1, 'cancelled'), (3, $2, 'booked')`,
    [overlaps, adjacent],
  );
  assert.equal((await dispatch()).offer.patient_id, 3);
});

test("consumes an event without creating a hold when there are no candidates", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  assert.deepEqual(await dispatch(), { status: "skipped", eventId: work });
  assert.deepEqual(await snapshot(target, work), AVAILABLE);
  assert.deepEqual(await dispatch(), { status: "idle" });
});

test("leaves slots with invalid hours or less than 15 minutes to start available", async () => {
  const invalid = await slot("09:00", "08:30");
  const { id: near } = await read(`
    with sample as (
      select date_trunc('minute', clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')
             + interval '1 minute' as starts
    )
    insert into slots(doctor_id, date, start_time, end_time)
    select 1, starts::date, starts::time, (starts + interval '1 second')::time
    from sample returning id
  `);
  const nearWork = await event(near);
  const invalidWork = await event(invalid);
  await entry(2);
  assert.equal((await dispatch()).status, "skipped");
  assert.equal((await dispatch()).status, "skipped");
  assert.deepEqual(await snapshot(near, nearWork), AVAILABLE);
  assert.deepEqual(await snapshot(invalid, invalidWork), AVAILABLE);
});

test("direct booking wins when its connection is first in the slot lock queue", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);
  const [booking, dispatching] = await raceForSlot(
    target, () => bookAppointment({ slotId: target, patientId: 1 }), dispatch,
  );
  assert.equal(booking.value?.status, "booked");
  assert.deepEqual(dispatching.value, { status: "skipped", eventId: work });
  assert.deepEqual(await snapshot(target, work), {
    status: "booked", holds: 0, offers: 0, appointments: 1, processed: true,
  });
});

test("dispatcher wins when its connection is first in the slot lock queue", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);
  const [dispatching, booking] = await raceForSlot(
    target, dispatch, () => bookAppointment({ slotId: target, patientId: 1 }),
  );
  assert.equal(dispatching.value?.status, "issued");
  assert.equal(booking.status, "rejected");
  assert.equal(booking.reason.statusCode, 409);
  assert.deepEqual(await snapshot(target, work), HELD);
});

test("concurrent dispatchers and replay issue only one offer for an event", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);
  const results = await Promise.all([dispatch(), dispatch()]);
  assert.equal(results.filter((result) => result.status === "issued").length, 1);
  assert.ok(results.some((result) => ["busy", "idle"].includes(result.status)));
  assert.deepEqual(await dispatch(), { status: "idle" });
  assert.deepEqual(await snapshot(target, work), HELD);
});

test("ranks again when an overlapping appointment commits while waiting for the Patient lock", async () => {
  const target = await slot("09:00", "09:30");
  const overlaps = await slot("09:15", "09:45", 2);
  await event(target);
  await entry(2);
  await entry(1);

  await withBlocker(async (blocker, start) => {
    await blocker.query("select id from slots where id = $1 for update", [overlaps]);
    await blocker.query("select id from patients where id = 2 for update");
    const issued = start(dispatch);
    await waitForBlockedQueries(blocker, "%from patients where id = $1 for update%");
    await blocker.query("update slots set status = 'booked' where id = $1", [overlaps]);
    await blocker.query("insert into appointments(patient_id, slot_id) values (2, $1)", [overlaps]);
    await blocker.query("commit");
    assert.equal((await issued).offer.patient_id, 1);
  });
});

test("reselects the oldest event when the slot start time changes while waiting for its lock", async () => {
  const first = await slot("09:00", "09:30");
  const second = await slot("10:00", "10:30");
  const firstWork = await event(first);
  const secondWork = await event(second);
  await entry(2);

  await withBlocker(async (blocker, start) => {
    await blocker.query("update slots set start_time = '12:00', end_time = '12:30' where id = $1", [first]);
    const issued = start(dispatch);
    await waitForBlockedQueries(blocker, "%from slots where id = $1 for update%");
    await blocker.query("commit");
    assert.equal((await issued).eventId, secondWork);
    assert.equal((await snapshot(first, firstWork)).processed, false);
  });
});

test("rolls back a non-retryable failure and leaves the event available for a later run", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);
  await failEventWrites("P0001", 1);
  await assert.rejects(dispatch, { code: "P0001" });
  assert.deepEqual(await snapshot(target, work), { ...AVAILABLE, processed: false });
  assert.equal((await dispatch()).status, "issued");
});

test("retries serialization failures in fresh transactions and commits once", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);
  await failEventWrites("40001", 2);
  assert.equal((await dispatch()).status, "issued");
  assert.equal((await read("select last_value from event_write_attempts")).last_value, "3");
  assert.deepEqual(await snapshot(target, work), HELD);
});

test("stops after the retry limit and rolls back every failed deadlock attempt", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);
  await failEventWrites("40P01", 3);
  await assert.rejects(dispatch, { code: "40P01" });
  assert.equal((await read("select last_value from event_write_attempts")).last_value, "3");
  assert.deepEqual(await snapshot(target, work), { ...AVAILABLE, processed: false });
});

test("lock timeout rolls back pending writes and releases the advisory lock before retrying later", async () => {
  const target = await slot("09:00", "09:30");
  const work = await event(target);
  await entry(2);

  await withBlocker(async (blocker, start) => {
    // This lock allows the hold's foreign-key check and blocks the final event update.
    await blocker.query("select id from slot_availability_events where id = $1 for no key update", [work]);
    const issued = start(dispatch);
    await waitForBlockedQueries(blocker, "update slot_availability_events set processed_at%");
    assert.deepEqual(await issued, { status: "retry" });
    assert.deepEqual(await snapshot(target, work), { ...AVAILABLE, processed: false });
    const { rows: [{ acquired }] } = await blocker.query(
      "select pg_try_advisory_xact_lock(43701, 1) as acquired",
    );
    assert.equal(acquired, true);
  });

  assert.equal((await dispatch()).status, "issued");
  assert.deepEqual(await snapshot(target, work), HELD);
});

test("locking a slot returns the doctor and full end time alongside its existing fields", async () => {
  const target = await slot("09:00", "09:30:15.123456", 2);
  await withBlocker(async (client) => {
    assert.deepEqual(await findForUpdate(client, target), {
      id: target,
      status: "available",
      doctor_id: 2,
      date: (await read("select date::text as date from slots where id = $1", [target])).date,
      start_time: "09:00:00",
      end_time: "09:30:15.123456",
    });
  });
});
