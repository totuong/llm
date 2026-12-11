import { state } from "./state.js";
import { el, escapeHtml, roleLabel } from "./api.js";

const navigation = {
  patient: [
    ["/#patientView", "Tổng quan"],
    ["/#doctorList", "Tìm bác sĩ"],
    ["/#myAppointments", "Lịch của tôi"],
    ["/#patientWaitlist", "Danh sách chờ"],
  ],
  staff: [
    ["/#staffView", "Tổng quan"],
    ["/#staffAppointments", "Lịch hẹn"],
    ["/#manageSlots", "Lịch làm việc"],
    ["/#staffWaitlist", "Danh sách chờ"],
    ["/patients", "Quản lý bệnh nhân"],
  ],
};

function updateActiveLink() {
  const links = [...el("nav").querySelectorAll("a")];
  const pathname = location.pathname.replace(/\/+$/, "") || "/";
  const address = pathname + location.hash;
  const active = links.find((link) => link.getAttribute("href") === address) ?? links[0];
  links.forEach((link) => {
    link.classList.toggle("active", link === active);
    if (link === active) link.setAttribute("aria-current", link.hash ? "location" : "page");
    else link.removeAttribute("aria-current");
  });
}

function syncTheme() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  el("themeLabel").textContent = dark ? "Giao diện sáng" : "Giao diện tối";
  el("themeToggle").setAttribute("aria-pressed", String(dark));
}

function toggleTheme() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  const nextTheme = dark ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", nextTheme);
  localStorage.setItem("medbookTheme", nextTheme);
  syncTheme();
}

export function renderSidebar(onLogout) {
  const { name, email, role } = state.user;
  el("sidebar").innerHTML = `
    <div class="brand">
      <span class="brand-mark" aria-hidden="true"><span class="brand-mark-tick"></span></span>
      <span class="brand-name"><strong>MedBook</strong><span>Điều phối lịch khám</span></span>
    </div>

    <section class="who">
      <span id="roleBadge" class="chip chip--role">${roleLabel(role)}</span>
      <h2 id="currentName">${escapeHtml(name)}</h2>
      <p id="currentUser" class="who-mail">${escapeHtml(email)}</p>
    </section>

    <nav id="nav" class="nav" aria-label="Điều hướng chính">
      ${navigation[role].map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}
    </nav>

    <div class="side-foot">
      <button id="themeToggle" class="btn btn--ghost btn--block" type="button" aria-pressed="false">
        <span class="theme-ico" aria-hidden="true"></span>
        <span id="themeLabel"></span>
      </button>
      <button id="logoutBtn" class="btn btn--quiet btn--block" type="button">Đăng xuất</button>
    </div>
  `;

  updateActiveLink();
  syncTheme();
  window.addEventListener("hashchange", updateActiveLink);
  el("themeToggle").addEventListener("click", toggleTheme);
  el("logoutBtn").addEventListener("click", onLogout);
}

// A cached document can be restored after signing out on another page.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  const pageUserId = state.user ? String(state.user.id) : null;
  if (localStorage.getItem("medbookUserId") === pageUserId) return;
  el("appShell").classList.add("hidden");
  location.reload();
});
