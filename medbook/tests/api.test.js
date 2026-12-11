const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

const schema = `medbook_api_${randomUUID().replaceAll("-", "")}`;
const database = new URL(
  process.env.DATABASE_URL || "postgres://medbook:medbook@localhost:55432/medbook",
);
const options = database.searchParams.get("options") ?? process.env.PGOPTIONS ?? "";
database.searchParams.set("options", `${options} -c search_path=${schema}`.trim());
process.env.DATABASE_URL = database.toString();

const { app, migrateAndSeed, pool } = require("../server");
const { startOfferScheduler, sweepOffers } = require("../src/services/offerScheduler");
const { setTimeout: delay } = require("node:timers/promises");

let server;
let baseUrl;
let schemaCreated = false;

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

test.before(async () => {
  await pool.query(`create schema "${schema}"`);
  schemaCreated = true;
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
  try {
    if (schemaCreated) await pool.query(`drop schema "${schema}" cascade`);
  } finally {
    await pool.end();
  }
});

test("health endpoint is ready", async () => {
  const { response, body } = await request("/health");
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
});

test("patient management has its own page and dashboard entry point", async () => {
  const dashboard = await fetch(`${baseUrl}/`);
  const dashboardHtml = await dashboard.text();
  assert.equal(dashboard.status, 200);
  assert.match(dashboardHtml, /src="\/js\/main\.js"/);
  assert.doesNotMatch(dashboardHtml, /id="patientPriorityEntries"/);

  const patients = await fetch(`${baseUrl}/patients`);
  const patientsHtml = await patients.text();
  assert.equal(patients.status, 200);
  assert.match(patients.headers.get("content-type"), /^text\/html\b/);
  assert.match(patientsHtml, /id="patientPriorityEntries"/);
  assert.match(patientsHtml, /src="\/js\/patients\.js"/);
  assert.doesNotMatch(patientsHtml, /id="manageSlots"/);
});

test("demo auth rejects requests without X-Demo-User-Id", async () => {
  const { response, body } = await request("/api/me");
  assert.equal(response.status, 401);
  assert.match(body.error, /Thiếu tài khoản demo/);
});

test("demo auth blocks patient from staff-only endpoint", async () => {
  const { response, body } = await request("/api/appointments", {
    headers: headers(1),
  });
  assert.equal(response.status, 403);
  assert.equal(body.error, "Không đủ quyền");
});

test("patient can book an available slot", async () => {
  const { response, body } = await request("/api/appointments", {
    method: "POST",
    headers: headers(1),
    body: JSON.stringify({ slotId: 1, type: "online" }),
  });
  assert.equal(response.status, 201);
  assert.equal(body.data.slotId, 1);
  assert.equal(body.data.status, "booked");
  assert.equal(body.data.type, "online");
});

test("patient cannot book an already booked slot", async () => {
  const { response, body } = await request("/api/appointments", {
    method: "POST",
    headers: headers(1),
    body: JSON.stringify({ slotId: 2, type: "in_person" }),
  });
  assert.equal(response.status, 409);
  assert.equal(body.error, "Khung giờ đã được đặt");
});

test("cancel appointment returns its slot to available", async () => {
  const cancel = await request("/api/appointments/1/cancel", {
    method: "POST",
    headers: headers(1),
    body: "{}",
  });
  assert.equal(cancel.response.status, 200);
  assert.equal(cancel.body.data.status, "cancelled");

  const slots = await request(`/api/doctors/1/slots?date=${cancel.body.data.date}`, {
    headers: headers(1),
  });
  assert.equal(slots.response.status, 200);
  assert.ok(slots.body.data.some((slot) => slot.id === 2 && slot.status === "available"));
});

test("staff confirms booked appointment", async () => {
  const { response, body } = await request("/api/appointments/1/confirm", {
    method: "POST",
    headers: headers(2),
    body: "{}",
  });
  assert.equal(response.status, 200);
  assert.equal(body.data.id, 1);
  assert.equal(body.data.status, "confirmed");
});

test("staff can create a new available slot", async () => {
  const { response, body } = await request("/api/slots", {
    method: "POST",
    headers: headers(2),
    body: JSON.stringify({
      doctorId: 2,
      date: "2099-01-20",
      startTime: "11:00",
      endTime: "11:30",
    }),
  });
  assert.equal(response.status, 201);
  assert.equal(body.data.doctorId, 2);
  assert.equal(body.data.date, "2099-01-20");
  assert.equal(body.data.startTime, "11:00");
  assert.equal(body.data.endTime, "11:30");
  assert.equal(body.data.status, "available");
});

test("demo login requires a correct password", async () => {
  const { response, body } = await request("/api/demo-login", {
    method: "POST",
    body: JSON.stringify({ email: "an@medbook.local", password: "sai-mat-khau" }),
  });
  assert.equal(response.status, 401);
  assert.equal(body.error, "Sai email hoặc mật khẩu demo");
});

test("demo login cannot be bypassed with userId alone", async () => {
  const { response } = await request("/api/demo-login", {
    method: "POST",
    body: JSON.stringify({ userId: 2 }),
  });
  assert.equal(response.status, 400);
});

test("staff cannot reopen a slot that still has an active appointment", async () => {
  // Slot 2 đang giữ appointment 1 ở trạng thái booked theo seed.
  const { response, body } = await request("/api/slots/2", {
    method: "PUT",
    headers: headers(2),
    body: JSON.stringify({ status: "available" }),
  });
  assert.equal(response.status, 409);
  assert.equal(body.error, "Không thể mở lại khung giờ đang có lịch hẹn");
});

test("staff can reopen a slot once its appointment is cancelled", async () => {
  await request("/api/appointments/1/cancel", {
    method: "POST",
    headers: headers(2),
    body: "{}",
  });
  const { response, body } = await request("/api/slots/2", {
    method: "PUT",
    headers: headers(2),
    body: JSON.stringify({ status: "available" }),
  });
  assert.equal(response.status, 200);
  assert.equal(body.data.status, "available");
});

test("concurrent booking of the same slot produces exactly one success", async () => {
  const book = () =>
    request("/api/appointments", {
      method: "POST",
      headers: headers(1),
      body: JSON.stringify({ slotId: 1, type: "in_person" }),
    });

  const results = await Promise.all([book(), book()]);
  const statuses = results.map((item) => item.response.status).sort();
  assert.deepEqual(statuses, [201, 409]);
});

test("staff can update slot status", async () => {
  const { response, body } = await request("/api/slots/3", {
    method: "PUT",
    headers: headers(2),
    body: JSON.stringify({ status: "booked" }),
  });
  assert.equal(response.status, 200);
  assert.equal(body.data.id, 3);
  assert.equal(body.data.status, "booked");
});

function call(user, path, method = "GET", payload) {
  return request(`/api${path}`, {
    method,
    headers: headers(user),
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
}

async function createFutureSlot(doctorId = 1, startTime = "10:00", endTime = "10:30") {
  const result = await call(2, "/slots", "POST", { doctorId, date: "2099-01-20", startTime, endTime });
  assert.equal(result.response.status, 201);
  return result.body.data.id;
}

test("staff cannot add duplicate or overlapping slots for the same doctor on the same date", async () => {
  const date = "2099-01-20";
  const original = await createFutureSlot();
  await call(2, `/slots/${original}`, "PUT", { status: "booked" });
  for (const [startTime, endTime] of [["10:00:00", "10:30:00"], ["09:45", "10:15"], ["10:15", "10:45"]]) {
    const result = await call(2, "/slots", "POST", { doctorId: 1, date, startTime, endTime });
    assert.equal(result.response.status, 409);
    assert.equal(result.body.error, "Bác sĩ đã có khung giờ làm việc trùng thời gian");
  }
  await createFutureSlot(1, "10:30", "11:00");
  await createFutureSlot(4);
  const otherDay = await call(2, "/slots", "POST", {
    doctorId: 1, date: "2099-01-21", startTime: "10:00", endTime: "10:30",
  });
  assert.equal(otherDay.response.status, 201);
});

test("staff cannot move a slot into another slot for the same doctor", async () => {
  await createFutureSlot();
  const slotId = await createFutureSlot(1, "10:30", "11:00");
  const rejected = await call(2, `/slots/${slotId}`, "PUT", { startTime: "10:15" });
  assert.equal(rejected.response.status, 409);
  assert.equal(rejected.body.error, "Bác sĩ đã có khung giờ làm việc trùng thời gian");
  const changed = await call(2, `/slots/${slotId}`, "PUT", { endTime: "11:30" });
  assert.equal(changed.response.status, 200);
  assert.equal(changed.body.data.startTime, "10:30");
  assert.equal(changed.body.data.endTime, "11:30");
});

test("concurrent slot creation and edits serialize the doctor's schedule checks", async () => {
  const date = "2099-01-20";
  const firstSlot = { doctorId: 1, date, startTime: "10:00", endTime: "10:30" };
  const creates = await Promise.all([
    call(2, "/slots", "POST", firstSlot),
    call(7, "/slots", "POST", firstSlot),
  ]);
  assert.deepEqual(creates.map(({ response }) => response.status).sort(), [201, 409]);

  const slotId = await createFutureSlot(1, "12:00", "12:30");
  const [create, edit] = await Promise.all([
    call(2, "/slots", "POST", { ...firstSlot, startTime: "11:00", endTime: "11:30" }),
    call(7, `/slots/${slotId}`, "PUT", { startTime: "11:15", endTime: "11:45" }),
  ]);
  assert.ok(
    (create.response.status === 201 && edit.response.status === 409)
    || (create.response.status === 409 && edit.response.status === 200),
  );
});

async function reopen(slotId) {
  for (const status of ["booked", "available"]) {
    const result = await call(2, `/slots/${slotId}`, "PUT", { status });
    assert.equal(result.response.status, 200);
  }
}

async function join(user, doctorId = null) {
  const result = await call(user, "/waiting-list", "POST", { specialization_id: 1, doctor_id: doctorId });
  assert.equal(result.response.status, 201);
  return result.body.data;
}

async function pending(user) {
  const result = await call(user, "/offers/pending");
  assert.equal(result.response.status, 200);
  return result.body.data;
}

function respond(user, id, decision = "Accepted") {
  return call(user, `/offers/${id}/respond`, "POST", { decision });
}

function setPriority(user, patientId, priority) {
  return call(user, `/staff/patients/${patientId}/priority`, "PATCH", { waitlist_priority: priority });
}

test("only staff can read or update patient priorities", async () => {
  const listPath = "/api/staff/patients/priorities";
  const patchPath = "/api/staff/patients/1/priority";
  const change = { method: "PATCH", body: JSON.stringify({ waitlist_priority: 3 }) };
  for (const [url, options] of [[listPath, {}], [patchPath, change]]) {
    const anonymous = await request(url, options);
    assert.equal(anonymous.response.status, 401);
    assert.equal(anonymous.body.code, "UNAUTHENTICATED");
    const patient = await request(url, { ...options, headers: headers(1) });
    assert.equal(patient.response.status, 403);
    assert.equal(patient.body.code, "FORBIDDEN");
  }
  const list = await call(2, "/staff/patients/priorities");
  assert.equal(list.response.status, 200);
  assert.equal(list.body.data.find(({ id }) => id === 1).waitlist_priority, 1);
  assert.ok(list.body.data.every((patient) =>
    Object.keys(patient).sort().join(",") === "id,name,waitlist_priority",
  ));
});

test("staff can set an unset priority and update a saved priority with validation", async () => {
  await pool.query("update patients set waitlist_priority = null where id = 1");
  const before = await call(2, "/staff/patients/priorities");
  assert.equal(before.body.data.find(({ id }) => id === 1).waitlist_priority, null);
  assert.equal((await call(1, "/waiting-list", "POST", { specialization_id: 1 })).body.code, "PRIORITY_UNSET");

  const assigned = await setPriority(2, 1, 3);
  assert.equal(assigned.response.status, 200);
  assert.deepEqual(assigned.body.data, { id: 1, name: "Nguyễn Minh An", waitlist_priority: 3 });
  assert.equal((await join(1)).status, "active");

  const changed = await setPriority(2, 1, 2);
  assert.equal(changed.response.status, 200);
  assert.equal(changed.body.data.waitlist_priority, 2);
  for (const body of [{}, { waitlist_priority: "3" }, { waitlist_priority: 1.5 }, { waitlist_priority: null },
    { waitlist_priority: 4 }, { waitlist_priority: 1, name: "Unexpected" }]) {
    const invalid = await call(2, "/staff/patients/1/priority", "PATCH", body);
    assert.equal(invalid.response.status, 400);
    assert.equal(invalid.body.code, "INVALID_INPUT");
  }
  assert.equal((await setPriority(2, "1x", 3)).body.code, "INVALID_INPUT");
  const missing = await setPriority(2, 999999, 3);
  assert.equal(missing.response.status, 404);
  assert.equal(missing.body.code, "PATIENT_NOT_FOUND");

  await migrateAndSeed();
  const after = await call(2, "/staff/patients/priorities");
  assert.equal(after.body.data.find(({ id }) => id === 1).waitlist_priority, 2);
});

test("staff priority updates reorder the next offer and preserve a pending offer", async () => {
  const slotId = await createFutureSlot();
  await join(4);
  await join(3);
  await reopen(slotId);
  assert.equal((await setPriority(2, 3, 1)).response.status, 200);
  await sweepOffers();
  const firstOffer = await pending(3);
  assert.equal(firstOffer.slot_id, slotId);
  assert.equal(await pending(4), null);

  assert.equal((await setPriority(7, 3, 3)).response.status, 200);
  await sweepOffers();
  assert.deepEqual(await pending(3), firstOffer);
  assert.equal(await pending(4), null);
  assert.equal((await respond(3, firstOffer.id, "Declined")).response.status, 200);
  await sweepOffers();
  assert.equal((await pending(4)).slot_id, slotId);
});

test("validates enrollment, role, ownership and lists the requested entry scope", async () => {
  const anonymous = await request("/api/waiting-list");
  assert.equal(anonymous.body.code, "UNAUTHENTICATED");
  assert.equal((await call("1x", "/waiting-list")).response.status, 401);
  assert.equal((await call(2, "/waiting-list", "POST", {})).body.code, "FORBIDDEN");
  assert.equal((await call(1, "/staff/waiting-list")).body.code, "FORBIDDEN");
  for (const [payload, code] of [
    [{ specialization_id: "1" }, "INVALID_INPUT"],
    [{ specialization_id: 1, patient_id: 2 }, "INVALID_INPUT"],
    [{ specialization_id: 100 }, "SPECIALIZATION_NOT_FOUND"],
    [{ specialization_id: 1, doctor_id: 100 }, "DOCTOR_NOT_FOUND"],
    [{ specialization_id: 1, doctor_id: 2 }, "DOCTOR_SPECIALIZATION_MISMATCH"],
  ]) {
    assert.equal((await call(1, "/waiting-list", "POST", payload)).body.code, code);
  }
  const malformed = await request("/api/waiting-list", { method: "POST", headers: headers(1), body: "{" });
  assert.equal(malformed.body.code, "INVALID_INPUT");
  await pool.query("update patients set waitlist_priority = null where id = 5");
  assert.equal((await call(6, "/waiting-list", "POST", { specialization_id: 1 })).body.code, "PRIORITY_UNSET");

  const entry = await join(1);
  assert.equal((await call(1, "/waiting-list", "POST", { specialization_id: 1 })).body.code, "ENTRY_EXISTS");
  assert.equal((await call(3, `/waiting-list/${entry.id}`, "DELETE")).body.code, "ENTRY_NOT_OWNED");
  assert.deepEqual((await call(3, "/waiting-list")).body.data, []);
  const { body: staff } = await call(2, "/staff/waiting-list");
  assert.deepEqual(staff.data.map(({ id, patient_id }) => ({ id, patient_id })), [{ id: entry.id, patient_id: 1 }]);
  assert.equal(staff.data[0].waitlist_priority, undefined);
  assert.equal(staff.data[0].patientPhone, undefined);
  const cancelled = await call(1, `/waiting-list/${entry.id}`, "DELETE");
  assert.equal(cancelled.body.data.status, "cancelled");
  assert.equal((await call(1, "/waiting-list")).body.data[0].status, "cancelled");
  assert.deepEqual((await call(2, "/staff/waiting-list")).body.data, []);
  assert.notEqual((await join(1)).id, entry.id);
});

test("cancelling an appointment creates a hold and accepting creates exactly one new appointment", async () => {
  const slotId = await createFutureSlot();
  const entry = await join(3);
  await sweepOffers();
  assert.equal(await pending(3), null, "Creating a slot or joining the list must not dispatch");
  const booked = await call(1, "/appointments", "POST", { slotId });
  assert.equal(booked.response.status, 201);
  await call(1, `/appointments/${booked.body.data.id}/cancel`, "POST");
  await sweepOffers();
  const offer = await pending(3);
  assert.equal(offer.waiting_list_entry_id, entry.id);
  assert.equal(offer.slot.id, slotId);
  assert.equal(Date.parse(offer.expires_at) - Date.parse(offer.created_at), 900000);
  assert.equal(await pending(1), null);
  assert.equal((await respond(1, offer.id)).body.code, "OFFER_NOT_OWNED");
  assert.equal((await respond(3, offer.id, "accepted")).body.code, "INVALID_INPUT");
  assert.equal((await call(1, "/appointments", "POST", { slotId })).response.status, 409);
  assert.equal((await call(2, `/slots/${slotId}`, "PUT", { status: "available" })).response.status, 409);
  for (const path of ["/slots/available", "/doctors/1/slots?date=2099-01-20"]) {
    assert.ok((await call(1, path)).body.data.every((slot) => slot.id !== slotId));
  }
  const results = await Promise.all([respond(3, offer.id), respond(3, offer.id)]);
  assert.deepEqual(results.map((item) => item.response.status).sort(), [200, 409]);
  const accepted = results.find((item) => item.response.status === 200).body.data;
  assert.equal(accepted.offer.status, "Accepted");
  assert.deepEqual(accepted.appointment, {
    id: accepted.appointment.id, slot_id: slotId, patient_id: 2, status: "booked", type: "in_person",
  });
  assert.equal((await call(3, "/waiting-list")).body.data[0].status, "fulfilled");
  const confirmed = await call(2, `/appointments/${accepted.appointment.id}/confirm`, "POST");
  assert.equal(confirmed.body.data.status, "confirmed");
});

test("decline, expiry and withdrawal advance the same hold without inviting a patient twice", async () => {
  const slotId = await createFutureSlot();
  const highest = await join(4);
  await join(4, 1);
  await join(3);
  const last = await join(1);
  await reopen(slotId);
  await sweepOffers();
  const first = await pending(4);
  assert.notEqual(first.waiting_list_entry_id, highest.id);
  const decline = await respond(4, first.id, "Declined");
  assert.equal(decline.body.data.appointment, null);
  assert.equal((await call(1, "/appointments", "POST", { slotId })).response.status, 409);
  assert.equal((await call(2, `/staff/slots/${slotId}/assign`, "POST", {
    patient_id: 1, reason: "Between offers",
  })).body.code, "SLOT_UNAVAILABLE");
  await sweepOffers();
  const second = await pending(3);
  assert.equal(second.slot_id, slotId);
  assert.equal(Date.parse(second.expires_at) - Date.parse(second.created_at), 900000);
  await pool.query(
    `update slot_offers set created_at = now() - interval '15 minutes', expires_at = now() where id = $1`,
    [second.id],
  );
  assert.equal(await pending(3), null);
  assert.equal((await respond(3, second.id)).body.code, "OFFER_EXPIRED");
  const stop = startOfferScheduler();
  try {
    let third = null;
    for (let attempt = 0; attempt < 30 && !third; attempt += 1) {
      third = await pending(1);
      if (!third) await delay(50);
    }
    assert.equal(third?.waiting_list_entry_id, last.id);
    assert.equal((await call(1, `/waiting-list/${last.id}`, "DELETE")).body.data.status, "cancelled");
    assert.equal(await pending(1), null);
  } finally {
    await stop();
  }
  await sweepOffers();
  const { rows } = await pool.query("select status from slot_offers where slot_id = $1 order by id", [slotId]);
  assert.deepEqual(rows.map(({ status }) => status), ["Declined", "Expired", "Declined"]);
  assert.ok((await call(1, "/slots/available")).body.data.some((slot) => slot.id === slotId));
});

test("staff can revoke or overwrite an offer with an audit record and can assign a free slot", async () => {
  const slotId = await createFutureSlot();
  const freeSlot = await createFutureSlot(4, "11:00", "11:30");
  const entry = await join(3);
  await reopen(slotId);
  await sweepOffers();
  const first = await pending(3);
  const staffOffer = await call(2, `/staff/slots/${slotId}/offer`);
  assert.deepEqual(staffOffer.body.data, {
    id: first.id, slot_id: slotId, status: "pending", expires_at: first.expires_at,
  });
  assert.equal((await call(2, `/staff/offers/${first.id}/revoke`, "POST", { reason: " " })).response.status, 400);
  const revoked = await call(2, `/staff/offers/${first.id}/revoke`, "POST", { reason: " Điều phối lại " });
  assert.equal(revoked.body.data.offer.status, "Revoked");
  await sweepOffers();
  assert.equal(await pending(3), null);
  await reopen(slotId);
  await sweepOffers();
  const second = await pending(3);
  const assign = (target, offerId) => call(2, `/staff/slots/${target}/assign`, "POST", {
    patient_id: 3, reason: "Gán lịch", offer_id: offerId,
  });
  assert.equal((await assign(slotId, first.id)).body.code, "STALE_OFFER");
  assert.equal(await pending(3).then((offer) => offer.id), second.id);
  const assigned = await assign(slotId, second.id);
  assert.equal(assigned.response.status, 201);
  assert.equal(assigned.body.data.revoked_offer_id, second.id);
  assert.equal(await pending(3), null);
  const freeAssignment = await assign(freeSlot);
  assert.equal(freeAssignment.response.status, 201);
  assert.equal(freeAssignment.body.data.revoked_offer_id, null);
  assert.equal((await call(3, "/waiting-list")).body.data.find((row) => row.id === entry.id).status, "active");
  const { rows } = await pool.query(`select staff_user_id, action, reason, offer_id, patient_id
    from waitlist_staff_interventions order by id`);
  assert.deepEqual(rows, [
    { staff_user_id: 2, action: "revoke", reason: "Điều phối lại", offer_id: first.id, patient_id: 2 },
    { staff_user_id: 2, action: "assign", reason: "Gán lịch", offer_id: second.id, patient_id: 3 },
    { staff_user_id: 2, action: "assign", reason: "Gán lịch", offer_id: null, patient_id: 3 },
  ]);
});

test("offer acceptance conflicts with a later legacy booking and future writes protect assigned appointments", async () => {
  const target = await createFutureSlot();
  const overlap = await createFutureSlot(2, "10:15", "10:45");
  const adjacent = await createFutureSlot(4, "10:45", "11:15");
  await join(4);
  await join(3);
  await reopen(target);
  await sweepOffers();
  const first = await pending(4);
  assert.equal((await call(4, "/appointments", "POST", { slotId: overlap })).response.status, 201);
  assert.equal((await respond(4, first.id)).body.code, "SCHEDULE_CONFLICT");
  await sweepOffers();
  const next = await pending(3);
  assert.equal(next.slot_id, target);
  const accepted = await respond(3, next.id);
  assert.equal(accepted.response.status, 200);
  assert.equal((await call(3, "/appointments", "POST", { slotId: adjacent })).response.status, 201);
  assert.equal((await call(2, `/slots/${adjacent}`, "PUT", { startTime: "10:15" })).response.status, 409);
  assert.equal((await call(2, `/slots/${target}`, "PUT", { endTime: "10:46" })).response.status, 409);
  const anotherOverlap = await createFutureSlot(3, "10:29", "10:31");
  assert.equal((await call(3, "/appointments", "POST", { slotId: anotherOverlap })).response.status, 409);
  assert.equal((await call(2, `/staff/slots/${anotherOverlap}/assign`, "POST", {
    patient_id: 2, reason: "Overlap",
  })).body.code, "SCHEDULE_CONFLICT");
});

test("bootstrapping an existing database retains cancelled appointments, edited slots and live holds", async () => {
  const first = await createFutureSlot();
  await join(3);
  await reopen(first);
  await sweepOffers();
  const offer = await pending(3);
  await call(1, "/appointments/1/cancel", "POST");
  await call(2, "/slots/3", "PUT", { startTime: "09:05" });
  await Promise.all([migrateAndSeed(), migrateAndSeed()]);
  assert.deepEqual(await pending(3), offer);
  const { rows: [row] } = await pool.query(
    `select (select status from appointments where id = 1) as status,
      (select start_time::text from slots where id = 3) as starts`,
  );
  assert.deepEqual(row, { status: "cancelled", starts: "09:05:00" });
});

test("concurrent acceptance and staff reassignment commit exactly one appointment", async () => {
  const slotId = await createFutureSlot();
  await join(3);
  await reopen(slotId);
  await sweepOffers();
  const offer = await pending(3);
  const [response, assignment] = await Promise.all([
    respond(3, offer.id),
    call(2, `/staff/slots/${slotId}/assign`, "POST", { patient_id: 3, offer_id: offer.id, reason: "Override" }),
  ]);
  const { rows: [state] } = await pool.query(`select
    (select count(*)::int from appointments where slot_id = $1 and status = 'booked') as booked,
    (select status from slot_offers where id = $2) as offer,
    (select count(*)::int from waitlist_staff_interventions where offer_id = $2) as audits,
    (select count(*)::int from slot_dispatch_holds where slot_id = $1 and ended_at is null) as holds`,
  [slotId, offer.id]);
  if (response.response.status === 200) {
    assert.equal(assignment.body.code, "STALE_OFFER");
    assert.deepEqual(state, { booked: 1, offer: "Accepted", audits: 0, holds: 0 });
  } else {
    assert.equal(assignment.response.status, 201);
    assert.equal(response.body.code, "OFFER_NOT_PENDING");
    assert.deepEqual(state, { booked: 1, offer: "Revoked", audits: 1, holds: 0 });
  }
});
