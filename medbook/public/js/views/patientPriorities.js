import { state } from "../state.js";
import { api, el, escapeHtml, toast } from "../api.js";
import { empty } from "../ui.js";

const priorities = [
  [1, "Thường"],
  [2, "Ưu tiên"],
  [3, "Khẩn cấp"],
];

function priorityRow({ id, name, waitlist_priority }) {
  return `
    <form class="waitlist-row" data-patient-id="${escapeHtml(id)}">
      <div>
        <strong>${escapeHtml(name)}</strong>
        <p class="field-note">ID ${escapeHtml(id)}</p>
      </div>
      <div class="waitlist-actions">
        <select name="priority" aria-label="Mức ưu tiên của ${escapeHtml(name)}" required>
          <option value="" disabled ${waitlist_priority === null ? "selected" : ""}>Chưa cấp mức</option>
          ${priorities.map(([value, label]) => `
            <option value="${value}" ${waitlist_priority === value ? "selected" : ""}>${value} · ${label}</option>
          `).join("")}
        </select>
        <button class="btn btn--primary btn--sm" type="submit" disabled>Lưu</button>
      </div>
    </form>
  `;
}

function bindPriorityForm(form, user, list, refresh) {
  const select = form.elements.priority;
  const save = form.querySelector("button");
  let saved = select.value;
  const pendingChange = () => select.value !== "" && select.value !== saved;

  select.addEventListener("change", () => { save.disabled = !pendingChange(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.user !== user || !pendingChange() || select.disabled) return;
    const waitlist_priority = Number(select.value);
    form.setAttribute("aria-busy", "true");
    select.disabled = save.disabled = refresh.disabled = true;
    try {
      const patient = await api(`/api/staff/patients/${form.dataset.patientId}/priority`, {
        method: "PATCH",
        body: JSON.stringify({ waitlist_priority }),
      });
      saved = String(patient.waitlist_priority);
      select.value = saved;
      if (state.user === user) toast(`Đã lưu mức ưu tiên của ${patient.name}`);
    } catch (error) {
      if (state.user === user) toast(error.message);
    } finally {
      form.removeAttribute("aria-busy");
      select.disabled = false;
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
    list.innerHTML = patients.length ? patients.map(priorityRow).join("") : empty("Chưa có dữ liệu bệnh nhân.");
    list.querySelectorAll("form").forEach((form) => bindPriorityForm(form, user, list, refresh));
  } finally {
    if (state.user === user) {
      refresh.disabled = false;
      list.inert = false;
    }
  }
}

export function clearPatientPriorities() {
  const list = el("patientPriorityEntries");
  list.replaceChildren();
  list.inert = false;
  el("refreshPatientPriorities").disabled = false;
}
