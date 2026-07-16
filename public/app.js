const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const taskSearch = document.getElementById("task-search");
const taskSummary = document.getElementById("task-summary");
const todayLabel = document.getElementById("today-label");
const toast = document.getElementById("toast");
const titleInput = document.getElementById("title");
const submitButton = form.querySelector('button[type="submit"]');
const submitLabel = submitButton.querySelector("span:last-child");

let categories = [];
let tasks = [];
let activeFilter = "all";
let searchTerm = "";
let toastTimer;

const emptyMessages = {
  all: "No tasks yet. Add your first priority to get started.",
  important: "No important tasks are waiting for your attention.",
  planned: "No planned tasks yet. Add a due date to schedule one.",
  today: "Nothing is due today. Enjoy the breathing room.",
  assigned: "No categorized tasks are assigned to this workspace yet.",
  completed: "Completed work will appear here.",
};

async function apiFetch(url, options) {
  const response = await fetch(url, options);

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body.error) message = body.error;
    } catch (error) {
      // Keep the status message when the server does not return JSON.
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

async function loadCategories() {
  categories = await apiFetch(CATEGORIES_URL);

  categorySelect.innerHTML =
    '<option value="">No category</option>' +
    categories
      .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  tasks = await apiFetch(TASKS_URL);
  renderStats(tasks);
  renderTasks(tasks);
}

function renderStats(allTasks) {
  const pending = allTasks.filter((task) => !task.completed).length;
  const done = allTasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function renderTasks(allTasks) {
  const visibleTasks = getVisibleTasks(allTasks);
  const filterName = activeFilter === "all" ? "all tasks" : activeFilter;

  if (searchTerm) {
    taskSummary.textContent = `${visibleTasks.length} result${visibleTasks.length === 1 ? "" : "s"} for “${searchTerm}”`;
  } else if (visibleTasks.length === 0) {
    taskSummary.textContent = `No ${filterName} to show right now.`;
  } else {
    taskSummary.textContent = `${visibleTasks.length} ${filterName} in your workspace.`;
  }

  list.innerHTML = "";

  if (visibleTasks.length === 0) {
    list.innerHTML = `<li class="empty-state">${escapeHtml(emptyMessages[activeFilter] || emptyMessages.all)}</li>`;
    return;
  }

  for (const task of visibleTasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function getVisibleTasks(allTasks) {
  return allTasks.filter((task) => {
    const matchesFilter =
      activeFilter === "all" ||
      (activeFilter === "important" && task.priority === "high" && !task.completed) ||
      (activeFilter === "planned" && Boolean(task.due_date)) ||
      (activeFilter === "today" && task.due_date === getDateValue(new Date())) ||
      (activeFilter === "assigned" && Boolean(task.category_id)) ||
      (activeFilter === "completed" && Boolean(task.completed));

    if (!matchesFilter) return false;
    if (!searchTerm) return true;

    const haystack = [task.title, task.description, task.category_name]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(searchTerm);
  });
}

function renderTaskItem(task) {
  const due = task.due_date ? formatDueDate(task.due_date) : null;
  const categoryBadge = task.category_name
    ? `<span class="badge" style="--tag-color:${safeColor(task.category_color)}">${escapeHtml(task.category_name)}</span>`
    : "";
  const priorityBadge =
    task.priority === "high"
      ? '<span class="priority-badge priority-high">Urgent</span>'
      : task.priority === "medium"
        ? '<span class="priority-badge priority-medium">Medium</span>'
        : "";
  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;
  const dueSoon = due && (due.relative === "Today" || due.relative === "Tomorrow" || due.relative === "Overdue");

  const li = document.createElement("li");
  li.className = `task-row priority-${task.priority} ${task.completed ? "completed" : ""}`;
  li.innerHTML = `
    <label class="task-check" title="${task.completed ? "Mark as pending" : "Mark as completed"}">
      <input type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${task.id}" aria-label="${task.completed ? "Mark as pending" : "Mark as completed"}: ${escapeHtml(task.title)}" />
      <span class="checkmark" aria-hidden="true"></span>
    </label>
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        ${priorityBadge}
        ${categoryBadge}
      </div>
      ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ""}
      ${due ? `<div class="task-meta ${dueSoon ? "is-urgent" : ""}"><span class="material-symbols-outlined" aria-hidden="true">schedule</span>${escapeHtml(due.relative === "Today" ? "Due today" : due.relative === "Tomorrow" ? "Due tomorrow" : due.relative === "Overdue" ? "Overdue" : `Due ${due.formatted}`)}</div>` : ""}
      ${progressPct !== null ? `
        <div class="progress-bar" aria-label="${task.subtasks_done} of ${task.subtasks_total} subtasks complete"><div class="progress-fill" style="width:${progressPct}%"></div></div>
        <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtasks</div>
      ` : ""}
      <ul class="subtask-list" data-task-id="${task.id}">
        ${task.subtasks.map(renderSubtaskItem).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Add subtask..." data-role="subtask-input" aria-label="Add subtask to ${escapeHtml(task.title)}" />
        <button type="submit" aria-label="Add subtask">+</button>
      </form>
    </div>
    <div class="task-side">
      ${due ? `<div class="task-date">${escapeHtml(due.relative)}<span>${escapeHtml(due.formatted)}</span></div>` : ""}
      <div class="task-actions">
        <button class="task-action-button" type="button" data-action="edit" data-id="${task.id}" aria-label="Edit ${escapeHtml(task.title)}" title="Edit task"><span class="material-symbols-outlined" aria-hidden="true">edit</span></button>
        <button class="task-action-button delete" type="button" data-action="delete" data-id="${task.id}" aria-label="Delete ${escapeHtml(task.title)}" title="Delete task"><span class="material-symbols-outlined" aria-hidden="true">delete</span></button>
      </div>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Toggle ${escapeHtml(subtask.title)}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Delete ${escapeHtml(subtask.title)}">×</button>
    </li>
  `;
}

function setFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.filter === filter);
  });
  renderTasks(tasks);
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function formatDueDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return {
    formatted: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    relative: getRelativeDate(date),
  };
}

function getRelativeDate(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const difference = Math.round((date - today) / 86400000);

  if (difference < 0) return "Overdue";
  if (difference === 0) return "Today";
  if (difference === 1) return "Tomorrow";
  return date.toLocaleDateString("en-US", { weekday: "long" });
}

function getDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value ?? "";
  return div.innerHTML;
}

function safeColor(value) {
  const color = String(value || "#5d5e63");
  return /^#[0-9a-f]{3,8}$/i.test(color) ? color : "#5d5e63";
}

function setTodayLabel() {
  todayLabel.textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date()).toUpperCase();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = titleInput.value.trim();
  if (!title) return;

  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitLabel.textContent = "Adding...";

  try {
    await apiFetch(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });

    form.reset();
    await fetchTasks();
    showToast("Task added to your workspace.");
  } catch (error) {
    showToast(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitLabel.textContent = "Add Task";
  }
});

list.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || !list.contains(target)) return;

  const { action, id, taskId, subtaskId } = target.dataset;

  try {
    if (action === "toggle") {
      await apiFetch(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: target.checked }),
      });
      await fetchTasks();
    }

    if (action === "edit") {
      const task = tasks.find((item) => String(item.id) === String(id));
      if (!task) return;
      const nextTitle = window.prompt("Update task title", task.title);
      if (!nextTitle || !nextTitle.trim() || nextTitle.trim() === task.title) return;
      await apiFetch(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle.trim() }),
      });
      await fetchTasks();
      showToast("Task updated.");
    }

    if (action === "delete") {
      await apiFetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
      await fetchTasks();
      showToast("Task deleted.");
    }

    if (action === "toggle-subtask") {
      await apiFetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: target.checked }),
      });
      await fetchTasks();
    }

    if (action === "delete-subtask") {
      await apiFetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
      await fetchTasks();
    }
  } catch (error) {
    showToast(error.message);
  }
});

list.addEventListener("submit", async (event) => {
  if (!event.target.classList.contains("subtask-form")) return;
  event.preventDefault();

  const taskId = event.target.dataset.taskId;
  const input = event.target.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();
  if (!title) return;

  try {
    await apiFetch(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    await fetchTasks();
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

document.querySelectorAll('[data-action="notice"]').forEach((button) => {
  button.addEventListener("click", () => showToast(button.dataset.message));
});

taskSearch.addEventListener("input", (event) => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderTasks(tasks);
});

document.getElementById("shortcut-hint").addEventListener("click", () => {
  titleInput.focus();
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    titleInput.focus();
  }
});

(async function init() {
  setTodayLabel();

  try {
    await loadCategories();
    await fetchTasks();
  } catch (error) {
    showToast(error.message);
  }
})();
