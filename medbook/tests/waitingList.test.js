const test = require("node:test");
const assert = require("node:assert/strict");
const { app, migrateAndSeed, pool } = require("../server");
const offerService = require("../src/services/offerService");

// Seed mapping: patient id -> demo user id.
const PATIENT_USER = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6 };
const STAFF_USER = 2;

let server;
let baseUrl;

async function request(path, { method = "GET", userId, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (userId) headers["X-Demo-User-Id"] = String(userId);
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const asPatient = (patientId, path, options = {}) =>
  request(path, { ...options, userId: PATIENT_USER[patientId] });
const asStaff = (path, options = {}) => request(path, { ...options, userId: STAFF_USER });

async function sql(text, params = []) {
  return (await pool.query(text, params)).rows;
}

// Doctor 1 = Tim mạch (specialization 1), untouched by seeded waiting-list entries.
// daysAhead keeps the slot well beyond the 30-minute lead time (FR-012).
async function createSlot({ doctorId = 1, daysAhead = 10, start = "09:00", end = "09:30", status = "available" } = {}) {
  const [row] = await sql(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, current_date + $2::int, $3, $4, $5) returning id`,
    [doctorId, daysAhead, start, end, status],
  );
  return row.id;
}

async function createAppointment(patientId, slotId) {
  const [row] = await sql(
    "insert into appointments (patient_id, slot_id, status, type) values ($1, $2, 'booked', 'in_person') returning id",
    [patientId, slotId],
  );
  return row.id;
}

async function bookedSlot(slotOptions = {}, patientId = 1) {
  const slotId = await createSlot({ ...slotOptions, status: "booked" });
  const appointmentId = await createAppointment(patientId, slotId);
  return { slotId, appointmentId };
}

async function addEntry(patientId, { specializationId = 1, doctorId = null, priority = "normal", minutesAgo = 60 } = {}) {
  const [row] = await sql(
    `insert into waiting_list_entries (patient_id, specialization_id, doctor_id, priority, created_at)
     values ($1, $2, $3, $4, timestamptz '2026-01-01 08:00:00+07' - make_interval(mins => $5))
     returning id`,
    [patientId, specializationId, doctorId, priority, minutesAgo],
  );
  return row.id;
}

const pendingOffers = () =>
  sql("select id, slot_id, patient_id from appointment_offers where status = 'pending' order by id");
const offerStatuses = async (patientId) =>
  (await sql("select status from appointment_offers where patient_id = $1 order by id", [patientId])).map(
    (row) => row.status,
  );
const activeAppointments = (slotId) =>
  sql("select patient_id from appointments where slot_id = $1 and status in ('booked', 'confirmed')", [slotId]);
const cancel = (patientId, appointmentId) =>
  asPatient(patientId, `/api/appointments/${appointmentId}/cancel`, { method: "POST", body: {} });
const respond = (patientId, offerId, action, body = {}) =>
  asPatient(patientId, `/api/my-offers/${offerId}/${action}`, { method: "POST", body });

// Frees a slot (via cancel) with the given patients waiting in FIFO order; returns the first offer.
async function offeredSlot(patientIds, slotOptions) {
  const { slotId, appointmentId } = await bookedSlot(slotOptions);
  for (const [index, patientId] of patientIds.entries()) {
    await addEntry(patientId, { minutesAgo: 100 - index });
  }
  await cancel(1, appointmentId);
  const [offer] = await pendingOffers();
  return { slotId, offerId: offer.id };
}

test.before(async () => {
  await migrateAndSeed({ reset: true });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(async () => {
  await migrateAndSeed({ reset: true });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await pool.end();
});

// ---------- US1: Offer Engine + post-commit hooks ----------

test("US1-AC1: cancelling offers the slot to the top waiting patient and holds it from walk-ins", async () => {
  const { slotId, appointmentId } = await bookedSlot();
  await addEntry(2, { priority: "normal", minutesAgo: 300 });
  await addEntry(3, { priority: "high", minutesAgo: 120 });
  await addEntry(4, { priority: "high", minutesAgo: 60 });

  const cancelled = await cancel(1, appointmentId);
  assert.equal(cancelled.status, 200);
  assert.deepEqual(
    (await pendingOffers()).map((offer) => [offer.slot_id, offer.patient_id]),
    [[slotId, 3]],
  );
  const [slot] = await sql("select status from slots where id = $1", [slotId]);
  assert.equal(slot.status, "available");

  const walkIn = await asPatient(5, "/api/appointments", { method: "POST", body: { slotId } });
  assert.equal(walkIn.status, 409);
  assert.equal(walkIn.body.error, "Khung giờ đang được giữ chỗ cho danh sách chờ");
});

test("US1-AC1: same priority and same created_at falls back to the lower entry id", async () => {
  const { appointmentId } = await bookedSlot();
  await addEntry(4, { minutesAgo: 30 });
  await addEntry(3, { minutesAgo: 30 });
  await cancel(1, appointmentId);
  assert.deepEqual((await pendingOffers()).map((offer) => offer.patient_id), [4]);
});

test("US1-AC2: no matching waiting patient leaves the slot open for walk-in booking", async () => {
  const { slotId, appointmentId } = await bookedSlot();
  await addEntry(2, { doctorId: 4 });
  await addEntry(3, { specializationId: 2 });

  await cancel(1, appointmentId);
  assert.deepEqual(await pendingOffers(), []);

  const walkIn = await asPatient(5, "/api/appointments", { method: "POST", body: { slotId } });
  assert.equal(walkIn.status, 201);
});

test("US1-AC4: a slot starting in under 30 minutes (Asia/Ho_Chi_Minh) is not offered", async () => {
  async function slotStartingIn(minutes) {
    const [row] = await sql(
      `with t as (select now() at time zone 'Asia/Ho_Chi_Minh' + make_interval(mins => $1) as s)
       insert into slots (doctor_id, date, start_time, end_time, status)
       select 1, s::date, s::time, (s + interval '5 minutes')::time, 'booked' from t
       returning id`,
      [minutes],
    );
    return { slotId: row.id, appointmentId: await createAppointment(1, row.id) };
  }
  await addEntry(3);

  const soon = await slotStartingIn(10);
  await cancel(1, soon.appointmentId);
  assert.deepEqual(await pendingOffers(), []);

  const later = await slotStartingIn(120);
  await cancel(1, later.appointmentId);
  assert.deepEqual((await pendingOffers()).map((offer) => offer.slot_id), [later.slotId]);
});

test("FR-003: creating a slot or re-running the seed never triggers the offer engine", async () => {
  await addEntry(3);
  const created = await asStaff("/api/slots", {
    method: "POST",
    body: { doctorId: 1, date: "2099-01-20", startTime: "11:00", endTime: "11:30" },
  });
  assert.equal(created.status, 201);
  await migrateAndSeed();
  assert.deepEqual(await pendingOffers(), []);
});

test("US1-AC3: a waiting patient with an overlapping appointment is skipped but keeps their place", async () => {
  const { appointmentId } = await bookedSlot({ start: "09:00", end: "09:30" });
  const clash = await createSlot({ doctorId: 4, start: "09:15", end: "09:45", status: "booked" });
  await createAppointment(3, clash);
  await addEntry(3, { priority: "urgent" });
  await addEntry(2);

  await cancel(1, appointmentId);
  assert.deepEqual((await pendingOffers()).map((offer) => offer.patient_id), [2]);
  const [entry] = await sql(
    "select status from waiting_list_entries where patient_id = 3 and specialization_id = 1",
  );
  assert.equal(entry.status, "waiting");
});

test("US1-AC5: a patient already holding a pending offer is skipped", async () => {
  const heldSlot = await createSlot({ daysAhead: 11 });
  const entryId = await addEntry(3, { priority: "urgent" });
  await sql(
    `insert into appointment_offers (waiting_list_entry_id, slot_id, patient_id, expires_at)
     values ($1, $2, 3, now() + interval '15 minutes')`,
    [entryId, heldSlot],
  );
  await addEntry(2);
  const { slotId, appointmentId } = await bookedSlot();

  await cancel(1, appointmentId);
  assert.deepEqual(
    (await pendingOffers()).map((offer) => [offer.slot_id, offer.patient_id]),
    [[heldSlot, 3], [slotId, 2]],
  );
});

test("US1-AC5 concurrency: two slots freed at once never give one patient two pending offers", async () => {
  const first = await bookedSlot({ start: "09:00", end: "09:30" });
  const second = await bookedSlot({ start: "10:00", end: "10:30" });
  await addEntry(3, { priority: "urgent" });
  await addEntry(2, { priority: "high" });

  const results = await Promise.all([cancel(1, first.appointmentId), cancel(1, second.appointmentId)]);
  assert.deepEqual(results.map((result) => result.status), [200, 200]);

  const pending = await pendingOffers();
  assert.deepEqual(pending.map((offer) => offer.patient_id).sort(), [2, 3]);
  assert.deepEqual(pending.map((offer) => offer.slot_id).sort(), [first.slotId, second.slotId].sort());
});

test("US1-AC1 via staff: reopening a booked slot offers it, editing an available slot does not", async () => {
  const lockedSlot = await createSlot({ status: "booked" });
  const openSlot = await createSlot({ start: "11:00", end: "11:30" });
  await addEntry(3);

  const edited = await asStaff(`/api/slots/${openSlot}`, { method: "PUT", body: { startTime: "11:05" } });
  assert.equal(edited.status, 200);
  assert.deepEqual(await pendingOffers(), []);

  const reopened = await asStaff(`/api/slots/${lockedSlot}`, { method: "PUT", body: { status: "available" } });
  assert.equal(reopened.status, 200);
  assert.equal(reopened.body.data.status, "available");
  assert.equal(reopened.body.data.previousStatus, undefined);
  assert.deepEqual(
    (await pendingOffers()).map((offer) => [offer.slot_id, offer.patient_id]),
    [[lockedSlot, 3]],
  );
});

test("Edge: staff locking or retiming a slot revokes its pending offer", async () => {
  for (const body of [{ status: "booked" }, { startTime: "09:10" }]) {
    await migrateAndSeed({ reset: true });
    const { slotId } = await offeredSlot([3]);
    const updated = await asStaff(`/api/slots/${slotId}`, { method: "PUT", body });
    assert.equal(updated.status, 200);
    assert.deepEqual(await offerStatuses(3), ["revoked"]);
  }
});

// ---------- US2: accept / decline + conflicts ----------

test("US2-AC1: patient sees the offer and accepting it books the slot", async () => {
  const { slotId, offerId } = await offeredSlot([3]);

  const list = await asPatient(3, "/api/my-offers");
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length, 1);
  const [offer] = list.body.data;
  assert.equal(offer.id, offerId);
  assert.equal(offer.slotId, slotId);
  assert.equal(offer.doctorId, 1);
  assert.equal(offer.doctorName, "BS. Phạm Mạnh Hùng");
  assert.equal(offer.specialization, "Tim mạch");
  assert.equal(offer.room, "A-201");
  assert.match(offer.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(offer.startTime, "09:00");
  assert.equal(offer.endTime, "09:30");
  assert.equal(offer.status, "pending");
  assert.ok(Date.parse(offer.expiresAt) > Date.now());
  assert.deepEqual((await asPatient(2, "/api/my-offers")).body.data, []);

  const accepted = await respond(3, offerId, "accept", { type: "online" });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.data.offerId, offerId);
  assert.equal(accepted.body.data.status, "accepted");
  const { appointment } = accepted.body.data;
  assert.equal(appointment.patientId, 3);
  assert.equal(appointment.slotId, slotId);
  assert.equal(appointment.status, "booked");
  assert.equal(appointment.type, "online");

  const [slot] = await sql("select status from slots where id = $1", [slotId]);
  assert.equal(slot.status, "booked");
  const [entry] = await sql("select status from waiting_list_entries where patient_id = 3");
  assert.equal(entry.status, "booked");
  assert.deepEqual(await offerStatuses(3), ["accepted"]);
});

test("US2-AC2: declining passes the slot on and never re-offers it to the same patient", async () => {
  const { slotId, offerId } = await offeredSlot([3, 2]);

  const declined = await respond(3, offerId, "decline");
  assert.equal(declined.status, 200);
  assert.deepEqual(declined.body.data, {
    offerId,
    status: "rejected",
    message: "Đã từ chối đề xuất khám thành công",
  });
  const [entry] = await sql("select status from waiting_list_entries where patient_id = 3");
  assert.equal(entry.status, "waiting");
  const [next] = await pendingOffers();
  assert.deepEqual([next.slot_id, next.patient_id], [slotId, 2]);

  // Everyone declined: patient 3 is not offered the same slot again, the slot goes public.
  await respond(2, next.id, "decline");
  assert.deepEqual(await pendingOffers(), []);
  const walkIn = await asPatient(5, "/api/appointments", { method: "POST", body: { slotId } });
  assert.equal(walkIn.status, 201);

  // Patient 3 is still waiting, so a different slot is offered to them; history is newest first.
  const other = await bookedSlot({ daysAhead: 12 });
  await cancel(1, other.appointmentId);
  const [secondOffer] = await pendingOffers();
  assert.equal(secondOffer.patient_id, 3);
  await respond(3, secondOffer.id, "decline");
  const history = await asPatient(3, "/api/my-offers?status=rejected");
  assert.deepEqual(history.body.data.map((offer) => offer.id), [secondOffer.id, offerId]);
});

test("US2-AC3 / FR-015: ownership, input validation and stale-offer conflicts", async () => {
  const { slotId, offerId } = await offeredSlot([3]);

  for (const action of ["accept", "decline"]) {
    const foreign = await respond(2, offerId, action);
    assert.equal(foreign.status, 403);
    assert.equal(foreign.body.error, "Không đủ quyền");
  }
  const staff = await asStaff(`/api/my-offers/${offerId}/accept`, { method: "POST", body: {} });
  assert.equal(staff.status, 403);

  const missing = await respond(3, 999999, "accept");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error, "Không tìm thấy đề xuất");

  const badType = await respond(3, offerId, "accept", { type: "video" });
  assert.equal(badType.status, 400);
  assert.equal(badType.body.error, "Hình thức khám không hợp lệ");

  const clashSlot = await createSlot({ doctorId: 4, start: "09:15", end: "09:45", status: "booked" });
  const clashAppointment = await createAppointment(3, clashSlot);
  const clash = await respond(3, offerId, "accept");
  assert.equal(clash.status, 409);
  assert.equal(clash.body.error, "Bạn đã có lịch hẹn khác trùng khung giờ này");
  await sql("update appointments set status = 'cancelled' where id = $1", [clashAppointment]);

  await sql("update appointment_offers set expires_at = now() - interval '1 minute' where id = $1", [offerId]);
  const expired = await respond(3, offerId, "accept");
  assert.equal(expired.status, 409);
  assert.equal(expired.body.error, "Đề xuất đã hết hạn phản hồi");
  await sql("update appointment_offers set expires_at = now() + interval '15 minutes' where id = $1", [offerId]);

  await sql("update slots set status = 'booked' where id = $1", [slotId]);
  const taken = await respond(3, offerId, "accept");
  assert.equal(taken.status, 409);
  assert.equal(taken.body.error, "Khung giờ đã được đặt bởi người khác");
  await sql("update slots set status = 'available' where id = $1", [slotId]);

  const accepted = await respond(3, offerId, "accept");
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.data.appointment.type, "in_person");

  const again = await respond(3, offerId, "accept");
  assert.equal(again.status, 409);
  assert.equal(again.body.error, "Đề xuất đã được xử lý hoặc bị từ chối");
  const lateDecline = await respond(3, offerId, "decline");
  assert.equal(lateDecline.status, 409);
  assert.equal(lateDecline.body.error, "Chỉ có thể từ chối đề xuất đang chờ phản hồi");
});

test("US2-AC3 concurrency: the same offer accepted twice at once books exactly once", async () => {
  const { slotId, offerId } = await offeredSlot([3]);
  const results = await Promise.all([respond(3, offerId, "accept"), respond(3, offerId, "accept")]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  assert.deepEqual(await activeAppointments(slotId), [{ patient_id: 3 }]);
});

test("Race: previous and current offer holders accepting at once yield exactly one booking", async () => {
  const { slotId, offerId } = await offeredSlot([3, 2]);
  await respond(3, offerId, "decline");
  const [next] = await pendingOffers();

  const [stale, current] = await Promise.all([respond(3, offerId, "accept"), respond(2, next.id, "accept")]);
  assert.equal(stale.status, 409);
  assert.equal(current.status, 200);
  assert.deepEqual(await activeAppointments(slotId), [{ patient_id: 2 }]);
});

test("Race: accepting an offer while a walk-in books the same slot never double-books", async () => {
  const { slotId, offerId } = await offeredSlot([3]);
  const [accepted, walkIn] = await Promise.all([
    respond(3, offerId, "accept"),
    asPatient(5, "/api/appointments", { method: "POST", body: { slotId } }),
  ]);
  assert.equal(accepted.status, 200);
  assert.equal(walkIn.status, 409);
  assert.deepEqual(await activeAppointments(slotId), [{ patient_id: 3 }]);
});

// ---------- US3: sweeper timeout ----------

const sweep = (userId = STAFF_USER) => request("/api/internal/offers/sweep", { method: "POST", userId, body: {} });
const expire = (offerId) =>
  sql("update appointment_offers set expires_at = now() - interval '1 minute' where id = $1", [offerId]);

test("US3-AC1: sweeping an expired offer passes the slot to the next waiting patient", async () => {
  const { slotId, offerId } = await offeredSlot([3, 2]);
  await expire(offerId);

  const forbidden = await sweep(PATIENT_USER[3]);
  assert.equal(forbidden.status, 403);

  const swept = await sweep();
  assert.equal(swept.status, 200);
  assert.deepEqual(swept.body.data, { sweptCount: 1, reassignedCount: 1, releasedSlotCount: 0 });
  assert.deepEqual(await offerStatuses(3), ["expired"]);
  assert.deepEqual((await pendingOffers()).map((offer) => [offer.slot_id, offer.patient_id]), [[slotId, 2]]);
  const [entry] = await sql("select status from waiting_list_entries where patient_id = 3");
  assert.equal(entry.status, "waiting");
});

test("US3-AC2: when the last candidate expires the slot goes back to public booking", async () => {
  const { slotId, offerId } = await offeredSlot([3]);
  await expire(offerId);

  const swept = await sweep();
  assert.deepEqual(swept.body.data, { sweptCount: 1, reassignedCount: 0, releasedSlotCount: 1 });
  assert.deepEqual(await pendingOffers(), []);
  const walkIn = await asPatient(5, "/api/appointments", { method: "POST", body: { slotId } });
  assert.equal(walkIn.status, 201);
});

test("US3-AC2 concurrency: accept racing the sweeper on an expired offer never books it", async () => {
  const { slotId, offerId } = await offeredSlot([3, 2]);
  await expire(offerId);

  const [accepted, swept] = await Promise.all([respond(3, offerId, "accept"), sweep()]);
  assert.equal(accepted.status, 409);
  assert.equal(accepted.body.error, "Đề xuất đã hết hạn phản hồi");
  // SKIP LOCKED: if the accept held the row at that instant, the next sweep picks it up.
  const followUp = await sweep();
  assert.equal(swept.body.data.sweptCount + followUp.body.data.sweptCount, 1);
  assert.deepEqual(await activeAppointments(slotId), []);
  assert.deepEqual((await pendingOffers()).map((offer) => offer.patient_id), [2]);
});

test("US3-AC2 concurrency: accept racing the sweeper on a live offer books it and sweeps nothing", async () => {
  const { slotId, offerId } = await offeredSlot([3, 2]);
  const [accepted, swept] = await Promise.all([respond(3, offerId, "accept"), sweep()]);
  assert.equal(accepted.status, 200);
  assert.equal(swept.body.data.sweptCount, 0);
  assert.deepEqual(await activeAppointments(slotId), [{ patient_id: 3 }]);
  assert.deepEqual(await pendingOffers(), []);
});

test("FR-010: the interval sweeper re-reads the database each tick and stops cleanly", async () => {
  const { offerId } = await offeredSlot([3]);
  await expire(offerId);

  offerService.startSweeper(50);
  try {
    for (let i = 0; i < 40 && (await offerStatuses(3))[0] !== "expired"; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  } finally {
    await offerService.stopSweeper();
  }
  assert.deepEqual(await offerStatuses(3), ["expired"]);
});

// ---------- US4: staff waiting list ----------

const addViaApi = (body, userId = STAFF_USER) => request("/api/waiting-list", { method: "POST", userId, body });

test("US4-AC1: staff adds patients to the waiting list with validation", async () => {
  const created = await addViaApi({ patientId: 3, specializationId: 1, doctorId: 1, priority: "high" });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.patientId, 3);
  assert.equal(created.body.data.patientName, "Lê Quang Huy");
  assert.equal(created.body.data.specializationId, 1);
  assert.equal(created.body.data.specialization, "Tim mạch");
  assert.equal(created.body.data.doctorId, 1);
  assert.equal(created.body.data.doctorName, "BS. Phạm Mạnh Hùng");
  assert.equal(created.body.data.priority, "high");
  assert.equal(created.body.data.status, "waiting");
  assert.ok(created.body.data.createdAt);

  const defaults = await addViaApi({ patientId: 2, specializationId: 1 });
  assert.equal(defaults.status, 201);
  assert.equal(defaults.body.data.priority, "normal");
  assert.equal(defaults.body.data.doctorId, null);

  const cases = [
    [{ specializationId: 1 }, 400, "Thiếu patientId"],
    [{ patientId: 4 }, 400, "Thiếu specializationId"],
    [{ patientId: 4, specializationId: 1, priority: "vip" }, 400, "Mức ưu tiên không hợp lệ"],
    [{ patientId: 999, specializationId: 1 }, 404, "Không tìm thấy bệnh nhân"],
    [{ patientId: 4, specializationId: 999 }, 404, "Không tìm thấy chuyên khoa"],
    [{ patientId: 4, specializationId: 1, doctorId: 999 }, 404, "Không tìm thấy bác sĩ"],
    [{ patientId: 3, specializationId: 1 }, 409, "Bệnh nhân đã có yêu cầu chờ đang hoạt động cho chuyên khoa này"],
  ];
  for (const [body, status, error] of cases) {
    const result = await addViaApi(body);
    assert.equal(result.status, status, JSON.stringify(body));
    assert.equal(result.body.error, error);
  }

  const forbidden = await addViaApi({ patientId: 4, specializationId: 1 }, PATIENT_USER[1]);
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.body.error, "Không đủ quyền");

  // FR-003: joining the list does not offer already-open slots.
  assert.deepEqual(await pendingOffers(), []);
});

test("US4-AC1 concurrency: the same patient added twice at once yields one active entry", async () => {
  const results = await Promise.all([
    addViaApi({ patientId: 4, specializationId: 1 }),
    addViaApi({ patientId: 4, specializationId: 1 }),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  const rows = await sql(
    "select id from waiting_list_entries where patient_id = 4 and specialization_id = 1 and status = 'waiting'",
  );
  assert.equal(rows.length, 1);
});

test("US4-AC2: staff sees the waiting list in deterministic priority order", async () => {
  await addViaApi({ patientId: 2, specializationId: 1, priority: "normal" });
  await addViaApi({ patientId: 3, specializationId: 1, priority: "urgent" });
  await addViaApi({ patientId: 4, specializationId: 1, priority: "high" });
  await addViaApi({ patientId: 5, specializationId: 1, priority: "high" });

  const list = await asStaff("/api/waiting-list?specializationId=1&status=waiting");
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.data.map((entry) => entry.patientId), [3, 4, 5, 2]);
  assert.equal(list.body.data[0].phone, "0901 000 003");

  const all = await asStaff("/api/waiting-list");
  assert.ok(all.body.data.every((entry) => entry.status === "waiting"));
  assert.equal((await asPatient(1, "/api/waiting-list")).status, 403);
});
