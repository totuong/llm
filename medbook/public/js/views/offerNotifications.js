import { clinicDateTime, el } from "../api.js";
import { dayLabel } from "../ui.js";

function showNotificationPanel(open) {
  el("offerNotificationsPanel").classList.toggle("hidden", !open);
  el("offerBell").setAttribute("aria-expanded", String(open));
}

function dismissNotice() {
  el("offerCornerNotice").classList.add("hidden");
}

function openPatientOffer() {
  const panel = el("patientOffer");
  if (panel.classList.contains("hidden")) return;
  showNotificationPanel(false);
  dismissNotice();
  panel.focus({ preventScroll: true });
  panel.scrollIntoView({ block: "start", behavior: "smooth" });
}

export function renderOfferNotifications(offer) {
  el("offerBadge").classList.toggle("hidden", !offer);
  el("offerBell").setAttribute("aria-label", offer ? "Thông báo, có 1 đề xuất lịch khám" : "Thông báo");
  el("offerNotificationsEmpty").classList.toggle("hidden", Boolean(offer));
  el("offerNotificationDetails").classList.toggle("hidden", !offer);

  if (!offer) {
    el("offerNotificationDoctor").textContent = "";
    el("offerNotificationTime").textContent = "";
    el("offerNotificationDeadline").textContent = "";
    el("offerCornerSummary").textContent = "";
    dismissNotice();
    return;
  }

  const { slot } = offer;
  const time = `${dayLabel(slot.date)} · ${slot.start_time.slice(0, 5)}–${slot.end_time.slice(0, 5)}`;
  el("offerNotificationDoctor").textContent = `${slot.doctor_name} · ${slot.specialization_name}`;
  el("offerNotificationTime").textContent = time;
  el("offerNotificationDeadline").textContent = `Phản hồi trước ${clinicDateTime(offer.expires_at)} (giờ Việt Nam)`;
  el("offerCornerSummary").textContent = `${slot.doctor_name} · ${time}`;
  el("offerCornerNotice").classList.remove("hidden");
}

export function resetOfferNotifications() {
  renderOfferNotifications(null);
  showNotificationPanel(false);
  el("offerNotifications").classList.add("hidden");
}

export function bindOfferNotifications() {
  const bell = el("offerBell");
  const group = el("offerNotifications");
  function panelIsOpen() {
    return bell.getAttribute("aria-expanded") === "true";
  }

  bell.addEventListener("click", () => showNotificationPanel(!panelIsOpen()));
  el("dismissOfferNotice").addEventListener("click", dismissNotice);
  el("openOfferFromNotice").addEventListener("click", openPatientOffer);
  el("openOfferFromBell").addEventListener("click", openPatientOffer);
  document.addEventListener("click", (event) => {
    if (panelIsOpen() && !group.contains(event.target)) showNotificationPanel(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !panelIsOpen()) return;
    showNotificationPanel(false);
    bell.focus();
  });
}
