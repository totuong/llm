const { pool, query } = require("../db/pool");

const availableFilter = `s.status = 'available' and s.date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date
  and not exists (select 1 from slot_dispatch_holds h where h.slot_id = s.id and h.ended_at is null)
  and not exists (select 1 from slot_offers o where o.slot_id = s.id and o.status = 'pending')`;

function slotSelect(where = "") {
  return `
    select
      s.id,
      s.doctor_id as "doctorId",
      d.name as "doctorName",
      d.title,
      d.room,
      sp.id as "specializationId",
      sp.name as specialization,
      to_char(s.date, 'YYYY-MM-DD') as date,
      to_char(s.start_time, 'HH24:MI') as "startTime",
      to_char(s.end_time, 'HH24:MI') as "endTime",
      s.status
    from slots s
    join doctors d on d.id = s.doctor_id
    join specializations sp on sp.id = d.specialization_id
    ${where}
    order by s.date, s.start_time, d.name
  `;
}

async function listAvailable() {
  return query(slotSelect(`where ${availableFilter}`));
}

async function listAllUpcoming({ date } = {}) {
  const params = [];
  let where = "where s.date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date";
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function listAvailableByDoctor(doctorId, date) {
  const params = [doctorId];
  let where = `where s.doctor_id = $1 and ${availableFilter}`;
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function lockDoctorSchedule(client, doctorId) {
  const { rowCount } = await client.query("select id from doctors where id = $1 for no key update", [doctorId]);
  return rowCount === 1;
}

async function hasOverlappingSlot(client, { doctorId, date, startTime, endTime, excludeId = null }) {
  const { rows: [result] } = await client.query(
    `select exists (
      select 1 from slots
      where doctor_id = $1 and date = $2
        and start_time < $4 and end_time > $3 and start_time < end_time
        and ($5::integer is null or id <> $5)
    ) as overlaps`,
    [doctorId, date, startTime, endTime, excludeId],
  );
  return result.overlaps;
}

async function createSlot(client, { doctorId, date, startTime, endTime }) {
  const { rows } = await client.query(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, $2, $3, $4, 'available')
     returning id`,
    [doctorId, date, startTime, endTime],
  );
  return findDetailedById(rows[0].id, client);
}

async function findDetailedById(id, client = pool) {
  const { rows } = await client.query(slotSelect("where s.id = $1"), [id]);
  return rows[0] || null;
}

async function findForUpdate(client, slotId) {
  const result = await client.query(
    `select id, status, doctor_id, date::text as date,
       start_time::text as start_time, end_time::text as end_time
     from slots where id = $1 for update`,
    [slotId],
  );
  return result.rows[0] || null;
}

async function updateStatus(client, slotId, status) {
  const result = await client.query(
    "update slots set status = $2 where id = $1",
    [slotId, status],
  );
  return result.rowCount === 1;
}

async function canAssign(client, slotId) {
  const { rows: [slot] } = await client.query(
    `select start_time < end_time
      and ((date + start_time) at time zone 'Asia/Ho_Chi_Minh') > clock_timestamp() as assignable
     from slots where id = $1`, [slotId],
  );
  return slot.assignable;
}

async function updateSlot(client, { id, startTime, endTime, status }) {
  const { rowCount } = await client.query(
    `update slots
     set
       start_time = coalesce($2, start_time),
       end_time = coalesce($3, end_time),
       status = coalesce($4, status)
     where id = $1`,
    [id, startTime || null, endTime || null, status || null],
  );
  return rowCount === 1;
}

module.exports = {
  slotSelect,
  listAvailable,
  listAllUpcoming,
  listAvailableByDoctor,
  lockDoctorSchedule,
  hasOverlappingSlot,
  createSlot,
  findDetailedById,
  findForUpdate,
  updateStatus,
  canAssign,
  updateSlot,
};
