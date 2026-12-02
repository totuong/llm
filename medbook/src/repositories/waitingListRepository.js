const { query } = require("../db/pool");

function entrySelect(where = "") {
  return `
    select
      w.id,
      w.patient_id as "patientId",
      p.name as "patientName",
      p.phone,
      w.specialization_id as "specializationId",
      sp.name as specialization,
      w.doctor_id as "doctorId",
      d.name as "doctorName",
      w.priority,
      w.status,
      w.created_at as "createdAt"
    from waiting_list_entries w
    join patients p on p.id = w.patient_id
    join specializations sp on sp.id = w.specialization_id
    left join doctors d on d.id = w.doctor_id
    ${where}
    order by case w.priority when 'urgent' then 1 when 'high' then 2 else 3 end, w.created_at, w.id
  `;
}

async function findReferences({ patientId, specializationId, doctorId }) {
  const rows = await query(
    `select
       exists (select 1 from patients where id = $1) as patient,
       exists (select 1 from specializations where id = $2) as specialization,
       ($3::int is null or exists (select 1 from doctors where id = $3)) as doctor`,
    [patientId, specializationId, doctorId],
  );
  return rows[0];
}

async function createEntry({ patientId, specializationId, doctorId, priority }) {
  const rows = await query(
    `insert into waiting_list_entries (patient_id, specialization_id, doctor_id, priority)
     values ($1, $2, $3, $4)
     returning id`,
    [patientId, specializationId, doctorId, priority],
  );
  const entries = await query(entrySelect("where w.id = $1"), [rows[0].id]);
  return entries[0];
}

async function listForStaff({ specializationId, status }) {
  const params = [status];
  let where = "where w.status = $1";
  if (specializationId) {
    params.push(specializationId);
    where += ` and w.specialization_id = $${params.length}`;
  }
  return query(entrySelect(where), params);
}

async function findMatchingCandidatesForSlot(client, slot) {
  // FR-004 ordering; FR-005 overlap, FR-009 no re-offer, FR-013 one pending offer per patient.
  const result = await client.query(
    `select w.id, w.patient_id
     from waiting_list_entries w
     where w.status = 'waiting'
       and w.specialization_id = $2
       and (w.doctor_id is null or w.doctor_id = $3)
       and not exists (
         select 1 from appointment_offers o
         where o.patient_id = w.patient_id
           and (o.status = 'pending' or (o.slot_id = $1 and o.status in ('rejected', 'expired')))
       )
       and not exists (
         select 1 from appointments a
         join slots s on s.id = a.slot_id
         join slots t on t.id = $1
         where a.patient_id = w.patient_id
           and a.status in ('booked', 'confirmed')
           and s.date = t.date
           and s.start_time < t.end_time
           and s.end_time > t.start_time
       )
     order by
       case w.priority when 'urgent' then 1 when 'high' then 2 else 3 end,
       w.created_at,
       w.id`,
    [slot.id, slot.specialization_id, slot.doctor_id],
  );
  return result.rows;
}

async function updateStatus(client, id, status) {
  await client.query(
    "update waiting_list_entries set status = $2, updated_at = now() where id = $1",
    [id, status],
  );
}

module.exports = {
  findReferences,
  createEntry,
  listForStaff,
  findMatchingCandidatesForSlot,
  updateStatus,
};
