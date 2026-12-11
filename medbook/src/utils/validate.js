const { httpError } = require("../errors");

function toInt(value, fallback = null) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : fallback;
}

function required(value, name) {
  if (value === undefined || value === null || value === "") {
    throw httpError(400, `Thiếu ${name}`);
  }
  return value;
}

function positiveId(value, allowString = false) {
  if (allowString && typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
  return Number.isInteger(value) && value > 0 && value <= 2147483647 ? value : null;
}

function validDate(value) {
  if (typeof value !== "string" || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validTime(value) {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value);
}

module.exports = { toInt, required, positiveId, validDate, validTime };
