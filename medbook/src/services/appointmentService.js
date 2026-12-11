const { withTransaction } = require("../db/pool");
const appointmentRepository = require("../repositories/appointmentRepository");
const slotRepository = require("../repositories/slotRepository");
const waitlistRepository = require("../repositories/waitlistRepository");
const { positiveId } = require("../utils/validate");
const { httpError } = require("../errors");

async function bookAppointment({ slotId, patientId, type }) {
  const id = positiveId(slotId, true);
  if (!id) throw httpError(400, "slotId không hợp lệ");
  if (!patientId) throw httpError(403, "Không đủ quyền");

  return withTransaction(async (client) => {
    const slot = await slotRepository.findForUpdate(client, id);
    if (!slot) throw httpError(404, "Không tìm thấy khung giờ");
    if (slot.status !== "available"
        || await waitlistRepository.findActiveHold(client, id)
        || await waitlistRepository.findPendingBySlot(client, id)) {
      throw httpError(409, "Khung giờ đã được đặt");
    }

    await waitlistRepository.lockPatient(client, patientId);
    if (await appointmentRepository.hasScheduleConflict(client, patientId, slot, { legacy: true })) {
      throw httpError(409, "Bệnh nhân có lịch khám trùng giờ");
    }

    const appointment = await appointmentRepository.create(client, {
      patientId,
      slotId: id,
      type: type === "online" ? "online" : "in_person",
    });
    if (!appointment) throw httpError(409, "Khung giờ đã được đặt");
    await slotRepository.updateStatus(client, id, "booked");
    await waitlistRepository.closeOpenEvents(client, id);
    return appointmentRepository.findDetailedById(appointment.id, client);
  });
}

async function listMyAppointments(patientId) {
  return appointmentRepository.listByPatient(patientId);
}

async function listAppointmentsForStaff({ date }) {
  return appointmentRepository.listForStaff({ date });
}

async function lockAppointment(client, id) {
  const reference = await appointmentRepository.findById(client, id);
  if (!reference) return null;
  await slotRepository.findForUpdate(client, reference.slot_id);
  await waitlistRepository.lockPatient(client, reference.patient_id);
  return appointmentRepository.findById(client, id, true);
}

async function confirmAppointment(id) {
  const appointmentId = positiveId(id, true);
  return withTransaction(async (client) => {
    const appointment = appointmentId && await lockAppointment(client, appointmentId);
    if (appointment?.status !== "booked") {
      throw httpError(409, "Chỉ xác nhận được lịch đang chờ xác nhận");
    }
    await appointmentRepository.updateStatus(client, appointmentId, "confirmed");
    return appointmentRepository.findDetailedById(appointmentId, client);
  });
}

async function cancelAppointment({ appointmentId, user }) {
  const id = positiveId(appointmentId, true);
  if (!id) throw httpError(400, "ID lịch hẹn không hợp lệ");

  return withTransaction(async (client) => {
    const appointment = await lockAppointment(client, id);
    if (!appointment) throw httpError(404, "Không tìm thấy lịch hẹn");
    if (user.role === "patient" && appointment.patient_id !== user.patientId) {
      throw httpError(403, "Không đủ quyền");
    }
    if (appointment.status === "cancelled") throw httpError(409, "Lịch hẹn đã bị hủy");

    await appointmentRepository.updateStatus(client, id, "cancelled");
    await slotRepository.updateStatus(client, appointment.slot_id, "available");
    await waitlistRepository.recordAvailability(client, appointment.slot_id, "appointment_cancelled", id);
    return appointmentRepository.findDetailedById(id, client);
  });
}

module.exports = {
  bookAppointment,
  listMyAppointments,
  listAppointmentsForStaff,
  confirmAppointment,
  cancelAppointment,
};
