const express = require("express");
const offerService = require("../services/offerService");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

router.get("/my-offers", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    res.json({ data: await offerService.listMyOffers(req.user.patientId, req.query.status) });
  } catch (error) {
    next(error);
  }
});

router.post("/my-offers/:id/accept", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    res.json({
      data: await offerService.acceptOffer({
        offerId: req.params.id,
        patientId: req.user.patientId,
        type: req.body.type,
      }),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/my-offers/:id/decline", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    res.json({
      data: await offerService.declineOffer({ offerId: req.params.id, patientId: req.user.patientId }),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/internal/offers/sweep", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    res.json({ data: await offerService.runSweeperOnce() });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
