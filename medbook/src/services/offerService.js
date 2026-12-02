const { getClient } = require("../db/pool");
const offerRepository = require("../repositories/offerRepository");
const waitingListRepository = require("../repositories/waitingListRepository");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const { toInt, required } = require("../utils/validate");
const { httpError } = require("../errors");

const OFFER_TTL_MINUTES = Number(process.env.OFFER_TTL_MINUTES) || 15;
const APPOINTMENT_TYPES = ["in_person", "online"];
const PRIORITIES = ["urgent", "high", "normal"];

// Lock order everywhere is slot row first, then offer rows, so concurrent flows cannot deadlock.

async function processSlotAvailable(slotId) {
  const client = await getClient();
  try {
    await client.query("begin");
    let offer = null;
    const slot = await slotRepository.findForOfferEngine(client, slotId);
    const eligible =
      slot &&
      slot.status === "available" &&
      slot.leadTimeOk &&
      !(await offerRepository.findActivePendingBySlotForUpdate(client, slotId));

    if (eligible) {
      const candidates = await waitingListRepository.findMatchingCandidatesForSlot(client, slot);
      for (const candidate of candidates) {
        await client.query("savepoint offer_candidate");
        try {
          offer = await offerRepository.createOffer(client, {
            waitingListEntryId: candidate.id,
            slotId,
            patientId: candidate.patient_id,
            ttlMinutes: OFFER_TTL_MINUTES,
          });
          break;
        } catch (error) {
          // 23505: a concurrent engine run just gave this patient a pending offer (FR-013); try the next one.
          if (error.code !== "23505") throw error;
          await client.query("rollback to savepoint offer_candidate");
        }
      }
    }
    await client.query("commit");
    return offer;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function revokePendingOffersForSlot(slotId) {
  const client = await getClient();
  try {
    await client.query("begin");
    await slotRepository.findForUpdate(client, slotId);
    const revoked = await offerRepository.revokePendingBySlot(client, slotId);
    await client.query("commit");
    return revoked;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function listMyOffers(patientId, status) {
  return offerRepository.listByPatient(patientId, status || "pending");
}

async function findOwnedOffer(offerId, patientId) {
  const offer = await offerRepository.findById(toInt(offerId));
  if (!offer) throw httpError(404, "Không tìm thấy đề xuất");
  if (offer.patient_id !== patientId) throw httpError(403, "Không đủ quyền");
  return offer;
}

async function acceptOffer({ offerId, patientId, type }) {
  const appointmentType = type === undefined || type === null || type === "" ? "in_person" : type;
  if (!APPOINTMENT_TYPES.includes(appointmentType)) {
    throw httpError(400, "Hình thức khám không hợp lệ");
  }
  const owned = await findOwnedOffer(offerId, patientId);

  const client = await getClient();
  let appointmentId;
  try {
    await client.query("begin");
    const slot = await slotRepository.findForUpdate(client, owned.slot_id);
    const offer = await offerRepository.findByIdForUpdate(client, owned.id);
    if (offer.status === "expired" || (offer.status === "pending" && !offer.isLive)) {
      throw httpError(409, "Đề xuất đã hết hạn phản hồi");
    }
    if (offer.status !== "pending") throw httpError(409, "Đề xuất đã được xử lý hoặc bị từ chối");
    if (slot.status !== "available") throw httpError(409, "Khung giờ đã được đặt bởi người khác");
    if (await appointmentRepository.hasOverlappingActiveForPatient(client, patientId, slot.id)) {
      throw httpError(409, "Bạn đã có lịch hẹn khác trùng khung giờ này");
    }

    await offerRepository.updateStatus(client, offer.id, "accepted");
    await slotRepository.updateStatus(client, slot.id, "booked");
    await waitingListRepository.updateStatus(client, offer.waiting_list_entry_id, "booked");
    const appointment = await appointmentRepository.create(client, {
      patientId,
      slotId: slot.id,
      type: appointmentType,
    });
    await client.query("commit");
    appointmentId = appointment.id;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  return {
    offerId: owned.id,
    status: "accepted",
    appointment: await appointmentRepository.findDetailedById(appointmentId),
  };
}

async function declineOffer({ offerId, patientId }) {
  const owned = await findOwnedOffer(offerId, patientId);

  const client = await getClient();
  try {
    await client.query("begin");
    const offer = await offerRepository.findByIdForUpdate(client, owned.id);
    if (offer.status !== "pending") {
      throw httpError(409, "Chỉ có thể từ chối đề xuất đang chờ phản hồi");
    }
    await offerRepository.updateStatus(client, offer.id, "rejected");
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  // After commit: hand the slot to the next candidate; a failure here must not undo the decline.
  try {
    await processSlotAvailable(owned.slot_id);
  } catch (error) {
    console.warn("Offer Engine lỗi sau khi từ chối đề xuất:", error.message);
  }

  return { offerId: owned.id, status: "rejected", message: "Đã từ chối đề xuất khám thành công" };
}

async function runSweeperOnce() {
  const client = await getClient();
  let expired;
  try {
    await client.query("begin");
    expired = await offerRepository.findExpiredPendingForUpdate(client);
    for (const offer of expired) {
      await offerRepository.updateStatus(client, offer.id, "expired");
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  // After commit: each freed slot goes to the next candidate, or stays public (FR-011).
  let reassignedCount = 0;
  let releasedSlotCount = 0;
  for (const slotId of new Set(expired.map((offer) => offer.slot_id))) {
    if (await processSlotAvailable(slotId)) reassignedCount += 1;
    else releasedSlotCount += 1;
  }
  return { sweptCount: expired.length, reassignedCount, releasedSlotCount };
}

let sweeperTimer = null;
let sweeperRun = null;

// Each tick reads due offers from the database; nothing is kept in memory between ticks.
function startSweeper(intervalMs) {
  stopSweeper();
  sweeperTimer = setInterval(() => {
    if (sweeperRun) return;
    sweeperRun = runSweeperOnce()
      .catch((error) => console.warn("Sweeper lỗi:", error.message))
      .finally(() => {
        sweeperRun = null;
      });
  }, intervalMs);
}

// Resolves once an in-flight sweep has finished, so callers can safely close the pool afterwards.
async function stopSweeper() {
  clearInterval(sweeperTimer);
  sweeperTimer = null;
  await sweeperRun;
}

async function addToWaitingList({ patientId, specializationId, doctorId, priority }) {
  const entry = {
    patientId: toInt(required(patientId, "patientId")),
    specializationId: toInt(required(specializationId, "specializationId")),
    doctorId: toInt(doctorId),
    priority: priority || "normal",
  };
  if (!PRIORITIES.includes(entry.priority)) throw httpError(400, "Mức ưu tiên không hợp lệ");

  const found = await waitingListRepository.findReferences(entry);
  if (!found.patient) throw httpError(404, "Không tìm thấy bệnh nhân");
  if (!found.specialization) throw httpError(404, "Không tìm thấy chuyên khoa");
  if (!found.doctor) throw httpError(404, "Không tìm thấy bác sĩ");

  try {
    return await waitingListRepository.createEntry(entry);
  } catch (error) {
    if (error.code === "23505") {
      throw httpError(409, "Bệnh nhân đã có yêu cầu chờ đang hoạt động cho chuyên khoa này");
    }
    throw error;
  }
}

async function listWaitingListForStaff({ specializationId, status }) {
  return waitingListRepository.listForStaff({
    specializationId: toInt(specializationId),
    status: status || "waiting",
  });
}

module.exports = {
  processSlotAvailable,
  revokePendingOffersForSlot,
  listMyOffers,
  acceptOffer,
  declineOffer,
  runSweeperOnce,
  startSweeper,
  stopSweeper,
  addToWaitingList,
  listWaitingListForStaff,
};
