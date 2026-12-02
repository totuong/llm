const { query } = require("../db/pool");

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
  return query(slotSelect("where s.status = 'available' and s.date >= current_date"));
}

async function listAllUpcoming({ date } = {}) {
  const params = [];
  let where = "where s.date >= current_date";
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function listAvailableByDoctor(doctorId, date) {
  const params = [doctorId];
  let where = "where s.doctor_id = $1 and s.status = 'available' and s.date >= current_date";
  if (date) {
    params.push(date);
    where += ` and s.date = $${params.length}`;
  }
  return query(slotSelect(where), params);
}

async function createSlot({ doctorId, date, startTime, endTime, status = "available" }) {
  const rows = await query(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, $2, $3, $4, $5)
     returning id`,
    [doctorId, date, startTime, endTime, status],
  );
  return findDetailedById(rows[0].id);
}

async function findDetailedById(id) {
  const rows = await query(slotSelect("where s.id = $1"), [id]);
  return rows[0] || null;
}

async function findForUpdate(client, slotId) {
  const result = await client.query(
    "select id, status from slots where id = $1 for update",
    [slotId],
  );
  return result.rows[0] || null;
}

// Locks the slot row and reports whether it still meets the 30-minute lead time,
// comparing in Asia/Ho_Chi_Minh local time (FR-012, FR-014, HT-GAP-23).
async function findForOfferEngine(client, slotId) {
  const result = await client.query(
    `select
       s.id, s.doctor_id, s.status, d.specialization_id,
       (s.date + s.start_time) at time zone 'Asia/Ho_Chi_Minh' >= now() + interval '30 minutes'
         as "leadTimeOk"
     from slots s
     join doctors d on d.id = s.doctor_id
     where s.id = $1
     for update of s`,
    [slotId],
  );
  return result.rows[0] || null;
}

async function updateStatus(client, slotId, status) {
  await client.query("update slots set status = $2 where id = $1", [slotId, status]);
}

async function updateSlot({ id, startTime, endTime, status }) {
  const rows = await query(
    `with previous as (select id, status from slots where id = $1 for update)
     update slots s
     set
       start_time = coalesce($2, s.start_time),
       end_time = coalesce($3, s.end_time),
       status = coalesce($4, s.status)
     from previous
     where s.id = previous.id
     returning s.id, previous.status as "previousStatus"`,
    [id, startTime || null, endTime || null, status || null],
  );
  if (!rows[0]) return null;
  return { ...(await findDetailedById(rows[0].id)), previousStatus: rows[0].previousStatus };
}

module.exports = {
  slotSelect,
  listAvailable,
  listAllUpcoming,
  listAvailableByDoctor,
  createSlot,
  findDetailedById,
  findForUpdate,
  findForOfferEngine,
  updateStatus,
  updateSlot,
};
