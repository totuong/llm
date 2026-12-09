async function findNextSlotAvailable(client) {
  const { rows } = await client.query(
    `select e.id, e.slot_id, s.date::text as date, s.start_time::text as start_time
     from slot_availability_events e
     join slots s on s.id = e.slot_id
     where e.processed_at is null
     order by s.date, s.start_time, s.id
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

async function findEligibleCandidate(client, slotId) {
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
    [slotId],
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

module.exports = {
  findNextSlotAvailable,
  getInitialDispatchState,
  findEligibleCandidate,
  lockPatient,
  createInitialOffer,
  markAvailabilityEventProcessed,
};
