import { state, labels } from "../state.js";
import { api, clinicDateTime, el, escapeHtml, toast, updateMetric } from "../api.js";
import {
  appointmentChip,
  dayLabel,
  empty,
  monogram,
  onClick,
  renderRail,
} from "../ui.js";
import { renderOfferNotifications, resetOfferNotifications } from "./offerNotifications.js";

let offerRequest = 0;
let visibleOfferId = null;
let offerPolling;

export async function loadSpecializations() {
  state.specializations = await api("/api/specializations");
  el("specializationFilter").innerHTML = [
    '<option value="">Tất cả chuyên khoa</option>',
    ...state.specializations.map(
      (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
    ),
  ].join("");
  el("waitlistSpecialization").innerHTML = [
    '<option value="">Chọn chuyên khoa</option>',
    ...state.specializations.map(
      (item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`,
    ),
  ].join("");
  el("waitlistDoctor").innerHTML = '<option value="">Bất kỳ bác sĩ nào</option>';
}

export async function loadDoctors() {
  const params = new URLSearchParams();
  if (el("specializationFilter").value) {
    params.set("specializationId", el("specializationFilter").value);
  }
  if (el("doctorSearch").value.trim()) params.set("q", el("doctorSearch").value.trim());

  state.doctors = await api(`/api/doctors?${params.toString()}`);
  updateMetric("doctorMetric", state.doctors.length);
  updateMetric("staffDoctorMetric", state.doctors.length);
  updateMetric(
    "patientSlotMetric",
    state.doctors.reduce((sum, doctor) => sum + Number(doctor.availableSlots || 0), 0),
  );

  const list = el("doctorList");
  list.innerHTML = state.doctors.length
    ? state.doctors
        .map((doctor) => {
          const free = Number(doctor.availableSlots || 0);
          return `
            <article class="doctor">
              <span class="doctor-mono" aria-hidden="true">${escapeHtml(monogram(doctor.name))}</span>
              <div class="doctor-main">
                <span class="doctor-name">${escapeHtml(doctor.name)}</span>
                <p class="doctor-meta">${escapeHtml(doctor.specialization)} · Phòng ${escapeHtml(doctor.room)}</p>
              </div>
              <p class="doctor-slots num ${free ? "" : "is-empty"}">
                <b>${escapeHtml(free)}</b>giờ trống
              </p>
              <button class="btn btn--quiet btn--sm" data-doctor="${escapeHtml(doctor.id)}">
                Xem giờ
              </button>
            </article>
          `;
        })
        .join("")
    : empty("Không có bác sĩ nào khớp bộ lọc hiện tại.");

  onClick(list, "[data-doctor]", (button) => loadSlots(Number(button.dataset.doctor)));
}

export async function loadSlots(doctorId = state.selectedDoctorId) {
  if (!doctorId) return;
  state.selectedDoctorId = doctorId;

  const date = el("slotDate").value;
  const slots = await api(
    `/api/doctors/${doctorId}/slots${date ? `?date=${encodeURIComponent(date)}` : ""}`,
  );

  const doctor = state.doctors.find((item) => item.id === doctorId);
  el("slotHint").textContent = doctor
    ? `${doctor.name} · ${doctor.specialization} · Phòng ${doctor.room}`
    : "Khung giờ còn trống";

  const list = el("slotList");
  renderRail(list, slots, {
    emptyText: "Bác sĩ này không còn giờ trống cho lựa chọn hiện tại.",
    row: (slot) => ({
      state: "is-open",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(slot.doctorName)}</span>
          <span class="rail-meta">Phòng ${escapeHtml(slot.room)} · ${escapeHtml(slot.specialization)}</span>
        </span>
        <span class="rail-actions">
          <button class="btn btn--primary btn--sm" data-book="${escapeHtml(slot.id)}">Giữ chỗ</button>
        </span>
      `,
    }),
  });

  onClick(list, "[data-book]", (button) => bookAppointment(Number(button.dataset.book)));
}

export async function bookAppointment(slotId) {
  try {
    await api("/api/appointments", {
      method: "POST",
      body: JSON.stringify({ slotId, type: el("appointmentType").value }),
    });
  } catch (error) {
    if (error.status === 409) await Promise.allSettled([loadSlots(), loadDoctors()]);
    throw error;
  }
  toast("Đã giữ chỗ, chờ nhân viên xác nhận");
  await Promise.all([loadSlots(), loadMyAppointments(), loadDoctors()]);
}

export async function loadMyAppointments() {
  const user = state.user;
  if (user?.role !== "patient") return;

  const appointments = await api("/api/my-appointments");
  if (state.user !== user) return;
  updateMetric(
    "myAppointmentMetric",
    appointments.filter((item) => item.status !== "cancelled").length,
  );

  const list = el("myAppointments");
  renderRail(list, appointments, {
    emptyText: "Bạn chưa có lịch hẹn nào. Chọn một bác sĩ để bắt đầu.",
    row: (item) => ({
      state:
        item.status === "cancelled"
          ? "is-off"
          : item.status === "confirmed"
            ? "is-done"
            : "is-pending",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(item.doctorName)}</span>
          <span class="rail-meta">
            ${escapeHtml(item.specialization)} · Phòng ${escapeHtml(item.room)} · ${escapeHtml(labels[item.type])}
          </span>
        </span>
        <span class="rail-actions">
          ${appointmentChip(item.status)}
          ${
            item.status === "cancelled"
              ? ""
              : `<button class="btn btn--danger btn--sm" data-cancel="${escapeHtml(item.id)}">Hủy</button>`
          }
        </span>
      `,
    }),
  });

  onClick(list, "[data-cancel]", (button) => cancelAppointment(Number(button.dataset.cancel)));
}

export async function cancelAppointment(id) {
  await api(`/api/appointments/${id}/cancel`, { method: "POST", body: "{}" });
  toast("Đã hủy lịch hẹn");
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}

export async function loadWaitlistDoctors() {
  const user = state.user;
  const specialization = el("waitlistSpecialization").value;
  const select = el("waitlistDoctor");
  select.innerHTML = '<option value="">Bất kỳ bác sĩ nào</option>';
  if (!specialization) return;
  const doctors = await api(`/api/doctors?specializationId=${encodeURIComponent(specialization)}`);
  if (state.user !== user || el("waitlistSpecialization").value !== specialization) return;
  select.insertAdjacentHTML("beforeend", doctors.map((doctor) =>
    `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)}</option>`,
  ).join(""));
}

export async function loadMyWaitlist() {
  const user = state.user;
  if (user?.role !== "patient") return;
  const entries = await api("/api/waiting-list");
  if (state.user !== user) return;
  const list = el("myWaitlist");
  const statuses = { active: "Đang chờ", fulfilled: "Đã nhận lịch", cancelled: "Đã hủy" };
  list.innerHTML = entries.length ? entries.map((entry) => `
    <article class="waitlist-row">
      <div>
        <strong>${escapeHtml(entry.specialization_name)}</strong>
        <p class="field-note">${escapeHtml(entry.doctor_name || "Bất kỳ bác sĩ nào")}</p>
      </div>
      <div class="waitlist-actions">
        <span class="chip ${entry.status === "active" ? "chip--busy" : "chip--open"}">${escapeHtml(statuses[entry.status])}</span>
        ${entry.status === "active" ? `<button type="button" class="btn btn--danger btn--sm" data-withdraw="${escapeHtml(entry.id)}">Hủy đăng ký</button>` : ""}
      </div>
    </article>
  `).join("") : empty("Bạn chưa đăng ký danh sách chờ.");
  onClick(list, "[data-withdraw]", async (button) => {
    button.disabled = true;
    try {
      await api(`/api/waiting-list/${button.dataset.withdraw}`, { method: "DELETE" });
      toast("Đã hủy đăng ký chờ");
      await Promise.all([loadMyWaitlist(), loadPatientOffer()]);
    } catch (error) {
      if (error.status === 409) await Promise.allSettled([loadMyWaitlist(), loadPatientOffer()]);
      throw error;
    } finally {
      button.disabled = false;
    }
  });
}

export async function enrollWaitlist(event) {
  event.preventDefault();
  const button = el("joinWaitlist");
  button.disabled = true;
  try {
    await api("/api/waiting-list", {
      method: "POST",
      body: JSON.stringify({
        specialization_id: Number(el("waitlistSpecialization").value),
        doctor_id: Number(el("waitlistDoctor").value) || null,
      }),
    });
    toast("Đã đăng ký danh sách chờ");
    await loadMyWaitlist();
  } finally {
    button.disabled = false;
  }
}

export async function loadPatientOffer() {
  const user = state.user;
  if (user?.role !== "patient") return;
  const request = ++offerRequest;
  const offer = await api("/api/offers/pending");
  if (state.user !== user || request !== offerRequest) return;
  if ((offer?.id ?? null) === visibleOfferId) return;
  visibleOfferId = offer?.id ?? null;
  const panel = el("patientOffer");
  panel.classList.toggle("hidden", !offer);
  renderOfferNotifications(offer);
  if (!offer) {
    panel.innerHTML = "";
    return;
  }
  const { slot } = offer;
  panel.innerHTML = `
    <header class="panel-head">
      <div>
        <h2>Có khung giờ khám cho bạn</h2>
        <p>${escapeHtml(slot.doctor_name)} · ${escapeHtml(slot.specialization_name)}</p>
        <p>${escapeHtml(dayLabel(slot.date))} · ${escapeHtml(slot.start_time.slice(0, 5))}–${escapeHtml(slot.end_time.slice(0, 5))}</p>
        <p>Phản hồi trước ${escapeHtml(clinicDateTime(offer.expires_at))} (giờ Việt Nam)</p>
      </div>
    </header>
    <div class="waitlist-list waitlist-actions">
      <button type="button" class="btn btn--primary" data-decision="Accepted">Chấp nhận</button>
      <button type="button" class="btn btn--quiet" data-decision="Declined">Từ chối</button>
    </div>
  `;
  onClick(panel, "[data-decision]", async (button) => {
    const buttons = panel.querySelectorAll("[data-decision]");
    buttons.forEach((item) => { item.disabled = true; });
    try {
      const result = await api(`/api/offers/${offer.id}/respond`, {
        method: "POST", body: JSON.stringify({ decision: button.dataset.decision }),
      });
      toast(result.appointment ? "Đã đặt lịch, chờ nhân viên xác nhận" : "Đã từ chối đề xuất");
      await Promise.all([loadPatientOffer(), loadMyWaitlist(), loadMyAppointments(), loadSlots(), loadDoctors()]);
    } catch (error) {
      if (error.status === 409) {
        await Promise.allSettled([loadPatientOffer(), loadMyWaitlist(), loadMyAppointments()]);
      }
      throw error;
    } finally {
      buttons.forEach((item) => { item.disabled = false; });
    }
  });
}

export function startOfferPolling() {
  window.clearInterval(offerPolling);
  offerPolling = window.setInterval(() => {
    if (!document.hidden) loadPatientOffer().catch(() => {});
  }, 5000);
}

export function stopOfferPolling() {
  window.clearInterval(offerPolling);
  offerRequest += 1;
  visibleOfferId = null;
  el("patientOffer").classList.add("hidden");
  el("patientOffer").innerHTML = "";
  el("myWaitlist").innerHTML = "";
  resetOfferNotifications();
}
