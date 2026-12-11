const express = require("express");
const path = require("path");
const { pool, waitForDatabase, withBootstrapLock } = require("./src/db/pool");
const { migrate } = require("./src/db/migrate");
const { seed } = require("./src/db/seed");
const authRoutes = require("./src/routes/auth.routes");
const doctorRoutes = require("./src/routes/doctors.routes");
const appointmentRoutes = require("./src/routes/appointments.routes");
const waitlistRoutes = require("./src/routes/waitlist.routes");
const { startOfferScheduler } = require("./src/services/offerScheduler");

const PORT = Number(process.env.PORT || 4300);

const app = express();

app.use(express.static(path.join(__dirname, "public")));
app.use("/api", waitlistRoutes);
app.use(express.json());

app.get("/health", async (req, res, next) => {
  try {
    await pool.query("select 1");
    res.json({ ok: true, service: "medbook" });
  } catch (error) {
    next(error);
  }
});

app.use("/api", authRoutes);
app.use("/api", doctorRoutes);
app.use("/api", appointmentRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Không tìm thấy API" });
});

app.get("/patients", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "patients.html"));
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((error, req, res, _next) => {
  const status = error.statusCode || error.status || 500;
  if (status >= 500) console.error("Lỗi API", { name: error.name, code: error.code });
  const body = { error: status >= 500 ? "Lỗi máy chủ" : error.message };
  if (res.locals.waitlistApi) {
    if (status === 401) body.code = "UNAUTHENTICATED";
    else if (status === 403) body.code = error.code || "FORBIDDEN";
    else if (status >= 500) body.code = "INTERNAL_ERROR";
    else body.code = error.code || "INVALID_INPUT";
    if (error.type === "entity.parse.failed") body.error = "JSON không hợp lệ";
  }
  res.status(status).json(body);
});

async function migrateAndSeed(options = {}) {
  await withBootstrapLock(async (client) => {
    await migrate(client);
    await seed(options, client);
  });
}

async function start() {
  await waitForDatabase();
  await migrateAndSeed();
  const server = app.listen(PORT, () => {
    console.log(`MedBook đang chạy tại http://localhost:${PORT}`);
  });
  const stopScheduler = startOfferScheduler();
  let stopping = false;
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    await Promise.all([new Promise((resolve) => server.close(resolve)), stopScheduler()]);
    await pool.end();
  }
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

if (require.main === module) {
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { app, pool, migrateAndSeed, waitForDatabase };
