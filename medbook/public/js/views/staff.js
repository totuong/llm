import { state, labels } from "../state.js";
import { api, clinicDateTime, el, escapeHtml, toast, updateMetric } from "../api.js";
import { appointmentChip, dayLabel, empty, onClick, renderRail, slotChip } from "../ui.js";

let selectedSlot = null;
let selectedOffer = null;
let offerRequest = 0;

export function renderSlotDoctorOptions() {
  el("slotDoctor").innerHTML = state.doctors.length
    ? state.doctors
        .map(
          (doctor) =>
            `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctor.name)} · ${escapeHtml(doctor.specialization)}</option>`,
        )
        .join("")
    : '<option value="">Chưa có bác sĩ</option>';
}

export async function loadStaffAppointments() {
  const user = state.user;
  if (user?.role !== "staff") return;

  const date = el("staffDate").value;
  const appointments = await api(
    `/api/appointments${date ? `?date=${encodeURIComponent(date)}` : ""}`,
  );
  if (state.user !== user || el("staffDate").value !== date) return;
  updateMetric("staffAppointmentMetric", appointments.length);

  const list = el("staffAppointments");
  renderRail(list, appointments, {
    emptyText: "Không có lịch hẹn nào trong ngày đã chọn.",
    row: (item) => ({
      state:
        item.status === "cancelled"
          ? "is-off"
          : item.status === "confirmed"
            ? "is-done"
            : "is-pending",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(item.patientName)} · ${escapeHtml(item.doctorName)}</span>
          <span class="rail-meta">
            <span class="mono">${escapeHtml(item.patientPhone)}</span>
            · Phòng ${escapeHtml(item.room)} · ${escapeHtml(labels[item.type])}
          </span>
        </span>
        <span class="rail-actions">
          ${appointmentChip(item.status)}
          ${
            item.status === "booked"
              ? `<button class="btn btn--primary btn--sm" data-confirm="${escapeHtml(item.id)}">Xác nhận</button>`
              : ""
          }
          ${
            item.status === "cancelled"
              ? ""
              : `<button class="btn btn--danger btn--sm" data-cancel="${escapeHtml(item.id)}">Hủy</button>`
          }
        </span>
      `,
    }),
  });

  onClick(list, "[data-confirm]", (button) => confirmAppointment(Number(button.dataset.confirm)));
  onClick(list, "[data-cancel]", (button) => cancelAppointment(Number(button.dataset.cancel)));
}

export async function confirmAppointment(id) {
  await api(`/api/appointments/${id}/confirm`, { method: "POST", body: "{}" });
  toast("Đã xác nhận lịch hẹn");
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}

export async function cancelAppointment(id) {
  await api(`/api/appointments/${id}/cancel`, { method: "POST", body: "{}" });
  toast("Đã hủy lịch hẹn");
  window.dispatchEvent(new CustomEvent("medbook:reload"));
}

export async function loadManageSlots() {
  const user = state.user;
  if (user?.role !== "staff") return;

  const date = el("staffDate").value;
  const slots = await api(`/api/slots${date ? `?date=${encodeURIComponent(date)}` : ""}`);
  if (state.user !== user || el("staffDate").value !== date) return;
  updateMetric(
    "availableSlotMetric",
    slots.filter((slot) => slot.status === "available").length,
  );

  const list = el("manageSlots");
  renderRail(list, slots, {
    emptyText: "Chưa có khung giờ nào cho ngày này. Thêm một khung giờ ở trên.",
    row: (slot) => ({
      state: slot.status === "available" ? "is-open" : "is-taken",
      body: `
        <span class="rail-main">
          <span class="rail-title">${escapeHtml(slot.doctorName)}</span>
          <span class="rail-meta">Phòng ${escapeHtml(slot.room)} · ${escapeHtml(slot.specialization)}</span>
        </span>
        <span class="rail-actions">
          ${slotChip(slot.status)}
          <button class="btn btn--quiet btn--sm" type="button" data-manage-offer="${escapeHtml(slot.id)}">
            Điều phối
          </button>
          <button
            class="btn btn--quiet btn--sm"
            data-toggle-slot="${escapeHtml(slot.id)}"
            data-status="${slot.status === "available" ? "booked" : "available"}"
          >
            ${slot.status === "available" ? "Chặn giờ" : "Mở lại"}
          </button>
        </span>
      `,
    }),
  });

  onClick(list, "[data-toggle-slot]", (button) =>
    updateSlot(Number(button.dataset.toggleSlot), { status: button.dataset.status }),
  );
  onClick(list, "[data-manage-offer]", async (button) => {
    const slot = slots.find((item) => item.id === Number(button.dataset.manageOffer));
    await showStaffOffer(slot);
    el("staffOfferForm").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  if (selectedSlot) {
    const slot = slots.find((item) => item.id === selectedSlot.id);
    if (slot) await showStaffOffer(slot);
    else resetStaffWaitlist();
  }
}

export async function createSlot(event) {
  event.preventDefault();
  await api("/api/slots", {
    method: "POST",
    body: JSON.stringify({
      doctorId: Number(el("slotDoctor").value),
      date: el("newSlotDate").value,
      startTime: el("newSlotStart").value,
      endTime: el("newSlotEnd").value,
    }),
  });
  toast("Đã thêm khung giờ");
  await loadManageSlots();
}

export async function updateSlot(id, changes) {
  try {
    await api(`/api/slots/${id}`, { method: "PUT", body: JSON.stringify(changes) });
  } catch (error) {
    if (error.status === 409) await Promise.allSettled([loadManageSlots()]);
    throw error;
  }
  toast(changes.status === "available" ? "Đã mở lại khung giờ" : "Đã chặn khung giờ");
  await loadManageSlots();
}

export async function loadStaffWaitlist() {
  const user = state.user;
  if (user?.role !== "staff") return;
  const entries = await api("/api/staff/waiting-list");
  if (state.user !== user) return;
  const list = el("staffWaitlistEntries");
  list.innerHTML = entries.length ? entries.map((entry) => `
    <article class="waitlist-row">
      <div>
        <strong>${escapeHtml(entry.patient_name)} · ID ${escapeHtml(entry.patient_id)}</strong>
        <p class="field-note">${escapeHtml(entry.specialization_name)} · ${escapeHtml(entry.doctor_name || "Bất kỳ bác sĩ nào")}</p>
      </div>
      <button type="button" class="btn btn--quiet btn--sm" data-fill-patient="${escapeHtml(entry.patient_id)}">Chọn bệnh nhân</button>
    </article>
  `).join("") : empty("Hiện chưa có bệnh nhân trong danh sách chờ.");
  onClick(list, "[data-fill-patient]", (button) => {
    el("assignedPatient").value = button.dataset.fillPatient;
    const target = selectedSlot ? el("assignedPatient") : el("manageSlots");
    target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (selectedSlot) target.focus({ preventScroll: true });
  });
}

export function resetStaffWaitlist() {
  selectedSlot = null;
  selectedOffer = null;
  offerRequest += 1;
  el("staffOfferForm").reset();
  el("staffOfferForm").classList.add("hidden");
}

async function showStaffOffer(slot) {
  const user = state.user;
  const request = ++offerRequest;
  if (selectedSlot?.id !== slot.id) el("interventionReason").value = "";
  selectedSlot = slot;
  selectedOffer = null;
  el("staffOfferForm").classList.remove("hidden");
  el("staffOfferTitle").textContent =
    `${slot.doctorName} · ${dayLabel(slot.date)} · ${slot.startTime}–${slot.endTime}`;
  el("staffOfferStatus").textContent = "Đang tải trạng thái khung giờ";
  el("assignSlot").disabled = true;
  el("revokeOffer").disabled = true;
  try {
    const offer = await api(`/api/staff/slots/${slot.id}/offer`);
    if (state.user !== user || request !== offerRequest) return;
    selectedOffer = offer;
    el("staffOfferStatus").textContent = offer
      ? `Đề xuất đang giữ chỗ đến ${clinicDateTime(offer.expires_at)} (giờ Việt Nam)`
      : slot.status === "available" ? "Khung giờ còn trống" : "Khung giờ hiện không thể gán";
    el("assignSlot").disabled = !offer && slot.status !== "available";
    el("revokeOffer").disabled = !offer;
  } catch (error) {
    if (state.user === user && request === offerRequest) {
      el("staffOfferStatus").textContent = "Không tải được trạng thái khung giờ";
    }
    throw error;
  }
}

export async function manageOffer(event) {
  event.preventDefault();
  if (!selectedSlot) return;
  const slot = selectedSlot;
  const offer = selectedOffer;
  const revoke = event.submitter?.value === "revoke";
  if (revoke && !offer) return;
  const patientInput = el("assignedPatient").value.trim();
  const patientId = Number(patientInput);
  if (!revoke && (!/^\d+$/.test(patientInput) || patientId < 1 || patientId > 2147483647)) {
    el("assignedPatient").focus();
    throw new Error("Nhập ID bệnh nhân nhận lịch");
  }
  const reason = el("interventionReason").value.trim();
  if (!reason) throw new Error("Nhập lý do điều phối");
  const path = revoke ? `/api/staff/offers/${offer.id}/revoke` : `/api/staff/slots/${slot.id}/assign`;
  const body = revoke ? { reason } : { reason, patient_id: patientId, offer_id: offer?.id };
  el("assignSlot").disabled = true;
  el("revokeOffer").disabled = true;
  try {
    await api(path, { method: "POST", body: JSON.stringify(body) });
    toast(revoke ? "Đã thu hồi đề xuất" : "Đã gán lịch khám");
    if (selectedSlot?.id === slot.id) el("staffOfferForm").reset();
    await Promise.all([loadManageSlots(), loadStaffAppointments(), loadStaffWaitlist()]);
  } catch (error) {
    if (error.status === 409) {
      await Promise.allSettled([loadManageSlots(), loadStaffAppointments(), loadStaffWaitlist()]);
    } else if (selectedSlot === slot) {
      el("assignSlot").disabled = !offer && slot.status !== "available";
      el("revokeOffer").disabled = !offer;
    }
    throw error;
  }
}
