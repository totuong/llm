const { query } = require("../db/pool");

async function createOffer(client, { waitingListEntryId, slotId, patientId, ttlMinutes }) {
  const result = await client.query(
    `insert into appointment_offers (waiting_list_entry_id, slot_id, patient_id, status, expires_at)
     values ($1, $2, $3, 'pending', now() + make_interval(mins => $4))
     returning id, slot_id, patient_id`,
    [waitingListEntryId, slotId, patientId, ttlMinutes],
  );
  return result.rows[0];
}

async function findById(id) {
  const rows = await query("select id, patient_id, slot_id from appointment_offers where id = $1", [id]);
  return rows[0] || null;
}

async function findByIdForUpdate(client, id) {
  const result = await client.query(
    `select id, waiting_list_entry_id, slot_id, patient_id, status, expires_at > now() as "isLive"
     from appointment_offers where id = $1 for update`,
    [id],
  );
  return result.rows[0] || null;
}

async function findActivePendingBySlotForUpdate(client, slotId) {
  const result = await client.query(
    "select id from appointment_offers where slot_id = $1 and status = 'pending' for update",
    [slotId],
  );
  return result.rows[0] || null;
}

async function listByPatient(patientId, status) {
  return query(
    `select
       o.id,
       o.waiting_list_entry_id as "waitingListEntryId",
       o.slot_id as "slotId",
       s.doctor_id as "doctorId",
       d.name as "doctorName",
       sp.name as specialization,
       d.room,
       to_char(s.date, 'YYYY-MM-DD') as date,
       to_char(s.start_time, 'HH24:MI') as "startTime",
       to_char(s.end_time, 'HH24:MI') as "endTime",
       o.status,
       o.expires_at as "expiresAt",
       o.created_at as "createdAt"
     from appointment_offers o
     join slots s on s.id = o.slot_id
     join doctors d on d.id = s.doctor_id
     join specializations sp on sp.id = d.specialization_id
     where o.patient_id = $1 and o.status = $2
     order by o.created_at desc, o.id desc`,
    [patientId, status],
  );
}

async function updateStatus(client, id, status) {
  await client.query(
    "update appointment_offers set status = $2, updated_at = now() where id = $1",
    [id, status],
  );
}

// SKIP LOCKED: an offer currently locked by an accept/decline is left for the next sweep.
async function findExpiredPendingForUpdate(client) {
  const result = await client.query(
    `select id, slot_id from appointment_offers
     where status = 'pending' and expires_at <= now()
     order by id
     for update skip locked`,
  );
  return result.rows;
}

async function revokePendingBySlot(client, slotId) {
  const result = await client.query(
    `update appointment_offers set status = 'revoked', updated_at = now()
     where slot_id = $1 and status = 'pending'`,
    [slotId],
  );
  return result.rowCount;
}

module.exports = {
  createOffer,
  findById,
  findByIdForUpdate,
  findActivePendingBySlotForUpdate,
  listByPatient,
  updateStatus,
  findExpiredPendingForUpdate,
  revokePendingBySlot,
};
