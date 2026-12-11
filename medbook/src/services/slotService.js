const { withTransaction } = require("../db/pool");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const waitlistRepository = require("../repositories/waitlistRepository");
const { positiveId, required, validDate, validTime } = require("../utils/validate");
const { httpError } = require("../errors");

function normalizeTime(time) {
  if (!validTime(time)) throw httpError(400, "Giờ khám không hợp lệ");
  return time.length === 5 ? time + ":00" : time;
}

async function listManageableSlots({ date }) {
  if (date !== undefined && !validDate(date)) throw httpError(400, "Ngày khám không hợp lệ");
  return slotRepository.listAllUpcoming({ date });
}

async function createSlot({ doctorId, date, startTime, endTime }) {
  const id = positiveId(required(doctorId, "doctorId"), true);
  if (!id || !validDate(date)) throw httpError(400, "Bác sĩ hoặc ngày khám không hợp lệ");
  const start = normalizeTime(startTime);
  const end = normalizeTime(endTime);
  if (start >= end) throw httpError(400, "Giờ bắt đầu phải trước giờ kết thúc");

  try {
    return await slotRepository.createSlot({ doctorId: id, date, startTime: start, endTime: end });
  } catch (error) {
    if (error.code === "23503" && error.constraint === "slots_doctor_id_fkey") {
      throw httpError(404, "Không tìm thấy bác sĩ");
    }
    throw error;
  }
}

async function updateSlot({ id, startTime, endTime, status }) {
  const slotId = positiveId(id, true);
  if (!slotId) throw httpError(400, "ID khung giờ không hợp lệ");
  if (status !== undefined && !["available", "booked"].includes(status)) {
    throw httpError(400, "Trạng thái slot không hợp lệ");
  }
  const start = startTime === undefined ? undefined : normalizeTime(startTime);
  const end = endTime === undefined ? undefined : normalizeTime(endTime);

  return withTransaction(async (client) => {
    const slot = await slotRepository.findForUpdate(client, slotId);
    if (!slot) throw httpError(404, "Không tìm thấy khung giờ");
    if (await waitlistRepository.findActiveHold(client, slotId)) {
      throw httpError(409, "Khung giờ đang được giữ cho danh sách chờ");
    }

    const active = await appointmentRepository.findActiveBySlot(client, slotId);
    if (active && status === "available") {
      throw httpError(409, "Không thể mở lại khung giờ đang có lịch hẹn");
    }

    const proposed = { ...slot, start_time: start ?? slot.start_time, end_time: end ?? slot.end_time };
    if (start !== undefined || end !== undefined) {
      if (proposed.start_time >= proposed.end_time) {
        throw httpError(400, "Giờ bắt đầu phải trước giờ kết thúc");
      }
      if (active) {
        await waitlistRepository.lockPatient(client, active.patient_id);
        if (await appointmentRepository.hasScheduleConflict(client, active.patient_id, proposed, {
          legacy: true, appointmentId: active.id,
        })) {
          throw httpError(409, "Bệnh nhân có lịch khám trùng giờ");
        }
      }
    }

    await slotRepository.updateSlot(client, { id: slotId, startTime: start, endTime: end, status });
    if (slot.status === "booked" && status === "available") {
      await waitlistRepository.recordAvailability(client, slotId, "staff_reopened");
    } else if (status === "booked") {
      await waitlistRepository.closeOpenEvents(client, slotId);
    }
    return slotRepository.findDetailedById(slotId, client);
  });
}

module.exports = { listManageableSlots, createSlot, updateSlot };
