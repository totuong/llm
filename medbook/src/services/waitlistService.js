const { getClient } = require("../db/pool");
const slotRepository = require("../repositories/slotRepository");
const waitlistRepository = require("../repositories/waitlistRepository");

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

async function dispatchInitialOffer(client) {
  const { rows } = await client.query("select pg_try_advisory_xact_lock(43701, 1) as acquired");
  if (!rows[0].acquired) return { status: "busy" };

  const event = await waitlistRepository.findNextSlotAvailable(client);
  if (!event) return { status: "idle" };

  const slot = await slotRepository.findForUpdate(client, event.slot_id);
  if (!slot || slot.date !== event.date || slot.start_time !== event.start_time) {
    throw new DispatchStateChanged();
  }

  const state = await waitlistRepository.getInitialDispatchState(client, event);
  if (!state.eventOpen) throw new DispatchStateChanged();
  if (slot.status !== "available" || state.hasHold || state.hasPendingOffer || state.hasAppointment) {
    return finishEvent(client, event);
  }

  const candidate = await waitlistRepository.findEligibleCandidate(client, slot.id);
  if (!candidate) return finishEvent(client, event);

  if (!(await waitlistRepository.lockPatient(client, candidate.patient_id))) {
    throw new DispatchStateChanged();
  }
  // Recheck across all candidates so a changed winner releases this Patient lock before retry.
  const eligible = await waitlistRepository.findEligibleCandidate(client, slot.id);
  if (eligible?.id !== candidate.id) throw new DispatchStateChanged();

  const offer = await waitlistRepository.createInitialOffer(client, event, candidate);
  if (offer && !(await slotRepository.updateStatus(client, slot.id, "booked"))) {
    throw new DispatchStateChanged();
  }
  return finishEvent(client, event, offer);
}

async function dispatchInTransaction() {
  const client = await getClient();
  let rollbackError;
  try {
    await client.query("begin isolation level read committed");
    await client.query("set local lock_timeout = '1s'");
    const result = await dispatchInitialOffer(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch (failure) {
      rollbackError = failure;
      throw new Error("Không thể rollback giao dịch điều phối", { cause: error });
    }
    throw error;
  } finally {
    client.release(rollbackError);
  }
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

module.exports = { dispatchNextAvailableSlot };
