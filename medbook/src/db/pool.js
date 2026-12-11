const { Pool } = require("pg");

const DATABASE_URL =
  process.env.DATABASE_URL || "postgres://medbook:medbook@localhost:55432/medbook";

const pool = new Pool({ connectionString: DATABASE_URL });

async function query(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows;
}

async function waitForDatabase() {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      await pool.query("select 1");
      return;
    } catch (error) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error("Không kết nối được PostgreSQL");
}

function getClient() {
  return pool.connect();
}

async function withTransaction(run, { retries = 2 } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const client = await getClient();
    let releaseError;
    try {
      await client.query("begin isolation level read committed");
      const result = await run(client);
      await client.query("commit");
      return result;
    } catch (error) {
      try {
        await client.query("rollback");
      } catch (failure) {
        releaseError = failure;
        throw error;
      }
      if (attempt >= retries || !["40P01", "40001"].includes(error.code)) throw error;
    } finally {
      client.release(releaseError);
    }
  }
}

async function withBootstrapLock(run) {
  const client = await getClient();
  let releaseError;
  try {
    await client.query("select pg_advisory_lock(43701, 2)");
    try {
      return await run(client);
    } finally {
      try {
        await client.query("select pg_advisory_unlock(43701, 2)");
      } catch (error) {
        releaseError = error;
      }
    }
  } finally {
    client.release(releaseError);
  }
}

module.exports = { pool, query, waitForDatabase, getClient, withTransaction, withBootstrapLock };
