const { pool } = require("../db/pool");

const entryColumns = "id, patient_id, specialization_id, doctor_id, status, created_at";
const offerColumns = "id, slot_id, waiting_list_entry_id, status, created_at, expires_at, resolved_at";

async function first(db, sql, params) {
  const { rows } = await db.query(sql, params);
  return rows[0] || null;
}

async function findNextDispatchWork(client) {
  const { rows } = await client.query(
    `select work.*, s.date::text as date, s.start_time::text as start_time
     from (
       select id, slot_id, 'event' as kind, null::integer as offer_id
       from slot_availability_events where processed_at is null
       union all
       select h.id, h.slot_id, 'continue', null
       from slot_dispatch_holds h
       where h.ended_at is null and not exists (
         select 1 from slot_offers o where o.slot_id = h.slot_id and o.status = 'pending'
       )
       union all
       select o.hold_id, o.slot_id, 'expire', o.id
       from slot_offers o
       join slot_dispatch_holds h on h.id = o.hold_id
       where h.ended_at is null and o.status = 'pending' and o.expires_at <= statement_timestamp()
     ) work join slots s on s.id = work.slot_id
     order by s.date, s.start_time, s.id, work.kind
     limit 1`,
  );
  return rows[0] || null;
}

async function getInitialDispatchState(client, event) {
  const { rows } = await client.query(
    `select exists (
         select 1 from slot_availability_events
         where id = $1 and slot_id = $2 and processed_at is null
       ) as "eventOpen",
       exists (
         select 1 from slot_dispatch_holds
         where slot_id = $2 and (ended_at is null or availability_event_id = $1)
       ) as "hasHold",
       exists (
         select 1 from slot_offers where slot_id = $2 and status = 'pending'
       ) as "hasPendingOffer",
       exists (
         select 1 from appointments where slot_id = $2 and status in ('booked', 'confirmed')
       ) as "hasAppointment"`,
    [event.id, event.slot_id],
  );
  return rows[0];
}

async function findEligibleCandidate(client, slotId, holdId = null) {
  const { rows } = await client.query(
    `select e.id, e.patient_id
     from slots s
     join doctors d on d.id = s.doctor_id
     join waiting_list_entries e on e.specialization_id = d.specialization_id
     join patients p on p.id = e.patient_id
     where s.id = $1
       and s.start_time < s.end_time
       and e.status = 'active'
       and (e.doctor_id is null or e.doctor_id = s.doctor_id)
       and p.waitlist_priority is not null
       and not exists (
         select 1 from slot_offers o where o.patient_id = e.patient_id and o.status = 'pending'
       )
       and not exists (
         select 1 from slot_offers o where o.hold_id = $2 and o.patient_id = e.patient_id
       )
       and not exists (
         select 1
         from appointments a
         join slots existing on existing.id = a.slot_id
         where a.patient_id = e.patient_id
           and a.status in ('booked', 'confirmed')
           and existing.date = s.date
           and existing.start_time < s.end_time
           and s.start_time < existing.end_time
       )
     order by p.waitlist_priority desc, (e.doctor_id is not null) desc, e.created_at, e.id
     limit 1`,
    [slotId, holdId],
  );
  return rows[0] || null;
}

async function lockPatient(client, patientId) {
  const result = await client.query("select id from patients where id = $1 for update", [patientId]);
  return result.rowCount === 1;
}

async function createInitialOffer(client, event, candidate) {
  const { rows } = await client.query(
    `with offer_time as materialized (
       select clock_timestamp() as created_at
     ), new_hold as (
       insert into slot_dispatch_holds (slot_id, availability_event_id, created_at)
       select s.id, $1, t.created_at
       from slots s
       cross join offer_time t
       where s.id = $2
         and s.status = 'available'
         and s.start_time < s.end_time
         and (s.date + s.start_time) at time zone 'Asia/Ho_Chi_Minh'
             >= t.created_at + interval '15 minutes'
       returning id, slot_id, created_at
     )
     insert into slot_offers (
       hold_id, slot_id, waiting_list_entry_id, patient_id, created_at, expires_at
     )
     select id, slot_id, $3, $4, created_at, created_at + interval '15 minutes'
     from new_hold
     returning id, hold_id, slot_id, waiting_list_entry_id, patient_id, status, created_at, expires_at`,
    [event.id, event.slot_id, candidate.id, candidate.patient_id],
  );
  return rows[0] || null;
}

async function markAvailabilityEventProcessed(client, event) {
  const result = await client.query(
    `update slot_availability_events set processed_at = clock_timestamp()
     where id = $1 and slot_id = $2 and processed_at is null`,
    [event.id, event.slot_id],
  );
  return result.rowCount === 1;
}

async function closeOpenEvents(client, slotId) {
  await client.query(
    "update slot_availability_events set processed_at = clock_timestamp() where slot_id = $1 and processed_at is null",
    [slotId],
  );
}

async function recordAvailability(client, slotId, source, appointmentId = null) {
  await closeOpenEvents(client, slotId);
  await client.query(
    `insert into slot_availability_events (slot_id, source_type, source_appointment_id)
     values ($1, $2, $3)`,
    [slotId, source, appointmentId],
  );
}

function findActiveHold(client, slotId, lock = false) {
  return first(client, `select id from slot_dispatch_holds where slot_id = $1 and ended_at is null${lock ? " for update" : ""}`, [slotId]);
}

function findPendingBySlot(client, slotId) {
  return first(client, "select id, hold_id, patient_id from slot_offers where slot_id = $1 and status = 'pending'", [slotId]);
}

function findOffer(client, id, lock = false) {
  return first(client, `select *, expires_at <= clock_timestamp() as expired
    from slot_offers where id = $1${lock ? " for update" : ""}`, [id]);
}

async function endHold(client, holdId) {
  await client.query(
    "update slot_dispatch_holds set ended_at = clock_timestamp() where id = $1 and ended_at is null",
    [holdId],
  );
}

function createNextOffer(client, holdId, candidate) {
  return first(client, `with offer_time as materialized (select clock_timestamp() as created_at)
    insert into slot_offers (hold_id, slot_id, waiting_list_entry_id, patient_id, created_at, expires_at)
    select h.id, s.id, $2, $3, t.created_at, t.created_at + interval '15 minutes'
    from slot_dispatch_holds h join slots s on s.id = h.slot_id cross join offer_time t
    where h.id = $1 and h.ended_at is null and s.status = 'booked'
      and s.start_time < s.end_time
      and (s.date + s.start_time) at time zone 'Asia/Ho_Chi_Minh' >= t.created_at + interval '15 minutes'
    returning ${offerColumns}, patient_id, hold_id`, [holdId, candidate.id, candidate.patient_id]);
}

function resolveOffer(client, id, status, appointmentId = null) {
  return first(client, `with offer_time as materialized (select clock_timestamp() as resolved_at)
    update slot_offers set status = $2, appointment_id = $3, resolved_at = t.resolved_at,
      responded_at = case when $2 in ('Accepted', 'Declined') then t.resolved_at end
    from offer_time t
    where id = $1 and status = 'pending'
      and case when $2 = 'Expired' then expires_at <= t.resolved_at else expires_at > t.resolved_at end
    returning slot_offers.id, slot_id, waiting_list_entry_id, status, created_at, expires_at,
      slot_offers.resolved_at`, [id, status, appointmentId]);
}

function readPatientOffer(patientId) {
  return first(pool, `select o.id, o.slot_id, o.waiting_list_entry_id, o.status,
      o.created_at, o.expires_at, o.resolved_at,
      json_build_object('id', s.id, 'doctor_id', s.doctor_id, 'date', to_char(s.date, 'YYYY-MM-DD'),
        'start_time', to_char(s.start_time, 'HH24:MI:SS'), 'end_time', to_char(s.end_time, 'HH24:MI:SS'),
        'doctor_name', d.name, 'specialization_name', sp.name) as slot
    from slot_offers o
    join slot_dispatch_holds h on h.id = o.hold_id and h.ended_at is null
    join slots s on s.id = o.slot_id join doctors d on d.id = s.doctor_id
    join specializations sp on sp.id = d.specialization_id
    where o.patient_id = $1 and o.status = 'pending' and o.expires_at > clock_timestamp()`, [patientId]);
}

function readStaffOffer(slotId) {
  return first(pool, `select offer.*
    from slots s left join lateral (
      select o.id, o.slot_id, o.status, o.expires_at
      from slot_offers o join slot_dispatch_holds h on h.id = o.hold_id and h.ended_at is null
      where o.slot_id = s.id and o.status = 'pending' and o.expires_at > clock_timestamp()
    ) offer on true where s.id = $1`, [slotId]);
}

function addIntervention(client, { staffId, slotId, offerId, patientId, appointmentId, action, reason }) {
  return first(client, `insert into waitlist_staff_interventions
    (staff_user_id, slot_id, offer_id, patient_id, appointment_id, action, reason)
    values ($1, $2, $3, $4, $5, $6, $7) returning id`,
  [staffId, slotId, offerId, patientId, appointmentId, action, reason]);
}

function getEnrollmentCriteria(client, patientId, specializationId, doctorId) {
  return first(client, `select p.waitlist_priority,
      exists (select 1 from specializations where id = $2) as specialization_exists,
      d.specialization_id as doctor_specialization_id
    from patients p left join doctors d on d.id = $3 where p.id = $1`, [patientId, specializationId, doctorId]);
}

async function listPatientPriorities() {
  const { rows } = await pool.query(
    "select id, name, waitlist_priority from patients order by name, id",
  );
  return rows;
}

function updatePatientPriority(patientId, priority) {
  return first(pool, `update patients set waitlist_priority = $2 where id = $1
    returning id, name, waitlist_priority`, [patientId, priority]);
}

function addEntry(client, patientId, specializationId, doctorId) {
  return first(client, `insert into waiting_list_entries (patient_id, specialization_id, doctor_id)
    values ($1, $2, $3) on conflict (patient_id, specialization_id, doctor_id) where status = 'active'
    do nothing returning ${entryColumns}`, [patientId, specializationId, doctorId]);
}

async function listEntries(patientId = null) {
  const { rows } = await pool.query(`select e.id, e.patient_id, e.specialization_id, e.doctor_id,
      e.status, e.created_at, sp.name as specialization_name, d.name as doctor_name
      ${patientId === null ? ", p.name as patient_name" : ""}
    from waiting_list_entries e join specializations sp on sp.id = e.specialization_id
    join patients p on p.id = e.patient_id left join doctors d on d.id = e.doctor_id
    where ${patientId === null ? "e.status = 'active'" : "e.patient_id = $1"}
    order by e.created_at desc, e.id desc`, patientId === null ? [] : [patientId]);
  return rows;
}

function findEntry(client, id) {
  return first(client, `select ${entryColumns} from waiting_list_entries where id = $1`, [id]);
}

function findEntryOffer(client, entryId, patientId) {
  return first(client, `select id, slot_id from slot_offers
    where patient_id = $2 and waiting_list_entry_id = $1 and status = 'pending'`, [entryId, patientId]);
}

function updateEntryStatus(client, id, status) {
  return first(client, `update waiting_list_entries set status = $2 where id = $1 and status = 'active'
    returning ${entryColumns}`, [id, status]);
}

module.exports = {
  findNextDispatchWork,
  getInitialDispatchState,
  findEligibleCandidate,
  lockPatient,
  createInitialOffer,
  markAvailabilityEventProcessed,
  closeOpenEvents,
  recordAvailability,
  findActiveHold,
  findPendingBySlot,
  findOffer,
  endHold,
  createNextOffer,
  resolveOffer,
  readPatientOffer,
  readStaffOffer,
  addIntervention,
  getEnrollmentCriteria,
  listPatientPriorities,
  updatePatientPriority,
  addEntry,
  listEntries,
  findEntry,
  findEntryOffer,
  updateEntryStatus,
};
