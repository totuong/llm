const test = require("node:test");
const assert = require("node:assert/strict");
const { app, migrateAndSeed, pool } = require("../server");

let server;
let baseUrl;

// Seed demo accounts: patient id -> demo user id. User 2 is staff.
const USER_OF_PATIENT = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6 };
const STAFF = 2;

function headers(userId) {
  return {
    "Content-Type": "application/json",
    "X-Demo-User-Id": String(userId),
  };
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  return { response, body };
}

function post(path, userId, body = {}) {
  return request(path, { method: "POST", headers: headers(userId), body: JSON.stringify(body) });
}

async function db(sql, params = []) {
  return (await pool.query(sql, params)).rows;
}

// A booked slot of doctor 1 (Tim mạch) held by patient 1, far enough ahead for the 30-minute lead time.
async function bookedSlot({ start = "09:00", end = "09:30", daysAhead = 10, doctorId = 1, patientId = 1 } = {}) {
  const [slot] = await db(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, current_date + $2::int, $3, $4, 'booked') returning id`,
    [doctorId, daysAhead, start, end],
  );
  const [appointment] = await db(
    "insert into appointments (patient_id, slot_id, status, type) values ($1, $2, 'booked', 'in_person') returning id",
    [patientId, slot.id],
  );
  return { slotId: slot.id, appointmentId: appointment.id };
}

// Waiting-list entry for Tim mạch; a larger minutesAgo means the patient joined earlier.
async function waiting(patientId, { priority = "normal", minutesAgo = 60, doctorId = null } = {}) {
  const [entry] = await db(
    `insert into waiting_list_entries (patient_id, specialization_id, doctor_id, priority, created_at)
     values ($1, 1, $2, $3, now() - make_interval(mins => $4)) returning id`,
    [patientId, doctorId, priority, minutesAgo],
  );
  return entry.id;
}

const cancelAppointment = (appointmentId) => post(`/api/appointments/${appointmentId}/cancel`, USER_OF_PATIENT[1]);
const accept = (patientId, offerId, type) =>
  post(`/api/my-offers/${offerId}/accept`, USER_OF_PATIENT[patientId], type ? { type } : {});
const decline = (patientId, offerId) => post(`/api/my-offers/${offerId}/decline`, USER_OF_PATIENT[patientId]);
const walkInBook = (slotId) => post("/api/appointments", USER_OF_PATIENT[5], { slotId, type: "in_person" });
const sweep = () => post("/api/internal/offers/sweep", STAFF);
const pendingOffers = () =>
  db("select id, slot_id as \"slotId\", patient_id as \"patientId\" from appointment_offers where status = 'pending' order by id");
const offerStatus = async (offerId) => (await db("select status from appointment_offers where id = $1", [offerId]))[0].status;
const slotStatus = async (slotId) => (await db("select status from slots where id = $1", [slotId]))[0].status;
const activeAppointments = (slotId) =>
  db("select patient_id as \"patientId\" from appointments where slot_id = $1 and status in ('booked', 'confirmed')", [slotId]);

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

// ───────────── US1: tự động đề xuất slot trống ─────────────

test("AC-1.1 happy path: cancelled slot is offered to the higher-priority patient for 15 minutes", async () => {
  // AC-1.1: Given A (high) and B (normal) waiting, When the booking is cancelled,
  // Then A gets a pending offer with a 15-minute deadline and the slot stays 'available' but walk-ins are refused.
  const { slotId, appointmentId } = await bookedSlot();
  await waiting(2, { priority: "normal", minutesAgo: 120 });
  await waiting(3, { priority: "high", minutesAgo: 10 });

  const cancel = await cancelAppointment(appointmentId);
  assert.equal(cancel.response.status, 200);

  const offers = await pendingOffers();
  assert.deepEqual(offers.map((offer) => [offer.slotId, offer.patientId]), [[slotId, 3]]);
  const [ttl] = await db(
    "select extract(epoch from expires_at - created_at) / 60 as minutes from appointment_offers where id = $1",
    [offers[0].id],
  );
  assert.equal(Math.round(Number(ttl.minutes)), 15);
  assert.equal(await slotStatus(slotId), "available");

  const walkIn = await walkInBook(slotId);
  assert.equal(walkIn.response.status, 409);
  assert.equal(walkIn.body.error, "Khung giờ đang được giữ chỗ cho danh sách chờ");
});

test("AC-1.2 edge: empty waiting list creates no offer and the slot is bookable", async () => {
  // AC-1.2: Given no waiting patient for the specialization, Then no offer and the slot stays open to walk-ins.
  const { slotId, appointmentId } = await bookedSlot();

  await cancelAppointment(appointmentId);
  assert.deepEqual(await pendingOffers(), []);
  assert.equal(await slotStatus(slotId), "available");

  const walkIn = await walkInBook(slotId);
  assert.equal(walkIn.response.status, 201);
});

test("AC-1.2 edge: a patient waiting for a different doctor is not a match", async () => {
  // AC-1.2 ("không có bệnh nhân nào phù hợp"): the only waiting patient asked for doctor 4, the slot belongs to doctor 1.
  const { appointmentId } = await bookedSlot();
  await waiting(3, { doctorId: 4 });

  await cancelAppointment(appointmentId);
  assert.deepEqual(await pendingOffers(), []);
});

test("AC-1.3 edge: the top candidate with an overlapping appointment is skipped", async () => {
  // AC-1.3: Given the first candidate already has an appointment overlapping the slot (same day, 09:15-09:45 vs 09:00-09:30),
  // Then the offer goes to the next candidate and the skipped one keeps waiting.
  const { appointmentId } = await bookedSlot({ start: "09:00", end: "09:30" });
  await bookedSlot({ start: "09:15", end: "09:45", doctorId: 4, patientId: 3 });
  await waiting(3, { priority: "urgent" });
  await waiting(2, { priority: "normal" });

  await cancelAppointment(appointmentId);
  assert.deepEqual((await pendingOffers()).map((offer) => offer.patientId), [2]);
  const [entry] = await db("select status from waiting_list_entries where patient_id = 3");
  assert.equal(entry.status, "waiting");
});

test("AC-1.4 edge: a slot starting in under 30 minutes is not offered", async () => {
  // AC-1.4: Given the cancelled slot starts 10 minutes from now (Asia/Ho_Chi_Minh), Then no offer and the slot stays 'available'.
  const [slot] = await db(
    `with t as (select now() at time zone 'Asia/Ho_Chi_Minh' + interval '10 minutes' as s)
     insert into slots (doctor_id, date, start_time, end_time, status)
     select 1, s::date, s::time, (s + interval '5 minutes')::time, 'booked' from t returning id`,
  );
  const [appointment] = await db(
    "insert into appointments (patient_id, slot_id, status, type) values (1, $1, 'booked', 'in_person') returning id",
    [slot.id],
  );
  await waiting(3);

  await cancelAppointment(appointment.id);
  assert.deepEqual(await pendingOffers(), []);
  assert.equal(await slotStatus(slot.id), "available");
});

test("AC-1.5 edge: a candidate already holding a pending offer is skipped", async () => {
  // AC-1.5: Given the best candidate holds another live pending offer, Then they are skipped (max 1 pending per patient).
  const first = await bookedSlot({ daysAhead: 10 });
  const second = await bookedSlot({ daysAhead: 11 });
  await waiting(3, { priority: "urgent" });
  await waiting(2, { priority: "normal" });

  await cancelAppointment(first.appointmentId);
  await cancelAppointment(second.appointmentId);
  assert.deepEqual(
    (await pendingOffers()).map((offer) => [offer.slotId, offer.patientId]),
    [[first.slotId, 3], [second.slotId, 2]],
  );
});

// ───────────── US2: bệnh nhân phản hồi đề xuất ─────────────

async function offeredSlot(patientIds) {
  const { slotId, appointmentId } = await bookedSlot();
  for (const [index, patientId] of patientIds.entries()) {
    await waiting(patientId, { minutesAgo: 100 - index });
  }
  await cancelAppointment(appointmentId);
  const [offer] = await pendingOffers();
  return { slotId, offerId: offer.id };
}

test("AC-2.1 happy path: the patient sees the offer and accepting it books the slot", async () => {
  // AC-2.1: Given a live pending offer, When the patient accepts,
  // Then offer=accepted, a new appointment exists, slot=booked and the waiting entry=booked.
  const { slotId, offerId } = await offeredSlot([3]);

  const mine = await request("/api/my-offers", { headers: headers(USER_OF_PATIENT[3]) });
  assert.equal(mine.response.status, 200);
  assert.equal(mine.body.data[0].id, offerId);
  assert.equal(mine.body.data[0].doctorName, "BS. Phạm Mạnh Hùng");
  assert.equal(mine.body.data[0].specialization, "Tim mạch");
  assert.equal(mine.body.data[0].room, "A-201");
  assert.equal(mine.body.data[0].startTime, "09:00");

  const result = await accept(3, offerId, "online");
  assert.equal(result.response.status, 200);
  assert.equal(result.body.data.status, "accepted");
  assert.equal(result.body.data.appointment.patientId, 3);
  assert.equal(result.body.data.appointment.slotId, slotId);
  assert.equal(result.body.data.appointment.type, "online");

  assert.equal(await offerStatus(offerId), "accepted");
  assert.equal(await slotStatus(slotId), "booked");
  assert.deepEqual(await activeAppointments(slotId), [{ patientId: 3 }]);
  const [entry] = await db("select status from waiting_list_entries where patient_id = 3");
  assert.equal(entry.status, "booked");
});

test("AC-2.2: declining marks the offer rejected and offers the slot to the next patient", async () => {
  // AC-2.2: Given a pending offer, When the patient declines, Then offer=rejected and the next candidate gets a new offer.
  const { slotId, offerId } = await offeredSlot([3, 2]);

  const result = await decline(3, offerId);
  assert.equal(result.response.status, 200);
  assert.equal(result.body.data.status, "rejected");
  assert.equal(await offerStatus(offerId), "rejected");
  assert.deepEqual((await pendingOffers()).map((offer) => [offer.slotId, offer.patientId]), [[slotId, 2]]);
});

test("AC-2.3 edge: duplicate, invalid, expired and conflicting accepts are refused", async () => {
  // AC-2.3: late/duplicate/conflicting accept -> 409 in Vietnamese, invalid type -> 400, never a second appointment.
  const { slotId, offerId } = await offeredSlot([3]);

  const invalidType = await accept(3, offerId, "video");
  assert.equal(invalidType.response.status, 400);
  assert.equal(invalidType.body.error, "Hình thức khám không hợp lệ");

  // Patient booked another overlapping appointment while the offer was pending.
  const clash = await bookedSlot({ start: "09:15", end: "09:45", doctorId: 4, patientId: 3 });
  const conflicting = await accept(3, offerId);
  assert.equal(conflicting.response.status, 409);
  assert.equal(conflicting.body.error, "Bạn đã có lịch hẹn khác trùng khung giờ này");
  await db("update appointments set status = 'cancelled' where id = $1", [clash.appointmentId]);

  await db("update appointment_offers set expires_at = now() - interval '1 second' where id = $1", [offerId]);
  const expired = await accept(3, offerId);
  assert.equal(expired.response.status, 409);
  assert.equal(expired.body.error, "Đề xuất đã hết hạn phản hồi");
  await db("update appointment_offers set expires_at = now() + interval '15 minutes' where id = $1", [offerId]);

  assert.equal((await accept(3, offerId)).response.status, 200);
  const duplicate = await accept(3, offerId);
  assert.equal(duplicate.response.status, 409);
  assert.equal(duplicate.body.error, "Đề xuất đã được xử lý hoặc bị từ chối");
  assert.deepEqual(await activeAppointments(slotId), [{ patientId: 3 }]);
});

test("AC-2.3 ownership: another patient cannot accept or decline someone else's offer", async () => {
  // AC-2.3 + FR-015: ownership is enforced in the service layer.
  const { offerId } = await offeredSlot([3]);
  for (const respond of [accept, decline]) {
    const result = await respond(2, offerId);
    assert.equal(result.response.status, 403);
    assert.equal(result.body.error, "Không đủ quyền");
  }
});

test("AC-2.3 concurrency: two patients accepting the same slot at once -> exactly one succeeds", async () => {
  // AC-2.3 + SC-002: patient 3's offer timed out and the slot moved to patient 2.
  // Both press "Chấp nhận" at the same moment: only the current holder may book, exactly one appointment exists.
  const { slotId, offerId: staleOffer } = await offeredSlot([3, 2]);
  await db("update appointment_offers set expires_at = now() - interval '1 second' where id = $1", [staleOffer]);
  await sweep();
  const [currentOffer] = await pendingOffers();
  assert.equal(currentOffer.patientId, 2);

  const results = await Promise.all([accept(3, staleOffer), accept(2, currentOffer.id)]);
  assert.deepEqual(results.map((result) => result.response.status), [409, 200]);
  assert.deepEqual(await activeAppointments(slotId), [{ patientId: 2 }]);
});

test("AC-2.3 concurrency: the same offer accepted twice at once (double submit) books once", async () => {
  // AC-2.3: duplicate concurrent accept -> one 200, one 409, one appointment.
  const { slotId, offerId } = await offeredSlot([3]);
  const results = await Promise.all([accept(3, offerId), accept(3, offerId)]);
  assert.deepEqual(results.map((result) => result.response.status).sort(), [200, 409]);
  assert.deepEqual(await activeAppointments(slotId), [{ patientId: 3 }]);
});

test("AC-1.1 / FR-017 defence: the database refuses a second pending offer on the same slot", async () => {
  // AC-1.1 guard of last resort: idx_offers_single_active_per_slot rejects a parallel pending offer even if the service is bypassed.
  const { slotId, offerId } = await offeredSlot([3]);
  const entryId = await waiting(2);
  await assert.rejects(
    db(
      `insert into appointment_offers (waiting_list_entry_id, slot_id, patient_id, expires_at)
       values ($1, $2, 2, now() + interval '15 minutes')`,
      [entryId, slotId],
    ),
    (error) => error.code === "23505",
  );
  assert.equal(await offerStatus(offerId), "pending");
});

// ───────────── US3: hết hạn / timeout ─────────────

test("AC-3.1 timeout: the sweeper expires an overdue offer and offers the slot to the next patient", async () => {
  // AC-3.1: Given a pending offer past OFFER_TTL_MINUTES, When the sweeper runs,
  // Then the offer becomes expired and the next candidate gets a new offer.
  const { slotId, offerId } = await offeredSlot([3, 2]);
  await db("update appointment_offers set expires_at = now() - interval '1 minute' where id = $1", [offerId]);

  const result = await sweep();
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.body.data, { sweptCount: 1, reassignedCount: 1, releasedSlotCount: 0 });
  assert.equal(await offerStatus(offerId), "expired");
  assert.deepEqual((await pendingOffers()).map((offer) => [offer.slotId, offer.patientId]), [[slotId, 2]]);
});

test("AC-3.2 edge: when the last candidate expires the slot is released to everyone", async () => {
  // AC-3.2: Given the last waiting candidate's offer expires, When the sweeper finishes,
  // Then the slot is publicly 'available' again.
  const { slotId, offerId } = await offeredSlot([3]);
  await db("update appointment_offers set expires_at = now() - interval '1 minute' where id = $1", [offerId]);

  const result = await sweep();
  assert.deepEqual(result.body.data, { sweptCount: 1, reassignedCount: 0, releasedSlotCount: 1 });
  assert.deepEqual(await pendingOffers(), []);
  assert.equal(await slotStatus(slotId), "available");
  assert.equal((await walkInBook(slotId)).response.status, 201);
});

test("AC-3.2 edge: when everybody declines the slot is released and no one is offered it twice", async () => {
  // AC-3.2 ("hoặc bị từ chối") + FR-009: all candidates decline -> no pending offer, slot open, decliners never re-offered.
  const { slotId, offerId } = await offeredSlot([3, 2]);
  await decline(3, offerId);
  const [next] = await pendingOffers();
  await decline(2, next.id);

  assert.deepEqual(await pendingOffers(), []);
  assert.equal(await slotStatus(slotId), "available");
  const [count] = await db("select count(*)::int as n from appointment_offers where slot_id = $1", [slotId]);
  assert.equal(count.n, 2);
  assert.equal((await walkInBook(slotId)).response.status, 201);
});

// ───────────── US4: nhân viên tiếp nhận danh sách chờ ─────────────

test("AC-4.1: staff adds a patient with priority high and the entry is waiting", async () => {
  // AC-4.1: When staff submits patient, specialization/doctor and priority high,
  // Then a waiting entry with priority high and the current time is stored.
  const result = await post("/api/waiting-list", STAFF, { patientId: 3, specializationId: 1, doctorId: 1, priority: "high" });
  assert.equal(result.response.status, 201);
  assert.equal(result.body.data.status, "waiting");
  assert.equal(result.body.data.priority, "high");
  assert.equal(result.body.data.doctorId, 1);
  assert.ok(Math.abs(Date.parse(result.body.data.createdAt) - Date.now()) < 60000);

  const forbidden = await post("/api/waiting-list", USER_OF_PATIENT[1], { patientId: 3, specializationId: 2 });
  assert.equal(forbidden.response.status, 403);
});

test("AC-4.2: staff sees the waiting list ordered urgent > high > normal, then FIFO", async () => {
  // AC-4.2: ordering by medical priority desc, then registration time asc.
  await waiting(2, { priority: "normal", minutesAgo: 300 });
  await waiting(5, { priority: "high", minutesAgo: 10 });
  await waiting(4, { priority: "high", minutesAgo: 50 });
  await waiting(3, { priority: "urgent", minutesAgo: 1 });

  const result = await request("/api/waiting-list?specializationId=1", { headers: headers(STAFF) });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.body.data.map((entry) => entry.patientId), [3, 4, 5, 2]);
});

// ───────────── US5: chưa triển khai API /api/my-waiting-list ─────────────

test.todo("AC-5.1: patient cancels own waiting entry -> cancelled, pending offer revoked (API-WL-04 not implemented yet)");
test.todo("AC-5.2: patient A cancelling patient B's waiting entry -> 403 (API-WL-04 not implemented yet)");
