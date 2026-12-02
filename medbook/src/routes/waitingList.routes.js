const express = require("express");
const offerService = require("../services/offerService");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

router.post("/waiting-list", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    res.status(201).json({ data: await offerService.addToWaitingList(req.body) });
  } catch (error) {
    next(error);
  }
});

router.get("/waiting-list", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    res.json({
      data: await offerService.listWaitingListForStaff({
        specializationId: req.query.specializationId,
        status: req.query.status,
      }),
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
