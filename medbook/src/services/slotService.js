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

async function ensureSlotDoesNotOverlap(client, slot) {
  // Keep the overlap check and write serialized for this doctor across transactions.
  if (!(await slotRepository.lockDoctorSchedule(client, slot.doctorId))) {
    throw httpError(404, "Không tìm thấy bác sĩ");
  }
  if (await slotRepository.hasOverlappingSlot(client, slot)) {
    throw httpError(409, "Bác sĩ đã có khung giờ làm việc trùng thời gian");
  }
}

async function createSlot({ doctorId, date, startTime, endTime }) {
  const id = positiveId(required(doctorId, "doctorId"), true);
  if (!id || !validDate(date)) throw httpError(400, "Bác sĩ hoặc ngày khám không hợp lệ");
  const start = normalizeTime(startTime);
  const end = normalizeTime(endTime);
  if (start >= end) throw httpError(400, "Giờ bắt đầu phải trước giờ kết thúc");

  const slot = { doctorId: id, date, startTime: start, endTime: end };
  return withTransaction(async (client) => {
    await ensureSlotDoesNotOverlap(client, slot);
    return slotRepository.createSlot(client, slot);
  });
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
      if (proposed.start_time !== slot.start_time || proposed.end_time !== slot.end_time) {
        await ensureSlotDoesNotOverlap(client, {
          doctorId: slot.doctor_id,
          date: slot.date,
          startTime: proposed.start_time,
          endTime: proposed.end_time,
          excludeId: slot.id,
        });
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
