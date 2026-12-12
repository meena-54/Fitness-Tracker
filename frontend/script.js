
// ----------------------------------
// PULSEFIT - FITNESS TRACKER
// ----------------------------------

const $ = (id) => document.getElementById(id);
const API_BASE_URL = "http://127.0.0.1:8000/api";

let loggedInUsername = "";

const authCheck = (async function checkAuthentication() {
    try {
        const response = await fetch(
            "http://127.0.0.1:8000/api/session/",
            {
                credentials: "include"
            }
        );

        if (!response.ok) {
            window.location.replace("login.html");
            return false;
        }

        const data = await response.json();
        loggedInUsername = data.username;

        return true;

    } catch (error) {
        console.error("Authentication check failed:", error);
        window.location.replace("login.html");
        return false;
    }
})();

async function getCSRFToken() {
  const response = await fetch(`${API_BASE_URL}/csrf/`, {
    method: "GET",
    credentials: "include"
  });

  if (!response.ok) {
    throw new Error("Could not retrieve CSRF token.");
  }

  const token = document.cookie
    .split("; ")
    .find(row => row.startsWith("csrftoken="))
    ?.split("=")[1];

  if (!token) {
    throw new Error("CSRF token is missing.");
  }

  return token;
}

const STORAGE_KEY = "pulsefit_activities";
const PROFILE_KEY = "pulsefit_profile";

const GOALS = {
  steps: 10000,
  calories: 500,
  minutes: 60
};

const ACTIVITY_COLORS = {
  Walking: "#60A5FA",
  Running: "#FBBF24",
  Cycling: "#38BDF8",
  Gym: "#A78BFA",
  Yoga: "#86EFAC",
  Other: "#F472B6"
};

const ACTIVITY_ICONS = {
  Walking: "↗",
  Running: "➤",
  Cycling: "◉",
  Gym: "✦",
  Yoga: "◌",
  Other: "＋"
};

let activities = [];
let profile = loadProfile();
let editingId = null;
let chartRange = "week";
let donutChart = null;
let barChart = null;
let toastTimeout = null;

// ----------------------------------
// STORAGE
// ----------------------------------

async function loadActivities() {
  try {
    const response = await fetch(`${API_BASE_URL}/workouts/`, {
      method: "GET",
      credentials: "include"
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();

    return data.map(item => ({
      id: item.id,
      type: String(item.activity_type).charAt(0).toUpperCase() +
      String(item.activity_type).slice(1).toLowerCase(),
      date: item.workout_date,
      duration: item.duration,
      steps: item.steps,
      calories: item.calories
    }));

  } catch (error) {
    console.error("Could not load activities from API:", error);
    return [];
  }
}
async function saveActivities() {
  console.log("Workout data is now managed by Django.");
}

function loadProfile() {
  try {
    const saved = localStorage.getItem(PROFILE_KEY);
    return saved
      ? JSON.parse(saved)
      : { name: "Your Name", email: "" };
  } catch (error) {
    return { name: "Your Name", email: "" };
  }
}

function saveProfile() {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

// ----------------------------------
// HELPERS
// ----------------------------------

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
  if (!dateString) return "—";

  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function formatShortDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short"
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function getActivityClass(type) {
  return String(type).toLowerCase();
}

function getInitial(name) {
  return (name.trim()[0] || "U").toUpperCase();
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function getTodayActivities() {
  const today = localDateString();
  return activities.filter((activity) => activity.date === today);
}

function sumBy(items, property) {
  return items.reduce((total, item) => {
    return total + Number(item[property] || 0);
  }, 0);
}

function percentage(value, goal) {
  return Math.min(100, Math.round((value / goal) * 100));
}

// ----------------------------------
// PROFILE
// ----------------------------------

function renderProfile() {
  const name = loggedInUsername || "User";

  $("header-name").textContent = name;
  $("welcome-name").textContent = name;
  $("header-avatar").textContent = getInitial(name);

  $("profile-name").value = profile.name || "";
  $("profile-email").value = profile.email || "";
}

$("account-button").addEventListener("click", () => {
  $("account-menu").classList.toggle("hidden");
});

$("edit-profile-button").addEventListener("click", () => {
  $("account-menu").classList.add("hidden");
  $("profile-modal").classList.remove("hidden");
  $("profile-name").focus();
});

$("close-account-menu").addEventListener("click", () => {
  $("account-menu").classList.add("hidden");
});

function closeProfileModal() {
  $("profile-modal").classList.add("hidden");
}

$("close-profile").addEventListener("click", closeProfileModal);
$("cancel-profile").addEventListener("click", closeProfileModal);

$("profile-modal").addEventListener("click", (event) => {
  if (event.target === $("profile-modal")) {
    closeProfileModal();
  }
});





$("form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const type = $("type").value;
  const date = $("date").value;
  const duration = Number($("duration").value);
  const steps = Number($("steps").value || 0);
  const calories = Number($("calories").value || 0);

  if (!type || !date) {
    $("err").textContent = "Please select an activity and date.";
    return;
  }

  if (!Number.isFinite(duration) || duration < 1 || duration > 1440) {
    $("err").textContent = "Duration must be between 1 and 1440 minutes.";
    return;
  }

  if (!Number.isFinite(steps) || steps < 0 || steps > 60000) {
    $("err").textContent = "Steps must be between 0 and 60,000.";
    return;
  }

  if (!Number.isFinite(calories) || calories < 0 || calories > 5000) {
    $("err").textContent = "Calories must be between 0 and 5,000.";
    return;
  }

  const activityData = {
    activity_type: type.toLowerCase(),
    workout_date: date,
    duration,
    steps,
    calories
  };

  try {
    const csrfToken = await getCSRFToken();

    const url = editingId
      ? `${API_BASE_URL}/workouts/${editingId}/`
      : `${API_BASE_URL}/workouts/`;

    const response = await fetch(url, {
      method: editingId ? "PUT" : "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrfToken
      },
      body: JSON.stringify(activityData)
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Server error ${response.status}: ${error}`);
    }

    activities = await loadActivities();

    showToast(
      editingId
        ? "Workout updated successfully."
        : "Workout saved successfully."
    );

    resetForm();
    renderAll();

  } catch (error) {
    console.error("Workout save failed:", error);
    $("err").textContent = error.message;
    showToast("Could not save workout.");
  }
});

// ----------------------------------
// DATE AND HEADER
// ----------------------------------

function renderDate() {
  const today = new Date();

  $("header-date").textContent = today.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short"
  });

  $("today-label").textContent = today.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
}

// ----------------------------------
// TODAY'S OVERVIEW
// ----------------------------------

function renderToday() {
  const todayActivities = getTodayActivities();

  const steps = sumBy(todayActivities, "steps");
  const calories = sumBy(todayActivities, "calories");
  const minutes = sumBy(todayActivities, "duration");

  $("t-steps").textContent = steps.toLocaleString("en-IN");
  $("v-cal").textContent = calories.toLocaleString("en-IN");
  $("v-time").textContent = minutes;

  const stepsPercent = percentage(steps, GOALS.steps);
  const caloriesPercent = percentage(calories, GOALS.calories);
  const timePercent = percentage(minutes, GOALS.minutes);

  $("p-steps").style.width = `${stepsPercent}%`;
  $("p-cal").style.width = `${caloriesPercent}%`;
  $("p-time").style.width = `${timePercent}%`;

  $("steps-foot").textContent =
    `${stepsPercent}% of ${GOALS.steps.toLocaleString("en-IN")} steps`;

  $("cal-foot").textContent =
    `${caloriesPercent}% of ${GOALS.calories} kcal`;

  $("time-foot").textContent =
    `${timePercent}% of ${GOALS.minutes} minutes`;

  $("today-workouts").textContent = todayActivities.length;
  $("today-duration").textContent = `${minutes} min`;
  $("today-calories").textContent = `${calories} kcal`;
  $("today-steps").textContent = steps.toLocaleString("en-IN");

  $("goal-steps").style.width = `${stepsPercent}%`;
  $("goal-cal").style.width = `${caloriesPercent}%`;
  $("goal-time").style.width = `${timePercent}%`;

  $("goal-steps-label").textContent = `${stepsPercent}%`;
  $("goal-cal-label").textContent = `${caloriesPercent}%`;
  $("goal-time-label").textContent = `${timePercent}%`;

  renderStreak();
}

// ----------------------------------
// WORKOUT STREAK
// ----------------------------------

function renderStreak() {
  const workoutDates = [...new Set(
    activities.map((activity) => activity.date)
  )].sort((a, b) => b.localeCompare(a));

  let streak = 0;
  const date = new Date();
  const today = localDateString(date);

  // If no workout has been logged today, allow the streak
  // to continue from yesterday.
  if (!workoutDates.includes(today)) {
    date.setDate(date.getDate() - 1);
  }

  while (workoutDates.includes(localDateString(date))) {
    streak++;
    date.setDate(date.getDate() - 1);
  }

  $("streak").textContent = streak;

  if (streak === 0) {
    $("streak-note").textContent =
      "Log an activity to begin your streak.";
  } else if (streak === 1) {
    $("streak-note").textContent =
      "A great start. Keep building your routine!";
  } else {
    $("streak-note").textContent =
      `${streak} consecutive days of activity. Keep it going!`;
  }
}

// ----------------------------------
// ACTIVITY HISTORY
// ----------------------------------

function getFilteredActivities() {
  const search = $("q").value.trim().toLowerCase();
  const historySearch = $("history-search").value.trim().toLowerCase();
  const dateFilter = $("fdate").value;

  return [...activities]
    .filter((activity) => {
      const matchesSearch =
        activity.type.toLowerCase().includes(search) &&
        activity.type.toLowerCase().includes(historySearch);

      const matchesDate =
        !dateFilter || activity.date === dateFilter;

      return matchesSearch && matchesDate;
    })
    .sort((a, b) => {
      return b.date.localeCompare(a.date) ||
        Number(b.id) - Number(a.id);
    });
}

function renderTable() {
  const filtered = getFilteredActivities();

  $("rows").innerHTML = "";
  $("activity-count").textContent =
    `${filtered.length} ${filtered.length === 1 ? "activity" : "activities"}`;

  $("empty").classList.toggle("hidden", filtered.length > 0);

  filtered.forEach((activity) => {
    const row = document.createElement("tr");
    const safeType = escapeHTML(activity.type);
    const activityClass = getActivityClass(activity.type);
    const icon = ACTIVITY_ICONS[activity.type] || "＋";

    row.innerHTML = `
      <td>
        <div class="activity-cell">
          <div class="activity-symbol ${activityClass}">${icon}</div>
          <span>${safeType}</span>
        </div>
      </td>
      <td>${formatDate(activity.date)}</td>
      <td>${Number(activity.duration)} min</td>
      <td>${Number(activity.steps).toLocaleString("en-IN")}</td>
      <td>${Number(activity.calories).toLocaleString("en-IN")} kcal</td>
      <td>
        <div class="action-buttons">
          <button class="action-button" data-action="edit" data-id="${activity.id}">
            Edit
          </button>
          <button class="action-button delete" data-action="delete" data-id="${activity.id}">
            Delete
          </button>
        </div>
      </td>
    `;

    $("rows").appendChild(row);
  });
}

$("rows").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = Number(button.dataset.id);

  if (button.dataset.action === "edit") {
    startEdit(id);
  }

  if (button.dataset.action === "delete") {
    removeActivity(id);
  }
});

// ----------------------------------
// RECENT WORKOUTS
// ----------------------------------

function renderRecent() {
  const recent = [...activities]
    .sort((a, b) => b.date.localeCompare(a.date) ||
      Number(b.id) - Number(a.id))
    .slice(0, 4);

  if (recent.length === 0) {
    $("recent-list").innerHTML = `
      <div class="recent-empty">
        No workouts yet. Your recent activities will appear here.
      </div>
    `;
    return;
  }

  $("recent-list").innerHTML = recent.map((activity) => {
    const type = escapeHTML(activity.type);
    const activityClass = getActivityClass(activity.type);
    const icon = ACTIVITY_ICONS[activity.type] || "＋";

    return `
      <div class="recent-item">
        <div class="activity-symbol ${activityClass}">${icon}</div>
        <div class="recent-details">
          <strong>${type}</strong>
          <span>${formatDate(activity.date)}</span>
        </div>
        <span class="recent-duration">${Number(activity.duration)} min</span>
      </div>
    `;
  }).join("");
}

// ----------------------------------
// CHART DATA
// ----------------------------------

function getDateOffset(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return localDateString(date);
}

function getChartActivities() {
  if (chartRange === "week") {
    const start = getDateOffset(6);
    return activities.filter((item) => item.date >= start);
  }

  const date = new Date();
  date.setDate(1);
  const start = localDateString(date);

  return activities.filter((item) => item.date >= start);
}

function getDailyChartData() {
  const labels = [];
  const values = [];

  if (chartRange === "week") {
    for (let i = 6; i >= 0; i--) {
      const dateString = getDateOffset(i);
      const date = new Date(`${dateString}T00:00:00`);

      labels.push(date.toLocaleDateString("en-IN", {
        weekday: "short"
      }));

      const dayActivities = activities.filter(
        (item) => item.date === dateString
      );

      values.push(sumBy(dayActivities, "duration"));
    }
  } else {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateString = localDateString(date);

      labels.push(String(day));

      const dayActivities = activities.filter(
        (item) => item.date === dateString
      );

      values.push(sumBy(dayActivities, "duration"));
    }
  }

  return { labels, values };
}

// ----------------------------------
// CHART RENDERING
// ----------------------------------

function renderCharts() {
  if (typeof Chart === "undefined") {
    console.warn("Chart.js could not be loaded.");
    return;
  }

  const chartActivities = getChartActivities();

  Chart.defaults.color = "#94A3B8";
  Chart.defaults.font.family = "Inter";
  Chart.defaults.font.size = 10;

  const categoryCounts = Object.keys(ACTIVITY_COLORS).map((type) => {
    return chartActivities.filter(
      (activity) => activity.type === type
    ).length;
  });

  const total = categoryCounts.reduce((sum, value) => sum + value, 0);
  $("donut-total").textContent = total;

  $("donut-legend").innerHTML = Object.keys(ACTIVITY_COLORS)
    .map((type, index) => {
      if (!categoryCounts[index]) return "";

      return `
        <div class="legend-item">
          <span class="legend-dot" style="background:${ACTIVITY_COLORS[type]}"></span>
          ${type} (${categoryCounts[index]})
        </div>
      `;
    }).join("");

  if (donutChart) {
    donutChart.destroy();
  }

  donutChart = new Chart($("donut"), {
    type: "doughnut",
    data: {
      labels: Object.keys(ACTIVITY_COLORS),
      datasets: [{
        data: categoryCounts,
        backgroundColor: Object.values(ACTIVITY_COLORS),
        borderColor: "#111827",
        borderWidth: 4,
        hoverOffset: 5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "76%",
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#17243A",
          padding: 10,
          titleColor: "#F1F5F9",
          bodyColor: "#CBD5E1"
        }
      }
    }
  });

  const dailyData = getDailyChartData();

  $("range-hint").textContent =
    chartRange === "week" ? "Your last 7 days" : "This month's activity";

  if (barChart) {
    barChart.destroy();
  }

  barChart = new Chart($("bars"), {
    type: "bar",
    data: {
      labels: dailyData.labels,
      datasets: [{
        label: "Active minutes",
        data: dailyData.values,
        backgroundColor: "#3B82F6",
        hoverBackgroundColor: "#60A5FA",
        borderRadius: 5,
        maxBarThickness: chartRange === "week" ? 25 : 13
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#17243A",
          padding: 10,
          callbacks: {
            label: (context) => `${context.raw} active minutes`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            maxRotation: 0,
            autoSkip: chartRange === "month",
            maxTicksLimit: chartRange === "week" ? 7 : 10
          },
          border: { display: false }
        },
        y: {
          beginAtZero: true,
          grid: { color: "#263449" },
          ticks: { precision: 0 },
          border: { display: false }
        }
      }
    }
  });
}

// ----------------------------------
// ADD AND EDIT ACTIVITY
// ----------------------------------

function resetForm() {
  editingId = null;
  $("form").reset();
  $("date").value = localDateString();
  $("form-title").textContent = "Log a new activity";
  $("submit").textContent = "Save activity";
  $("cancel").classList.add("hidden");
  $("err").textContent = "";
}



function startEdit(id) {
  const activity = activities.find(
    (item) => Number(item.id) === Number(id)
  );

  if (!activity) return;

  editingId = Number(id);

  $("type").value = activity.type;
  $("date").value = activity.date;
  $("duration").value = activity.duration;
  $("steps").value = activity.steps;
  $("calories").value = activity.calories;

  $("form-title").textContent = "Edit your activity";
  $("submit").textContent = "Update activity";
  $("cancel").classList.remove("hidden");
  $("err").textContent = "";

  $("log").scrollIntoView({ behavior: "smooth" });
}

$("cancel").addEventListener("click", resetForm);

// ----------------------------------
// DELETE ACTIVITY
// ----------------------------------


async function removeActivity(id) {
  const activity = activities.find(
    (item) => Number(item.id) === Number(id)
  );

  if (!activity) return;

  const confirmed = window.confirm(
    `Delete your ${activity.type} activity from ${formatDate(activity.date)}?`
  );

  if (!confirmed) return;

  try {
    const csrfToken = await getCSRFToken();

    const response = await fetch(
      `${API_BASE_URL}/workouts/${id}/`,
      {
        method: "DELETE",
        credentials: "include",
        headers: {
          "X-CSRFToken": csrfToken
        }
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Server error ${response.status}: ${error}`);
    }

    activities = await loadActivities();

    if (Number(editingId) === Number(id)) {
      resetForm();
    }

    renderAll();
    showToast("Activity deleted successfully.");

  } catch (error) {
    console.error("Workout delete failed:", error);
    showToast("Could not delete workout.");
  }
}

// ----------------------------------
// SEARCH AND FILTERS
// ----------------------------------

$("q").addEventListener("input", renderTable);
$("history-search").addEventListener("input", renderTable);
$("fdate").addEventListener("change", renderTable);

$("clear").addEventListener("click", () => {
  $("q").value = "";
  $("history-search").value = "";
  $("fdate").value = "";
  renderTable();
  showToast("Filters cleared.");
});

// ----------------------------------
// CHART RANGE
// ----------------------------------

document.querySelectorAll(".range-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".range-button").forEach((item) => {
      item.classList.remove("active");
    });

    button.classList.add("active");
    chartRange = button.dataset.range;
    renderCharts();
  });
});

// ----------------------------------
// NAVIGATION
// ----------------------------------

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((item) => {
      item.classList.remove("active");
    });

    link.classList.add("active");
  });
});

// ----------------------------------
// MAIN RENDER FUNCTION
// ----------------------------------

function renderAll() {
  renderToday();
  renderTable();
  renderRecent();
  renderCharts();
}

// ----------------------------------
// INITIALIZE APP
// ----------------------------------

async function initializeApp() {
  renderDate();
  renderProfile();

  $("date").value = localDateString();

  activities = await loadActivities();

  renderAll();
}

authCheck.then((isAuthenticated) => {
    if (isAuthenticated) {
        initializeApp();
    }
});
async function logoutUser() {
    try {
        const csrfToken = await getCSRFToken();

        const response = await fetch(
            "http://127.0.0.1:8000/api/logout/",
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "X-CSRFToken": csrfToken
                }
            }
        );

        if (!response.ok) {
            throw new Error("Logout failed.");
        }

        window.location.href = "login.html";

    } catch (error) {
        console.error("Logout error:", error);
        alert("Unable to logout. Please try again.");
    }
}
const logoutButton = document.getElementById("logout-button");

if (logoutButton) {
    logoutButton.addEventListener("click", logoutUser);
}