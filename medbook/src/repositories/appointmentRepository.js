const { pool, query } = require("../db/pool");

function appointmentSelect(where = "") {
  return `
    select
      a.id,
      a.patient_id as "patientId",
      p.name as "patientName",
      p.phone as "patientPhone",
      a.slot_id as "slotId",
      a.status,
      a.type,
      to_char(a.created_at, 'YYYY-MM-DD HH24:MI') as "createdAt",
      s.doctor_id as "doctorId",
      d.name as "doctorName",
      sp.name as specialization,
      d.room,
      to_char(s.date, 'YYYY-MM-DD') as date,
      to_char(s.start_time, 'HH24:MI') as "startTime",
      to_char(s.end_time, 'HH24:MI') as "endTime"
    from appointments a
    join patients p on p.id = a.patient_id
    join slots s on s.id = a.slot_id
    join doctors d on d.id = s.doctor_id
    join specializations sp on sp.id = d.specialization_id
    ${where}
    order by s.date desc, s.start_time desc
  `;
}

async function findDetailedById(id, client = pool) {
  const { rows } = await client.query(appointmentSelect("where a.id = $1"), [id]);
  return rows[0] || null;
}

async function listByPatient(patientId) {
  return query(appointmentSelect("where a.patient_id = $1"), [patientId]);
}

async function listForStaff({ date }) {
  const params = [];
  const filters = [];
  if (date) {
    params.push(date);
    filters.push(`s.date = $${params.length}`);
  }
  const where = filters.length ? `where ${filters.join(" and ")}` : "";
  return query(appointmentSelect(where), params);
}

async function create(client, { patientId, slotId, type }) {
  const result = await client.query(
    `insert into appointments (patient_id, slot_id, status, type)
     values ($1, $2, 'booked', $3)
     on conflict (slot_id) where status in ('booked', 'confirmed') do nothing
     returning id, patient_id, slot_id, status, type`,
    [patientId, slotId, type],
  );
  return result.rows[0];
}

async function findById(client, id, lock = false) {
  const result = await client.query(
    `select id, patient_id, slot_id, status from appointments where id = $1${lock ? " for update" : ""}`,
    [id],
  );
  return result.rows[0] || null;
}

async function updateStatus(client, id, status) {
  await client.query("update appointments set status = $2 where id = $1", [id, status]);
}

async function findActiveBySlot(client, slotId) {
  const { rows } = await client.query(
    `select id, patient_id from appointments
     where slot_id = $1 and status in ('booked', 'confirmed')`,
    [slotId],
  );
  return rows[0] || null;
}

function waitlistOrigin(appointmentId) {
  return `(exists (select 1 from slot_offers where appointment_id = ${appointmentId})
    or exists (select 1 from waitlist_staff_interventions
      where action = 'assign' and appointment_id = ${appointmentId}))`;
}

async function hasScheduleConflict(client, patientId, slot, { legacy = false, appointmentId = null } = {}) {
  const { rows: [result] } = await client.query(
    `select exists (
      select 1 from appointments a join slots s on s.id = a.slot_id
      where a.patient_id = $1 and a.slot_id <> $2 and a.status in ('booked', 'confirmed')
        and s.date = $3 and s.start_time < $5 and $4 < s.end_time
        and (not $6::boolean or ${waitlistOrigin("a.id")} or ${waitlistOrigin("$7")})
    ) as conflict`,
    [patientId, slot.id, slot.date, slot.start_time, slot.end_time, legacy, appointmentId],
  );
  return result.conflict;
}

module.exports = {
  appointmentSelect,
  findDetailedById,
  listByPatient,
  listForStaff,
  create,
  findById,
  updateStatus,
  findActiveBySlot,
  hasScheduleConflict,
};
