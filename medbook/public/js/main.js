import { state } from "./state.js";
import { el, today, toast } from "./api.js";
import { renderSidebar } from "./shell.js";
import { empty as emptyState } from "./ui.js";
import {
  fillLoginFromQuickAccount,
  loadUsers,
  login,
  restoreSession,
  showApp,
  showLogin,
} from "./views/login.js";
import {
  enrollWaitlist,
  loadDoctors,
  loadMyAppointments,
  loadMyWaitlist,
  loadPatientOffer,
  loadSlots,
  loadSpecializations,
  loadWaitlistDoctors,
  startOfferPolling,
  stopOfferPolling,
} from "./views/patient.js";
import {
  createSlot,
  loadManageSlots,
  renderSlotDoctorOptions,
  loadStaffAppointments,
  loadStaffWaitlist,
  manageOffer,
  resetStaffWaitlist,
} from "./views/staff.js";
import { bindOfferNotifications } from "./views/offerNotifications.js";

function logout() {
  stopOfferPolling();
  resetStaffWaitlist();
  el("staffWaitlistEntries").innerHTML = "";
  state.selectedDoctorId = null;
  showLogin();
}

function renderUserShell() {
  const patient = state.user.role === "patient";
  el("pageTitle").textContent = patient ? "Đặt lịch khám" : "Điều phối trong ngày";
  el("patientView").classList.toggle("hidden", !patient);
  el("staffView").classList.toggle("hidden", patient);
  el("offerNotifications").classList.toggle("hidden", !patient);
  renderSidebar(logout);
}

async function loadAll() {
  if (!state.user) return;
  el("apiStatus").textContent = "Đang đồng bộ";
  if (state.user.role === "patient") {
    await Promise.all([loadDoctors(), loadSlots(), loadMyAppointments(), loadMyWaitlist(), loadPatientOffer()]);
  } else {
    await Promise.all([loadStaffAppointments(), loadManageSlots(), loadStaffWaitlist()]);
  }
  el("apiStatus").textContent = "Đã kết nối";
}

async function loadAfterLogin() {
  if (new URLSearchParams(location.search).get("next") === "/patients") {
    if (state.user.role === "staff") {
      location.replace("/patients");
      return;
    }
    history.replaceState(null, "", "/");
  }

  renderUserShell();
  showApp();
  if (state.user.role === "patient") {
    el("slotList").innerHTML = emptyState("Chọn một bác sĩ để xem khung giờ còn trống.");
    startOfferPolling();
  }
  await loadSpecializations();
  await loadDoctors();
  renderSlotDoctorOptions();
  await loadAll();
  if (location.hash) el(location.hash.slice(1))?.scrollIntoView({ block: "start" });
}

/* Mọi handler đều đi qua đây để lỗi API hiện thành toast thay vì im lặng. */
function guard(handler) {
  return async (event) => {
    try {
      await handler(event);
    } catch (error) {
      toast(error.message);
    }
  };
}

function bindEvents() {
  el("quickAccount").addEventListener("change", fillLoginFromQuickAccount);
  el("loginForm").addEventListener("submit", guard((event) => login(event, loadAfterLogin)));
  bindOfferNotifications();

  el("searchDoctorsBtn").addEventListener("click", guard(loadDoctors));
  el("specializationFilter").addEventListener("change", guard(loadDoctors));
  el("doctorSearch").addEventListener("keydown", (event) => {
    if (event.key === "Enter") guard(loadDoctors)(event);
  });
  el("slotDate").addEventListener("change", guard(() => loadSlots()));
  el("refreshMyAppointments").addEventListener("click", guard(loadMyAppointments));
  el("waitlistSpecialization").addEventListener("change", guard(loadWaitlistDoctors));
  el("waitlistForm").addEventListener("submit", guard(enrollWaitlist));
  document.addEventListener("visibilitychange", guard(() => {
    if (!document.hidden) return loadPatientOffer();
  }));

  el("staffDate").addEventListener("change", guard(loadAll));
  el("loadStaffAppointments").addEventListener("click", guard(loadStaffAppointments));
  el("refreshManageSlots").addEventListener("click", guard(loadManageSlots));
  el("slotForm").addEventListener("submit", guard(createSlot));
  el("staffOfferForm").addEventListener("submit", guard(manageOffer));
  el("refreshStaffWaitlist").addEventListener("click", guard(loadStaffWaitlist));

  window.addEventListener("medbook:reload", guard(loadAll));
}

async function boot() {
  try {
    el("slotDate").value = today();
    el("staffDate").value = today();
    el("newSlotDate").value = today();

    await loadUsers();
    bindEvents();

    if (await restoreSession()) {
      await loadAfterLogin();
    } else {
      showLogin();
    }
  } catch (error) {
    toast(error.message);
  }
}

boot();
