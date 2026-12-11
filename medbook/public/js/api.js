import { state, labels } from "./state.js";

export const el = (id) => document.getElementById(id);

const clinicTimeZone = "Asia/Ho_Chi_Minh";

export function today() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: clinicTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export function clinicDateTime(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: clinicTimeZone, dateStyle: "short", timeStyle: "medium",
  }).format(new Date(value));
}

export function clinicClock() {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: clinicTimeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date());
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function updateMetric(id, value) {
  const node = el(id);
  if (node) node.textContent = String(value);
}

export function toast(message) {
  const box = el("toast");
  box.textContent = message;
  box.classList.remove("hidden");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => box.classList.add("hidden"), 3000);
}

export async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (state.user) headers["X-Demo-User-Id"] = String(state.user.id);
  const response = await fetch(path, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "Có lỗi xảy ra");
    error.status = response.status;
    error.code = payload.code;
    throw error;
  }
  return payload.data;
}

export function roleLabel(role) {
  return labels[role] || role;
}
