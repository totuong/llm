import { el, toast } from "./api.js";
import { renderSidebar } from "./shell.js";
import { state } from "./state.js";
import { clearSession, restoreSession } from "./views/login.js";
import { loadPatientPriorities } from "./views/patientPriorities.js";

async function refreshPatients() {
  if (el("refreshPatientPriorities").disabled) return;
  el("apiStatus").textContent = "Đang đồng bộ";
  try {
    await loadPatientPriorities();
    el("apiStatus").textContent = "Đã kết nối";
  } catch (error) {
    el("apiStatus").textContent = "Không tải được danh sách";
    toast(error.message);
  }
}

async function boot() {
  if (!(await restoreSession())) {
    location.replace("/?next=/patients");
    return;
  }
  if (state.user.role !== "staff") {
    location.replace("/");
    return;
  }

  renderSidebar(() => {
    clearSession();
    location.replace("/");
  });
  el("sessionStatus").classList.add("hidden");
  el("appShell").classList.remove("hidden");
  el("refreshPatientPriorities").addEventListener("click", refreshPatients);
  await refreshPatients();
}

boot();
