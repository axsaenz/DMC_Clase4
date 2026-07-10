const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const searchInput = document.getElementById("search-input");
const greetingTitle = document.getElementById("greeting-title");
const greetingSub = document.getElementById("greeting-sub");

let categories = [];
let allTasks = [];
let currentFilter = "all";
let currentSidebar = "all";
let searchQuery = "";

function updateGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    greetingTitle.textContent = "Good Morning";
    greetingSub.textContent = "Here is your executive summary.";
  } else if (hour < 18) {
    greetingTitle.textContent = "Good Afternoon";
    greetingSub.textContent = "Focus on what matters today.";
  } else {
    greetingTitle.textContent = "Good Evening";
    greetingSub.textContent = "Reviewing your end-of-day accomplishments.";
  }
}

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  allTasks = await res.json();
  renderStats(allTasks);
  renderFilteredTasks();
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function getFilteredTasks() {
  let tasks = allTasks;

  if (currentSidebar === "important") {
    tasks = tasks.filter((t) => t.priority === "high" && !t.completed);
  } else if (currentSidebar === "planned") {
    tasks = tasks.filter((t) => t.due_date && !t.completed);
  } else if (currentSidebar === "completed") {
    tasks = tasks.filter((t) => t.completed);
  }

  if (currentFilter === "focus") {
    tasks = tasks.filter((t) => !t.completed);
  } else if (currentFilter === "today") {
    const today = new Date().toISOString().split("T")[0];
    tasks = tasks.filter((t) => t.due_date === today || (!t.completed && !t.due_date));
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    tasks = tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.category_name && t.category_name.toLowerCase().includes(q))
    );
  }

  return tasks;
}

function renderFilteredTasks() {
  const tasks = getFilteredTasks();
  renderTasks(tasks);
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (tasks.length === 0) {
    list.innerHTML =
      '<div class="empty-state">No tasks found. Add one above!</div>';
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskRow(task));
  }
}

function formatDueDate(dateStr) {
  if (!dateStr) return null;
  const date = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);

  let dayLabel;
  if (dateOnly.getTime() === today.getTime()) {
    dayLabel = "Today";
  } else if (dateOnly.getTime() === tomorrow.getTime()) {
    dayLabel = "Tomorrow";
  } else if (dateOnly < today) {
    dayLabel = "Overdue";
  } else {
    dayLabel = date.toLocaleDateString("en-US", { weekday: "long" });
  }

  const dateLabel = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return { dayLabel, dateLabel, isOverdue: dateOnly < today };
}

function renderTaskRow(task) {
  const div = document.createElement("div");
  div.className = `task-row priority-${task.priority} ${task.completed ? "completed" : ""}`;

  const due = formatDueDate(task.due_date);
  const categoryBadge = task.category_name
    ? `<span class="badge badge-category" style="background:${task.category_color}20;color:${task.category_color}">${escapeHtml(task.category_name)}</span>`
    : "";

  const priorityBadge = task.priority === "high"
    ? '<span class="badge badge-priority-high">Urgent</span>'
    : task.priority === "medium"
    ? '<span class="badge badge-priority-medium">Medium</span>'
    : "";

  const checkIcon = task.completed
    ? '<span class="material-symbols-outlined" style="font-size:18px">check</span>'
    : "";

  const dueHtml = due
    ? `<div class="task-due">
        <p class="task-due-day ${due.isOverdue ? "overdue" : ""}">${due.dayLabel}</p>
        <p class="task-due-date">${due.dateLabel}</p>
      </div>`
    : "";

  const subtaskHtml =
    task.subtasks_total > 0 || task.subtasks.length > 0
      ? renderSubtaskSection(task)
      : "";

  div.innerHTML = `
    <div class="task-row-left">
      <div class="task-check ${task.completed ? "checked" : ""}" data-action="toggle" data-id="${task.id}">
        ${checkIcon}
      </div>
      <div class="task-info">
        <div class="task-title-row">
          <h3 class="task-title">${escapeHtml(task.title)}</h3>
          ${priorityBadge}
          ${categoryBadge}
        </div>
        ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ""}
        ${subtaskHtml}
      </div>
    </div>
    <div class="task-row-right">
      ${dueHtml}
      <div class="task-actions">
        <button class="task-action-btn delete" data-action="delete" data-id="${task.id}">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    </div>
  `;

  return div;
}

function renderSubtaskSection(task) {
  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : 0;

  const subtaskItems = task.subtasks
    .map(
      (s) => `
    <div class="subtask-item ${s.completed ? "completed" : ""}">
      <div class="subtask-check ${s.completed ? "checked" : ""}" data-action="toggle-subtask" data-task-id="${s.task_id}" data-subtask-id="${s.id}">
        ${s.completed ? '<span class="material-symbols-outlined" style="font-size:12px">check</span>' : ""}
      </div>
      <span>${escapeHtml(s.title)}</span>
      <button class="subtask-delete" data-action="delete-subtask" data-task-id="${s.task_id}" data-subtask-id="${s.id}">×</button>
    </div>
  `
    )
    .join("");

  return `
    <div class="subtask-section">
      ${task.subtasks_total > 0 ? `
        <div class="subtask-progress"><div class="subtask-progress-fill" style="width:${progressPct}%"></div></div>
        <div class="subtask-progress-label">${task.subtasks_done}/${task.subtasks_total} subtasks</div>
      ` : ""}
      <div class="subtask-list" data-task-id="${task.id}">
        ${subtaskItems}
      </div>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Add subtask..." data-role="subtask-input" />
        <button type="submit">+</button>
      </form>
    </div>
  `;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

const submitButton = document.getElementById("submit-btn");
const submitButtonDefaultHTML = submitButton.innerHTML;

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.innerHTML = "Adding...";

  try {
    await fetch(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        priority,
        due_date,
        category_id,
      }),
    });

    form.reset();
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.innerHTML = submitButtonDefaultHTML;
  }
});

list.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;

  const { action, id, taskId, subtaskId } = target.dataset;
  if (!action) return;

  e.preventDefault();

  if (action === "toggle") {
    const task = allTasks.find((t) => t.id == id);
    if (!task) return;
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !task.completed }),
    });
    await fetchTasks();
  }

  if (action === "delete") {
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "toggle-subtask") {
    const task = allTasks.find((t) => t.id == taskId);
    if (!task) return;
    const subtask = task.subtasks.find((s) => s.id == subtaskId);
    if (!subtask) return;
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !subtask.completed }),
    });
    await fetchTasks();
  }

  if (action === "delete-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "DELETE",
    });
    await fetchTasks();
  }
});

list.addEventListener("submit", async (e) => {
  if (!e.target.classList.contains("subtask-form")) return;
  e.preventDefault();

  const taskId = e.target.dataset.taskId;
  const input = e.target.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();

  if (!title) return;

  await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });

  await fetchTasks();
});

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim();
  renderFilteredTasks();
});

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".nav-link").forEach((l) => l.classList.remove("active"));
    link.classList.add("active");
    currentFilter = link.dataset.filter;
    renderFilteredTasks();
  });
});

document.querySelectorAll(".sidebar-link").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".sidebar-link").forEach((l) => l.classList.remove("active"));
    link.classList.add("active");
    currentSidebar = link.dataset.sidebar;
    renderFilteredTasks();
  });
});

updateGreeting();

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
