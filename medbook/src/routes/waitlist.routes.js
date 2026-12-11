const express = require("express");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");
const { httpError } = require("../errors");
const { positiveId } = require("../utils/validate");
const waitlistRepository = require("../repositories/waitlistRepository");
const waitlistService = require("../services/waitlistService");
const offerService = require("../services/offerService");
const notificationService = require("../services/notificationService");

const router = express.Router();

function waitlistApi(req, res, next) {
  res.locals.waitlistApi = true;
  next();
}

function requirePatientProfile(req, res, next) {
  if (!req.user.patientId) return next(httpError(403, "Không đủ quyền", "FORBIDDEN"));
  next();
}

const patient = [waitlistApi, demoAuth, requireRole("patient"), requirePatientProfile];
const staff = [waitlistApi, demoAuth, requireRole("staff")];
const json = express.json();

function invalid(message) {
  return httpError(400, message, "INVALID_INPUT");
}

function bodyWithFields(req, ...allowed) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)
      || Object.keys(body).some((key) => !allowed.includes(key))) {
    throw invalid("Dữ liệu gửi lên không hợp lệ");
  }
  return body;
}

function readId(value, field, allowString = false) {
  const id = positiveId(value, allowString);
  if (!id) throw invalid(`${field} không hợp lệ`);
  return id;
}

function readReason(value) {
  const reason = typeof value === "string" ? value.trim() : "";
  if (!reason || [...reason].length > 500 || reason.includes("\0")) {
    throw invalid("Nhập lý do từ 1 đến 500 ký tự");
  }
  return reason;
}

function respond(run, status = 200) {
  return async (req, res, next) => {
    try {
      res.status(status).json({ data: await run(req) });
    } catch (error) {
      next(error);
    }
  };
}

router.post("/waiting-list", patient, json, respond((req) => {
  const body = bodyWithFields(req, "specialization_id", "doctor_id");
  return waitlistService.enroll(
    req.user.patientId,
    readId(body.specialization_id, "specialization_id"),
    body.doctor_id == null ? null : readId(body.doctor_id, "doctor_id"),
  );
}, 201));

router.get("/waiting-list", patient, respond((req) => waitlistRepository.listEntries(req.user.patientId)));
router.delete("/waiting-list/:id", patient, json, respond((req) => {
  bodyWithFields(req);
  return waitlistService.withdraw(req.user.patientId, readId(req.params.id, "ID mục chờ", true));
}));
router.get("/offers/pending", patient, respond((req) => notificationService.getPendingOffer(req.user.patientId)));

router.post("/offers/:id/respond", patient, json, respond((req) => {
  const id = readId(req.params.id, "ID đề xuất", true);
  const { decision } = bodyWithFields(req, "decision");
  if (!["Accepted", "Declined"].includes(decision)) throw invalid("Phản hồi không hợp lệ");
  return offerService.respond(id, req.user.patientId, decision);
}));

router.get("/staff/waiting-list", staff, respond(() => waitlistRepository.listEntries()));
router.get("/staff/patients/priorities", staff, respond(() => waitlistRepository.listPatientPriorities()));

router.patch("/staff/patients/:id/priority", staff, json, respond((req) => {
  const id = readId(req.params.id, "ID bệnh nhân", true);
  const { waitlist_priority } = bodyWithFields(req, "waitlist_priority");
  return waitlistService.setPatientPriority(id, waitlist_priority);
}));

router.get("/staff/slots/:id/offer", staff, respond((req) =>
  offerService.getStaffOffer(readId(req.params.id, "ID khung giờ", true)),
));

router.post("/staff/offers/:id/revoke", staff, json, respond((req) => {
  const id = readId(req.params.id, "ID đề xuất", true);
  return offerService.revoke(id, req.user.id, readReason(bodyWithFields(req, "reason").reason));
}));

router.post("/staff/slots/:id/assign", staff, json, respond((req) => {
  const id = readId(req.params.id, "ID khung giờ", true);
  const body = bodyWithFields(req, "patient_id", "offer_id", "reason");
  return offerService.assign(id, req.user.id, {
    patientId: readId(body.patient_id, "patient_id"),
    offerId: body.offer_id === undefined ? undefined : readId(body.offer_id, "offer_id"),
    reason: readReason(body.reason),
  });
}, 201));

module.exports = router;
