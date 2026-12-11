import { state } from "../state.js";
import { api, el, escapeHtml, toast } from "../api.js";
import { empty, monogram } from "../ui.js";

const priorities = [
  { value: 1, label: "1 · Thường", color: "chip--done" },
  { value: 2, label: "2 · Ưu tiên", color: "chip--pending" },
  { value: 3, label: "3 · Khẩn cấp", color: "chip--off" },
];

function priorityStatus(value) {
  return priorities.find((level) => level.value === value)
    ?? { label: "Chưa cấp mức", color: "chip--busy" };
}

function priorityRow({ id, name, waitlist_priority }) {
  const status = priorityStatus(waitlist_priority);
  return `
    <tr>
      <th scope="row">
        <div class="patient-identity">
          <span class="patient-avatar" aria-hidden="true">${escapeHtml(monogram(name))}</span>
          <span class="patient-identity-text">
            <span class="patient-name">${escapeHtml(name)}</span>
            <span class="patient-id">ID ${escapeHtml(id)}</span>
          </span>
        </div>
      </th>
      <td class="patient-priority-cell">
        <span class="chip ${status.color}" data-priority-status>${status.label}</span>
      </td>
      <td class="patient-priority-actions">
        <form class="patient-priority-editor" data-patient-id="${escapeHtml(id)}">
          <select name="priority" aria-label="Mức ưu tiên của ${escapeHtml(name)}" required>
            <option value="" disabled ${waitlist_priority === null ? "selected" : ""}>Chưa cấp mức</option>
            ${priorities.map(({ value, label }) => `
              <option value="${value}" ${waitlist_priority === value ? "selected" : ""}>${label}</option>
            `).join("")}
          </select>
          <button class="btn btn--primary btn--sm" type="submit" disabled>Lưu</button>
        </form>
      </td>
    </tr>
  `;
}

function priorityTable(patients) {
  return `
    <table class="patients-table" aria-labelledby="patientsTitle">
      <thead>
        <tr>
          <th scope="col">Bệnh nhân</th>
          <th scope="col">Mức đã lưu</th>
          <th scope="col">Cập nhật mức</th>
        </tr>
      </thead>
      <tbody>${patients.map(priorityRow).join("")}</tbody>
    </table>
  `;
}

function bindPriorityForm(form, user, list, refresh) {
  const select = form.elements.priority;
  const save = form.querySelector("button");
  const badge = form.closest("tr").querySelector("[data-priority-status]");
  let saved = select.value;
  const pendingChange = () => select.value !== "" && select.value !== saved;

  select.addEventListener("change", () => { save.disabled = !pendingChange(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.user !== user || !pendingChange() || select.disabled) return;
    const waitlist_priority = Number(select.value);
    form.setAttribute("aria-busy", "true");
    select.disabled = save.disabled = refresh.disabled = true;
    save.textContent = "Đang lưu…";
    try {
      const patient = await api(`/api/staff/patients/${form.dataset.patientId}/priority`, {
        method: "PATCH",
        body: JSON.stringify({ waitlist_priority }),
      });
      saved = String(patient.waitlist_priority);
      select.value = saved;
      const status = priorityStatus(patient.waitlist_priority);
      badge.className = `chip ${status.color}`;
      badge.textContent = status.label;
      if (state.user === user) toast(`Đã lưu mức ưu tiên của ${patient.name}`);
    } catch (error) {
      if (state.user === user) toast(error.message);
    } finally {
      form.removeAttribute("aria-busy");
      select.disabled = false;
      save.textContent = "Lưu";
      save.disabled = !pendingChange();
      if (state.user === user) refresh.disabled = Boolean(list.querySelector("[aria-busy='true']"));
    }
  });
}

export async function loadPatientPriorities() {
  const user = state.user;
  const refresh = el("refreshPatientPriorities");
  if (user?.role !== "staff" || refresh.disabled) return;
  const list = el("patientPriorityEntries");
  refresh.disabled = true;
  list.inert = true;
  try {
    const patients = await api("/api/staff/patients/priorities");
    if (state.user !== user) return;
    el("patientDirectoryCount").textContent = `${patients.length} hồ sơ`;
    el("patientDirectoryCount").classList.remove("hidden");
    list.innerHTML = patients.length
      ? priorityTable(patients)
      : `<div class="patients-directory-empty">${empty("Chưa có dữ liệu bệnh nhân.")}</div>`;
    list.querySelectorAll("form").forEach((form) => bindPriorityForm(form, user, list, refresh));
  } finally {
    if (state.user === user) {
      refresh.disabled = false;
      list.inert = false;
    }
  }
}
