const { withTransaction } = require("../db/pool");
const { httpError } = require("../errors");
const appointmentRepository = require("../repositories/appointmentRepository");
const slotRepository = require("../repositories/slotRepository");
const waitlistRepository = require("../repositories/waitlistRepository");
const notificationService = require("./notificationService");

const MAX_ATTEMPTS = 3;
const DISPATCH_UNIQUE_CONSTRAINTS = new Set([
  "slot_dispatch_active_hold_uidx",
  "slot_dispatch_holds_availability_event_id_key",
  "slot_offers_pending_patient_uidx",
  "slot_offers_pending_slot_uidx",
]);

class DispatchStateChanged extends Error {}

async function finishEvent(client, event, offer = null) {
  if (!(await waitlistRepository.markAvailabilityEventProcessed(client, event))) {
    throw new DispatchStateChanged();
  }
  return offer
    ? { status: "issued", eventId: event.id, offer }
    : { status: "skipped", eventId: event.id };
}

async function lockCandidate(client, slotId, holdId) {
  const candidate = await waitlistRepository.findEligibleCandidate(client, slotId, holdId);
  if (!candidate) return null;
  if (!(await waitlistRepository.lockPatient(client, candidate.patient_id))) {
    throw new DispatchStateChanged();
  }
  // A changed winner releases the Patient lock before this step retries.
  const eligible = await waitlistRepository.findEligibleCandidate(client, slotId, holdId);
  if (eligible?.id !== candidate.id) throw new DispatchStateChanged();
  return candidate;
}

async function dispatchHeldSlot(client, work, slot) {
  const hold = await waitlistRepository.findActiveHold(client, slot.id);
  const pending = await waitlistRepository.findPendingBySlot(client, slot.id);
  if (hold?.id !== work.id || (pending?.id ?? null) !== work.offer_id) {
    throw new DispatchStateChanged();
  }
  const valid = slot.status === "booked" && slot.start_time < slot.end_time
    && !(await appointmentRepository.findActiveBySlot(client, slot.id));

  if (pending) {
    await waitlistRepository.lockPatient(client, pending.patient_id);
    await waitlistRepository.findActiveHold(client, slot.id, true);
    await waitlistRepository.findOffer(client, pending.id, true);
    const offer = await waitlistRepository.resolveOffer(client, pending.id, "Expired");
    if (!offer) throw new DispatchStateChanged();
    if (!valid) await waitlistRepository.endHold(client, hold.id);
    return { status: "expired", offer };
  }

  const candidate = valid ? await lockCandidate(client, slot.id, hold.id) : null;
  await waitlistRepository.findActiveHold(client, slot.id, true);
  const offer = candidate && await notificationService.publishOffer(client, work, candidate);
  if (offer) return { status: "issued", offer };

  await waitlistRepository.endHold(client, hold.id);
  if (valid) await slotRepository.updateStatus(client, slot.id, "available");
  return { status: "released", holdId: hold.id };
}

async function dispatchWork(client) {
  const { rows } = await client.query("select pg_try_advisory_xact_lock(43701, 1) as acquired");
  if (!rows[0].acquired) return { status: "busy" };

  const work = await waitlistRepository.findNextDispatchWork(client);
  if (!work) return { status: "idle" };

  const slot = await slotRepository.findForUpdate(client, work.slot_id);
  if (!slot || slot.date !== work.date || slot.start_time !== work.start_time) {
    throw new DispatchStateChanged();
  }
  if (work.kind !== "event") return dispatchHeldSlot(client, work, slot);

  const state = await waitlistRepository.getInitialDispatchState(client, work);
  if (!state.eventOpen) throw new DispatchStateChanged();
  if (slot.status !== "available" || state.hasHold || state.hasPendingOffer || state.hasAppointment) {
    return finishEvent(client, work);
  }

  const candidate = await lockCandidate(client, slot.id);
  if (!candidate) return finishEvent(client, work);

  const offer = await notificationService.publishOffer(client, work, candidate);
  if (offer && !(await slotRepository.updateStatus(client, slot.id, "booked"))) {
    throw new DispatchStateChanged();
  }
  return finishEvent(client, work, offer);
}

async function dispatchInTransaction() {
  return withTransaction(async (client) => {
    await client.query("set local lock_timeout = '1s'");
    return dispatchWork(client);
  }, { retries: 0 });
}

async function dispatchNextAvailableSlot() {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      return await dispatchInTransaction();
    } catch (error) {
      // Let the next sweep retry the queue head after releasing the advisory lock.
      if (error.code === "55P03") return { status: "retry" };
      if (error instanceof DispatchStateChanged) {
        if (attempt === MAX_ATTEMPTS) return { status: "retry" };
        continue;
      }
      const retryable = error.code === "40P01" || error.code === "40001"
        || (error.code === "23505" && DISPATCH_UNIQUE_CONSTRAINTS.has(error.constraint));
      if (!retryable || attempt === MAX_ATTEMPTS) throw error;
    }
  }
}

function enroll(patientId, specializationId, doctorId) {
  return withTransaction(async (client) => {
    if (!(await waitlistRepository.lockPatient(client, patientId))) {
      throw httpError(403, "Không đủ quyền", "FORBIDDEN");
    }
    const criteria = await waitlistRepository.getEnrollmentCriteria(client, patientId, specializationId, doctorId);
    if (!criteria.specialization_exists) {
      throw httpError(404, "Không tìm thấy chuyên khoa", "SPECIALIZATION_NOT_FOUND");
    }
    if (doctorId !== null && criteria.doctor_specialization_id === null) {
      throw httpError(404, "Không tìm thấy bác sĩ", "DOCTOR_NOT_FOUND");
    }
    if (doctorId !== null && criteria.doctor_specialization_id !== specializationId) {
      throw httpError(400, "Bác sĩ không thuộc chuyên khoa đã chọn", "DOCTOR_SPECIALIZATION_MISMATCH");
    }
    if (criteria.waitlist_priority === null) {
      throw httpError(409, "Hồ sơ chưa được cấp mức ưu tiên", "PRIORITY_UNSET");
    }
    const entry = await waitlistRepository.addEntry(client, patientId, specializationId, doctorId);
    if (!entry) throw httpError(409, "Bạn đã đăng ký tiêu chí này", "ENTRY_EXISTS");
    return entry;
  });
}

async function setPatientPriority(patientId, priority) {
  if (![1, 2, 3].includes(priority)) {
    throw httpError(400, "Mức ưu tiên phải là số nguyên 1, 2 hoặc 3", "INVALID_INPUT");
  }
  const patient = await waitlistRepository.updatePatientPriority(patientId, priority);
  if (!patient) throw httpError(404, "Không tìm thấy bệnh nhân", "PATIENT_NOT_FOUND");
  return patient;
}

async function withdraw(patientId, entryId) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await withTransaction(async (client) => {
        const entry = await waitlistRepository.findEntry(client, entryId);
        if (!entry) throw httpError(404, "Không tìm thấy mục chờ", "ENTRY_NOT_FOUND");
        if (entry.patient_id !== patientId) {
          throw httpError(403, "Bạn không sở hữu mục chờ này", "ENTRY_NOT_OWNED");
        }

        const reference = await waitlistRepository.findEntryOffer(client, entryId, patientId);
        if (reference) await slotRepository.findForUpdate(client, reference.slot_id);
        await waitlistRepository.lockPatient(client, patientId);
        const pending = await waitlistRepository.findEntryOffer(client, entryId, patientId);
        if (pending && pending.slot_id !== reference?.slot_id) throw new DispatchStateChanged();

        if (pending) {
          await waitlistRepository.findActiveHold(client, pending.slot_id, true);
          await waitlistRepository.findOffer(client, pending.id, true);
          const declined = await waitlistRepository.resolveOffer(client, pending.id, "Declined");
          if (!declined) await waitlistRepository.resolveOffer(client, pending.id, "Expired");
        }
        const cancelled = await waitlistRepository.updateEntryStatus(client, entryId, "cancelled");
        if (!cancelled) throw httpError(409, "Mục chờ đã kết thúc", "ENTRY_NOT_ACTIVE");
        return cancelled;
      });
    } catch (error) {
      if (!(error instanceof DispatchStateChanged)) throw error;
    }
  }
  throw httpError(409, "Mục chờ vừa thay đổi, vui lòng thử lại", "ENTRY_CHANGED");
}

module.exports = { dispatchNextAvailableSlot, enroll, setPatientPriority, withdraw };
