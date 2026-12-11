const { dispatchNextAvailableSlot } = require("./waitlistService");

async function sweepOffers() {
  for (let step = 0; step < 50; step += 1) {
    const { status } = await dispatchNextAvailableSlot();
    if (["idle", "busy", "retry"].includes(status)) break;
  }
}

function startOfferScheduler() {
  let stopped = false;
  let timer;
  let running;
  function tick() {
    running = sweepOffers()
      .catch((error) => {
        console.error("Lỗi điều phối danh sách chờ", { name: error.name, code: error.code });
      })
      .finally(() => {
        if (!stopped) timer = setTimeout(tick, 1000);
      });
  }
  tick();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await running;
  };
}

module.exports = { sweepOffers, startOfferScheduler };
