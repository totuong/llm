const waitlistRepository = require("../repositories/waitlistRepository");

// The committed offer is the notification. Both initial delivery and follow-up
// delivery use the dispatch transaction and the database's clock.
function publishOffer(client, work, candidate) {
  if (work.kind === "event") return waitlistRepository.createInitialOffer(client, work, candidate);
  return waitlistRepository.createNextOffer(client, work.id, candidate);
}

function getPendingOffer(patientId) {
  return waitlistRepository.readPatientOffer(patientId);
}

module.exports = { publishOffer, getPendingOffer };
