const { withTransaction } = require("../db/pool");
const { httpError } = require("../errors");
const appointmentRepository = require("../repositories/appointmentRepository");
const slotRepository = require("../repositories/slotRepository");
const waitlistRepository = require("../repositories/waitlistRepository");

const expiredError = () => httpError(409, "Đề xuất đã hết hạn", "OFFER_EXPIRED");
const unavailableError = () => httpError(409, "Khung giờ không khả dụng", "SLOT_UNAVAILABLE");
const conflictError = () => httpError(409, "Bệnh nhân có lịch khám trùng giờ", "SCHEDULE_CONFLICT");

function requirePending(offer) {
  if (offer.status === "Expired") throw expiredError();
  if (offer.status !== "pending") {
    throw httpError(409, "Đề xuất đã kết thúc", "OFFER_NOT_PENDING");
  }
  if (offer.expired) throw expiredError();
}

async function resolvePending(client, id, status, appointmentId) {
  const offer = await waitlistRepository.resolveOffer(client, id, status, appointmentId);
  if (!offer) throw expiredError();
  return offer;
}

async function lockOffer(client, id, ownerId) {
  const reference = await waitlistRepository.findOffer(client, id);
  if (!reference) throw httpError(404, "Không tìm thấy đề xuất", "OFFER_NOT_FOUND");
  if (ownerId !== undefined && reference.patient_id !== ownerId) {
    throw httpError(403, "Bạn không sở hữu đề xuất này", "OFFER_NOT_OWNED");
  }
  const slot = await slotRepository.findForUpdate(client, reference.slot_id);
  await waitlistRepository.lockPatient(client, reference.patient_id);
  const hold = await waitlistRepository.findActiveHold(client, slot.id, true);
  const offer = await waitlistRepository.findOffer(client, id, true);
  requirePending(offer);
  return { offer, slot, hold: hold?.id === offer.hold_id ? hold : null };
}

async function isHeldSlotAvailable(client, slot, hold) {
  return hold && slot.status === "booked" && slot.start_time < slot.end_time
    && !(await appointmentRepository.findActiveBySlot(client, slot.id));
}

async function respond(id, patientId, decision) {
  const result = await withTransaction(async (client) => {
    const { offer, slot, hold } = await lockOffer(client, id, patientId);
    if (decision === "Declined") {
      return { offer: await resolvePending(client, id, "Declined"), appointment: null };
    }
    if (!(await isHeldSlotAvailable(client, slot, hold))) {
      await resolvePending(client, id, "Conflicted");
      if (hold) await waitlistRepository.endHold(client, hold.id);
      return { error: unavailableError() };
    }
    if (await appointmentRepository.hasScheduleConflict(client, patientId, slot)) {
      await resolvePending(client, id, "Conflicted");
      return { error: conflictError() };
    }
    const appointment = await appointmentRepository.create(client, {
      patientId, slotId: slot.id, type: "in_person",
    });
    if (!appointment) {
      await resolvePending(client, id, "Conflicted");
      await waitlistRepository.endHold(client, hold.id);
      return { error: unavailableError() };
    }
    const accepted = await resolvePending(client, id, "Accepted", appointment.id);
    const entry = await waitlistRepository.updateEntryStatus(client, offer.waiting_list_entry_id, "fulfilled");
    if (!entry) throw new Error("Mục chờ của đề xuất không còn hiệu lực");
    await waitlistRepository.endHold(client, hold.id);
    return { offer: accepted, appointment };
  });
  if (result.error) throw result.error;
  return result;
}

async function getStaffOffer(slotId) {
  const offer = await waitlistRepository.readStaffOffer(slotId);
  if (!offer) throw httpError(404, "Không tìm thấy khung giờ", "SLOT_NOT_FOUND");
  return offer.id === null ? null : offer;
}

function revoke(id, staffId, reason) {
  return withTransaction(async (client) => {
    const { offer, slot, hold } = await lockOffer(client, id);
    if (!(await isHeldSlotAvailable(client, slot, hold))) throw unavailableError();
    const revoked = await resolvePending(client, id, "Revoked");
    await waitlistRepository.endHold(client, hold.id);
    await slotRepository.updateStatus(client, slot.id, "available");
    const audit = await waitlistRepository.addIntervention(client, {
      staffId, slotId: slot.id, offerId: id, patientId: offer.patient_id,
      appointmentId: null, action: "revoke", reason,
    });
    return { offer: revoked, intervention_id: audit.id };
  });
}

function assign(slotId, staffId, { patientId, offerId, reason }) {
  return withTransaction(async (client) => {
    const slot = await slotRepository.findForUpdate(client, slotId);
    if (!slot) throw httpError(404, "Không tìm thấy khung giờ", "SLOT_NOT_FOUND");
    const pending = await waitlistRepository.findPendingBySlot(client, slotId);
    const patientIds = [...new Set([patientId, ...(pending ? [pending.patient_id] : [])])];
    for (const id of patientIds.sort((a, b) => a - b)) {
      if (!(await waitlistRepository.lockPatient(client, id))) {
        throw httpError(404, "Không tìm thấy bệnh nhân", "PATIENT_NOT_FOUND");
      }
    }
    const hold = await waitlistRepository.findActiveHold(client, slotId, true);
    if (offerId !== undefined && pending?.id !== offerId) {
      throw httpError(409, "Đề xuất của khung giờ đã thay đổi", "STALE_OFFER");
    }
    if (offerId === undefined ? hold || pending || slot.status !== "available"
      : !hold || hold.id !== pending.hold_id || slot.status !== "booked") {
      throw unavailableError();
    }
    if (pending) requirePending(await waitlistRepository.findOffer(client, pending.id, true));
    if (await appointmentRepository.findActiveBySlot(client, slotId)) throw unavailableError();
    if (await appointmentRepository.hasScheduleConflict(client, patientId, slot)) throw conflictError();
    if (!(await slotRepository.canAssign(client, slotId))) throw unavailableError();

    const appointment = await appointmentRepository.create(client, { patientId, slotId, type: "in_person" });
    if (!appointment) throw unavailableError();
    if (pending) {
      await resolvePending(client, pending.id, "Revoked");
      await waitlistRepository.endHold(client, hold.id);
    }
    await slotRepository.updateStatus(client, slotId, "booked");
    const audit = await waitlistRepository.addIntervention(client, {
      staffId, slotId, offerId: pending?.id ?? null, patientId,
      appointmentId: appointment.id, action: "assign", reason,
    });
    await waitlistRepository.closeOpenEvents(client, slotId);
    return { appointment, intervention_id: audit.id, revoked_offer_id: pending?.id ?? null };
  });
}

module.exports = { respond, getStaffOffer, revoke, assign };
