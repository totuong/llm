const express = require("express");
const doctorRepository = require("../repositories/doctorRepository");
const slotRepository = require("../repositories/slotRepository");
const slotService = require("../services/slotService");
const offerService = require("../services/offerService");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");
const { toInt } = require("../utils/validate");

const router = express.Router();

router.get("/specializations", demoAuth, async (req, res, next) => {
  try {
    res.json({ data: await doctorRepository.listSpecializations() });
  } catch (error) {
    next(error);
  }
});

router.get("/doctors", demoAuth, async (req, res, next) => {
  try {
    res.json({
      data: await doctorRepository.searchDoctors({
        specializationId: toInt(req.query.specializationId),
        q: String(req.query.q || "").trim(),
      }),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/doctors/:id/slots", demoAuth, async (req, res, next) => {
  try {
    res.json({
      data: await slotRepository.listAvailableByDoctor(toInt(req.params.id), req.query.date),
    });
  } catch (error) {
    next(error);
  }
});

router.get("/slots/available", demoAuth, async (req, res, next) => {
  try {
    res.json({ data: await slotRepository.listAvailable() });
  } catch (error) {
    next(error);
  }
});

router.get("/slots", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    res.json({ data: await slotService.listManageableSlots({ date: req.query.date }) });
  } catch (error) {
    next(error);
  }
});

router.post("/slots", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    res.status(201).json({ data: await slotService.createSlot(req.body) });
  } catch (error) {
    next(error);
  }
});

router.put("/slots/:id", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    const { previousStatus, ...slot } = await slotService.updateSlot({ id: req.params.id, ...req.body });
    // Post-commit hooks: only a real booked -> available transition frees the slot (FR-003);
    // locking or retiming it invalidates any pending offer.
    try {
      if (previousStatus === "booked" && slot.status === "available") {
        await offerService.processSlotAvailable(slot.id);
      } else if (slot.status === "booked" || req.body.startTime || req.body.endTime) {
        await offerService.revokePendingOffersForSlot(slot.id);
      }
    } catch (error) {
      console.warn("Offer Engine lỗi sau khi cập nhật khung giờ:", error.message);
    }
    res.json({ data: slot });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
