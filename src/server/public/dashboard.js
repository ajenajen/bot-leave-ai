/**
 * Gengar Leave Bot - Dashboard Script
 */

let leavesData = [];
let currentCalendarDate = new Date();
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

window.addEventListener("DOMContentLoaded", () => {
  fetchLeaves();
});

function copyToClipboard(elementId) {
  const text = document.getElementById(elementId).innerText;
  navigator.clipboard
    .writeText(text)
    .then(() => {
      showToast("Command copied to clipboard! 👾");
    })
    .catch((err) => {
      console.error("Could not copy text: ", err);
    });
}

function showToast(message) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerText = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("show");
  }, 50);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function saveApiBase() {
  const val = document.getElementById("api-base-input").value.trim();
  const cleaned = val.endsWith("/") ? val.slice(0, -1) : val;
  localStorage.setItem("gengar_api_base", cleaned);
  showToast("API base URL updated! Reloading... 🔄");
  setTimeout(() => fetchLeaves(), 1000);
}

async function fetchLeaves() {
  try {
    const defaultApi =
      "https://gengar-leave-bot-735469781921.asia-southeast1.run.app";
    const apiBase =
      localStorage.getItem("gengar_api_base") !== null
        ? localStorage.getItem("gengar_api_base")
        : defaultApi;

    document.getElementById("api-base-input").value = apiBase;

    const excelBtn = document.querySelector(".excel-btn");
    if (excelBtn) {
      excelBtn.href = `${apiBase || window.location.origin}/api/leaves/export`;
    }

    const response = await fetch(`${apiBase}/api/leaves`);
    if (!response.ok) throw new Error("Network response not ok");
    leavesData = await response.json();

    renderDashboard();
  } catch (err) {
    console.error("Error loading leaves:", err);
    document.getElementById("leaves-tbody").innerHTML = `
      <tr>
        <td colspan="7" class="error-cell">⚠️ Unable to fetch leaves. Please verify your API Link connection.</td>
      </tr>
    `;
    document.getElementById("today-container").innerHTML = `
      <div class="error-message">⚠️ Error loading data</div>
    `;
  }
}

function formatIsoDate(isoStr) {
  if (!isoStr) return "";
  const parts = isoStr.split("-");
  if (parts.length !== 3) return isoStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function calculateDays(start, end) {
  const s = new Date(start);
  const e = new Date(end);
  const diff = e.getTime() - s.getTime();
  if (diff < 0) return 0;
  return Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
}

function isLeaveActiveToday(startDateStr, endDateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(startDateStr);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDateStr);
  end.setHours(0, 0, 0, 0);

  return today.getTime() >= start.getTime() && today.getTime() <= end.getTime();
}

function isLeaveHasPassed(endDateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(endDateStr);
  end.setHours(0, 0, 0, 0);
  return today.getTime() > end.getTime();
}

function renderDashboard() {
  populateUserFilter();
  populateMonthFilter();
  renderTodayLeaves();
  filterLeaves();
  renderCalendar();
}

function populateUserFilter() {
  const userFilter = document.getElementById("user-filter");
  const currentValue = userFilter.value;

  const uniqueUsers = Array.from(
    new Set(leavesData.map((l) => l.displayName || l.username)),
  ).sort();

  userFilter.innerHTML = '<option value="ALL">All Team Members</option>';
  uniqueUsers.forEach((user) => {
    const opt = document.createElement("option");
    opt.value = user;
    opt.textContent = user;
    userFilter.appendChild(opt);
  });

  if (uniqueUsers.includes(currentValue)) {
    userFilter.value = currentValue;
  } else {
    userFilter.value = "ALL";
  }
}

function populateMonthFilter() {
  const monthFilter = document.getElementById("month-filter");
  const currentValue = monthFilter.value;

  const uniqueMonths = Array.from(
    new Set(
      leavesData.flatMap((leave) =>
        getLeaveMonthKeys(leave.startDate, leave.endDate),
      ),
    ),
  ).sort();

  monthFilter.innerHTML = '<option value="ALL">All Months</option>';

  uniqueMonths.forEach((monthKey) => {
    const option = document.createElement("option");
    option.value = monthKey;
    option.textContent = formatMonthKey(monthKey);
    monthFilter.appendChild(option);
  });

  if (
    currentValue &&
    (currentValue === "ALL" || uniqueMonths.includes(currentValue))
  ) {
    monthFilter.value = currentValue;
  } else {
    monthFilter.value = "ALL";
  }
}

function getLeaveMonthKeys(startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return [];
  }

  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  end.setDate(1);
  end.setHours(0, 0, 0, 0);

  const monthKeys = [];
  const cursor = new Date(start);

  while (cursor.getTime() <= end.getTime()) {
    monthKeys.push(
      `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`,
    );
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return monthKeys;
}

function formatMonthKey(monthKey) {
  const [year, month] = monthKey.split("-");
  const monthIndex = Number(month) - 1;

  if (!year || Number.isNaN(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return monthKey;
  }

  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

function leaveOverlapsMonth(startDateStr, endDateStr, monthKey) {
  if (monthKey === "ALL") {
    return true;
  }

  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) {
    return true;
  }

  const monthStart = new Date(year, month - 1, 1);
  monthStart.setHours(0, 0, 0, 0);

  const monthEnd = new Date(year, month, 0);
  monthEnd.setHours(23, 59, 59, 999);

  const leaveStart = new Date(startDateStr);
  leaveStart.setHours(0, 0, 0, 0);

  const leaveEnd = new Date(endDateStr);
  leaveEnd.setHours(23, 59, 59, 999);

  return leaveStart <= monthEnd && leaveEnd >= monthStart;
}

function renderTodayLeaves() {
  const todayContainer = document.getElementById("today-container");
  const activeLeaves = leavesData.filter((l) =>
    isLeaveActiveToday(l.startDate, l.endDate),
  );

  if (activeLeaves.length === 0) {
    todayContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">🎉</span>
        <p>Everyone is present today! No active leaves.</p>
      </div>
    `;
    return;
  }

  todayContainer.innerHTML = "";
  activeLeaves.forEach((leave) => {
    const leaveTypeClass = getLeaveTypeClass(leave.leaveType);
    const englishLeaveType = translateLeaveType(leave.leaveType);
    const durationText =
      leave.commandType === "/ลา"
        ? translatePeriod(leave.period)
        : `Continuous Leave (${calculateDays(leave.startDate, leave.endDate)} Days)`;

    const card = document.createElement("div");
    card.className = `today-leave-badge ${leaveTypeClass}`;
    card.innerHTML = `
      <div class="badge-header">
        <span class="badge-username">👾 ${escapeHTML(leave.displayName || leave.username)}</span>
        <span class="badge-type">${escapeHTML(englishLeaveType)}</span>
      </div>
      <div class="badge-body">
        <p class="badge-period">⏱️ ${escapeHTML(durationText)}</p>
        ${leave.reason ? `<p class="badge-reason">💬 "${escapeHTML(leave.reason)}"</p>` : ""}
      </div>
    `;
    todayContainer.appendChild(card);
  });
}

function renderTable(data) {
  const tbody = document.getElementById("leaves-tbody");
  if (data.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-cell">📭 No leave records found.</td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = "";
  data.forEach((l) => {
    const tr = document.createElement("tr");

    if (isLeaveActiveToday(l.startDate, l.endDate)) {
      tr.className = "row-active-today";
    }

    const leaveTypeClass = getLeaveTypeClass(l.leaveType);
    const englishLeaveType = translateLeaveType(l.leaveType);

    const dateRangeText =
      l.commandType === "/ลา"
        ? formatIsoDate(l.startDate)
        : `${formatIsoDate(l.startDate)} - ${formatIsoDate(l.endDate)}`;

    const durationText =
      l.commandType === "/ลา"
        ? translatePeriod(l.period)
        : `${calculateDays(l.startDate, l.endDate)} Days`;

    tr.innerHTML = `
      <td>
        <div class="table-user">
          <span class="user-avatar">👾</span>
          <div class="user-info">
            <span class="user-display-name">${escapeHTML(l.displayName || l.username)}</span>
            <span class="user-discord-tag">@${escapeHTML(l.username)}</span>
          </div>
        </div>
      </td>
      <td><span class="cmd-type-tag">${escapeHTML(l.commandType)}</span></td>
      <td class="date-cell">${escapeHTML(dateRangeText)}</td>
      <td>${escapeHTML(durationText)}</td>
      <td><span class="leave-type-pill ${leaveTypeClass}">${escapeHTML(englishLeaveType)}</span></td>
      <td class="reason-cell" title="${escapeHTML(l.reason || "-")}">${escapeHTML(l.reason || "-")}</td>
      <td style="text-align: center;">
        ${isLeaveHasPassed(l.endDate) ? `<button style="background: transparent; border: none; color: #9ca3af; cursor: not-allowed; font-size: 1.1rem; padding: 0.3rem 0.5rem; border-radius: 4px; opacity: 0.5;" title="Cannot delete past leaves" disabled>🗑️</button>` : `<button onclick="openDeleteModal('${l.id}')" style="background: transparent; border: none; color: #ef4444; cursor: pointer; font-size: 1.1rem; padding: 0.3rem 0.5rem; border-radius: 4px; transition: all 0.2s;" title="Delete leave" onmouseover="this.style.background='rgba(239,68,68,0.1)'" onmouseout="this.style.background='transparent'" ontouchstart="this.style.background='rgba(239,68,68,0.1)'" ontouchend="this.style.background='transparent'">🗑️</button>`}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function filterLeaves() {
  const searchVal = document.getElementById("search-input").value.toLowerCase();
  const typeFilter = document.getElementById("type-filter").value;
  const userFilter = document.getElementById("user-filter").value;
  const monthFilter = document.getElementById("month-filter").value;

  const filtered = leavesData.filter((l) => {
    const employeeName = l.displayName || l.username || "";
    const matchesUser = userFilter === "ALL" || employeeName === userFilter;
    const matchesType = typeFilter === "ALL" || l.leaveType === typeFilter;
    const matchesMonth = leaveOverlapsMonth(
      l.startDate,
      l.endDate,
      monthFilter,
    );

    const englishLeaveType = translateLeaveType(l.leaveType);
    const formattedStart = formatIsoDate(l.startDate);
    const formattedEnd = formatIsoDate(l.endDate);
    const dateRangeText =
      l.commandType === "/ลา"
        ? formattedStart
        : `${formattedStart} ${formattedEnd}`;
    const durationText =
      l.commandType === "/ลา"
        ? translatePeriod(l.period)
        : `${calculateDays(l.startDate, l.endDate)} Days`;

    const matchesSearch =
      !searchVal ||
      [
        employeeName,
        l.username,
        l.commandType,
        l.leaveType,
        englishLeaveType,
        dateRangeText,
        durationText,
        l.reason,
        formatMonthKey(`${l.startDate?.slice(0, 7) || ""}`),
      ].some((val) => (val || "").toLowerCase().includes(searchVal));

    return matchesUser && matchesType && matchesMonth && matchesSearch;
  });

  renderTable(filtered);
}

function renderCalendar() {
  const calendarContainer = document.getElementById("calendar-grid-container");
  const monthLabel = document.getElementById("calendar-month-label");

  const year = currentCalendarDate.getFullYear();
  const month = currentCalendarDate.getMonth();

  monthLabel.textContent = `${MONTH_NAMES[month]} ${year}`;

  calendarContainer.innerHTML = "";

  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  daysOfWeek.forEach((day) => {
    const dayHeader = document.createElement("div");
    dayHeader.className = "calendar-day-header";
    dayHeader.textContent = day;
    calendarContainer.appendChild(dayHeader);
  });

  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < firstDayIndex; i++) {
    const blankCell = document.createElement("div");
    blankCell.className = "calendar-day-cell blank-day";
    calendarContainer.appendChild(blankCell);
  }

  for (let day = 1; day <= totalDays; day++) {
    const dayCell = document.createElement("div");
    dayCell.className = "calendar-day-cell";

    const dateString = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    const today = new Date();
    if (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    ) {
      dayCell.classList.add("calendar-today");
    }

    const dayNum = document.createElement("div");
    dayNum.className = "calendar-day-number";
    dayNum.textContent = day;
    dayCell.appendChild(dayNum);

    const leavesOnThisDay = leavesData.filter((l) => {
      const start = new Date(l.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(l.endDate);
      end.setHours(0, 0, 0, 0);
      const current = new Date(dateString);
      current.setHours(0, 0, 0, 0);
      return current >= start && current <= end;
    });

    if (leavesOnThisDay.length > 0) {
      dayCell.classList.add("calendar-has-leave");

      const indicatorsContainer = document.createElement("div");
      indicatorsContainer.className = "calendar-leave-indicators";

      leavesOnThisDay.forEach((l) => {
        const ind = document.createElement("div");
        const leaveTypeClass = getLeaveTypeClass(l.leaveType);
        ind.className = `calendar-indicator-dot ${leaveTypeClass}`;

        const displayName = l.displayName || l.username || "";
        const shortName = displayName.split(" ")[0].substring(0, 8);
        ind.textContent = `${shortName} (${translateLeaveTypeShort(l.leaveType)})`;
        ind.title = `${displayName}: ${translateLeaveType(l.leaveType)} (${l.commandType === "/ลา" ? l.period : "Continuous"})`;

        indicatorsContainer.appendChild(ind);
      });
      dayCell.appendChild(indicatorsContainer);
    }

    calendarContainer.appendChild(dayCell);
  }
}

function prevMonth() {
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
  renderCalendar();
}

function nextMonth() {
  currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
  renderCalendar();
}

function getLeaveTypeClass(type) {
  switch (type) {
    case "ลาป่วย":
      return "type-sick";
    case "ลาพักร้อน":
      return "type-vacation";
    case "ลากิจ":
      return "type-personal";
    case "ลาอบรม":
      return "type-training";
    case "ลาอื่นๆ":
      return "type-other";
    default:
      return "";
  }
}

function translateLeaveType(type) {
  switch (type) {
    case "ลาป่วย":
      return "Sick Leave";
    case "ลาพักร้อน":
      return "Vacation";
    case "ลากิจ":
      return "Personal Leave";
    case "ลาอบรม":
      return "Training";
    case "ลาอื่นๆ":
      return "Other Leave";
    default:
      return type;
  }
}

function translateLeaveTypeShort(type) {
  switch (type) {
    case "ลาป่วย":
      return "Sick";
    case "ลาพักร้อน":
      return "Vac";
    case "ลากิจ":
      return "Pers";
    case "ลาอบรม":
      return "Train";
    case "ลาอื่นๆ":
      return "Other";
    default:
      return type;
  }
}

function translatePeriod(period) {
  switch ((type = period)) {
    case "เต็มวัน":
      return "Full Day";
    case "ครึ่งวันเช้า":
      return "Half Day (Morning)";
    case "ครึ่งวันหลัง":
      return "Half Day (Afternoon)";
    default:
      return period;
  }
}

function escapeHTML(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ====== DELETE FUNCTIONALITY ======
let pendingDeleteId = null;

function openDeleteModal(leaveId) {
  const leave = leavesData.find((l) => l.id === leaveId);
  if (!leave) {
    showToast("❌ Leave record not found");
    return;
  }

  if (isLeaveHasPassed(leave.endDate)) {
    showToast("❌ Cannot delete past leaves");
    return;
  }

  pendingDeleteId = leaveId;
  document.getElementById("delete-modal").style.display = "flex";
  document.getElementById("delete-password").value = "";
  document.getElementById("delete-password").focus();
}

function closeDeleteModal() {
  document.getElementById("delete-modal").style.display = "none";
  pendingDeleteId = null;
  document.getElementById("delete-password").value = "";
}

async function confirmDeleteLeave() {
  if (!pendingDeleteId) {
    showToast("❌ No leave ID selected");
    return;
  }

  const password = document.getElementById("delete-password").value;
  if (!password) {
    showToast("⚠️ Please enter the password");
    return;
  }

  try {
    const defaultApi =
      "https://gengar-leave-bot-735469781921.asia-southeast1.run.app";
    const apiBase = localStorage.getItem("gengar_api_base") || defaultApi;

    const response = await fetch(`${apiBase}/api/leaves/${pendingDeleteId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 401) {
        showToast("❌ Invalid password");
      } else if (response.status === 404) {
        showToast("❌ Leave record not found");
      } else {
        showToast(`❌ ${data.error || "Delete failed"}`);
      }
      return;
    }

    showToast("✅ Leave deleted successfully");
    closeDeleteModal();
    await fetchLeaves(); // Refresh dashboard
  } catch (err) {
    console.error("Error deleting leave:", err);
    showToast("❌ Error deleting leave");
  }
}
