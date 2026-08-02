const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const searchInput = document.getElementById("task-search");
const visibleTaskSummary = document.getElementById("visible-task-summary");
const viewButtons = [...document.querySelectorAll("[data-view]")];

let categories = [];
let latestTasks = [];
let activeView = "all";
let searchQuery = "";

const priorityLabels = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
};

const icons = {
  calendar: '<rect x="4" y="5.5" width="16" height="14" rx="2"></rect><path d="M8 3.5v4M16 3.5v4M4 10h16"></path>',
  check: '<path d="m5 12.5 4.2 4.2L19 7"></path>',
  close: '<path d="m7 7 10 10M17 7 7 17"></path>',
  inbox: '<rect x="4" y="5" width="16" height="14" rx="2"></rect><path d="M4 13h4l1.5 2h5L16 13h4"></path>',
  plus: '<circle cx="12" cy="12" r="8"></circle><path d="M12 8v8M8 12h8"></path>',
  delete: '<path d="M5 7h14M10 11v5M14 11v5M8 7l.7 12h6.6L16 7M9 7l1-3h4l1 3"></path>',
};

function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icons[name] || ""}</svg>`;
}

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((category) => `<option value="${escapeAttribute(category.id)}">${escapeHtml(category.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  const tasks = await res.json();
  latestTasks = tasks;
  renderStats(latestTasks);
  renderVisibleTasks();
}

function renderStats(tasks) {
  const pending = tasks.filter((task) => !task.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function renderVisibleTasks() {
  const visibleTasks = getVisibleTasks();
  renderTasks(visibleTasks);

  const total = latestTasks.length;
  const visible = visibleTasks.length;
  const countText = visible === 1 ? "tarea visible" : "tareas visibles";
  visibleTaskSummary.textContent = `${visible}${hasActiveProjection() ? ` de ${total}` : ""} ${countText}`;
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (tasks.length === 0) {
    const message = latestTasks.length === 0
      ? "No hay tareas todavía. ¡Agrega una!"
      : "No hay tareas que coincidan con esta vista.";
    list.innerHTML = `<li class="empty-state">${icon("inbox")}<p>${message}</p></li>`;
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  const priority = ["low", "medium", "high"].includes(task.priority) ? task.priority : "medium";
  const title = String(task.title || "");
  const taskId = escapeAttribute(task.id);
  const categoryBadge = task.category_name
    ? `<span class="badge category-badge" style="--category-color:${getSafeCategoryColor(task.category_color)}">${escapeHtml(task.category_name)}</span>`
    : "";
  const priorityBadge = `<span class="badge priority-badge priority-${priority}">${priorityLabels[priority]}</span>`;
  const dueDate = task.due_date
    ? `<span class="task-due ${task.completed ? "" : "has-due"}">${icon("calendar")}<span>Vence: ${escapeHtml(task.due_date)}</span></span>`
    : "";
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const totalSubtasks = Number(task.subtasks_total) || 0;
  const completedSubtasks = Number(task.subtasks_done) || 0;
  const progressPct = totalSubtasks > 0
    ? Math.min(100, Math.max(0, Math.round((completedSubtasks / totalSubtasks) * 100)))
    : null;
  const subtaskList = subtasks.length
    ? `
      <ul class="subtask-list" data-task-id="${taskId}" aria-label="Subtareas de ${escapeAttribute(title)}">
        ${subtasks.map((subtask) => renderSubtaskItem(subtask, task.id)).join("")}
      </ul>
    `
    : "";

  li.className = `task-item priority-${priority} ${task.completed ? "completed" : ""}`;
  li.innerHTML = `
    <label class="task-check">
      <input class="task-checkbox" type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${taskId}" aria-label="${escapeAttribute(task.completed ? `Marcar como pendiente: ${title}` : `Marcar como completada: ${title}`)}" />
    </label>
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(title)}</span>
        ${priorityBadge}
        ${categoryBadge}
      </div>
      ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ""}
      ${dueDate ? `<div class="task-meta">${dueDate}</div>` : ""}
      ${
        progressPct !== null
          ? `
        <div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPct}" aria-label="Progreso de subtareas">
          <div class="progress-fill" style="width:${progressPct}%"></div>
        </div>
        <div class="progress-label">${completedSubtasks}/${totalSubtasks} subtareas</div>
      `
          : ""
      }
      ${subtaskList}
      <form class="subtask-form" data-task-id="${taskId}" aria-label="Agregar subtarea a ${escapeAttribute(title)}">
        <label class="sr-only" for="subtask-${taskId}">Nueva subtarea</label>
        <input id="subtask-${taskId}" type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
        <button type="submit" aria-label="Agregar subtarea">${icon("plus")}</button>
      </form>
    </div>
    <div class="task-actions">
      <button class="icon-button delete" type="button" data-action="delete" data-id="${taskId}" aria-label="Eliminar tarea: ${escapeAttribute(title)}" title="Eliminar tarea">
        ${icon("delete")}
      </button>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask, taskId) {
  const subtaskTitle = String(subtask.title || "");
  const parentId = escapeAttribute(taskId);
  const subtaskId = escapeAttribute(subtask.id);

  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input class="subtask-checkbox" type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${parentId}" data-subtask-id="${subtaskId}" aria-label="${escapeAttribute(subtask.completed ? `Marcar como pendiente: ${subtaskTitle}` : `Marcar como completada: ${subtaskTitle}`)}" />
      <span>${escapeHtml(subtaskTitle)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${parentId}" data-subtask-id="${subtaskId}" aria-label="Eliminar subtarea: ${escapeAttribute(subtaskTitle)}" title="Eliminar subtarea">
        ${icon("close")}
      </button>
    </li>
  `;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function getSafeCategoryColor(color) {
  const value = String(color || "").trim();
  return /^#[0-9a-f]{3,8}$/i.test(value) ? value : "#6d7c8f";
}

function normalize(value) {
  return String(value || "").toLocaleLowerCase("es");
}

function getVisibleTasks() {
  const query = normalize(searchQuery.trim());

  return latestTasks.filter((task) => {
    const matchesSearch = !query || [task.title, task.description, task.category_name]
      .some((value) => normalize(value).includes(query));

    if (!matchesSearch) return false;
    if (activeView === "important") return task.priority === "high";
    if (activeView === "planned") return Boolean(task.due_date) && !task.completed;
    if (activeView === "completed") return Boolean(task.completed);
    return true;
  });
}

function hasActiveProjection() {
  return Boolean(searchQuery.trim()) || activeView !== "all";
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonLabel = submitButton.querySelector("span");
const submitButtonDefaultText = submitButtonLabel.textContent;

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButtonLabel.textContent = "Agregando...";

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
    submitButtonLabel.textContent = submitButtonDefaultText;
  }
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value;
  renderVisibleTasks();
});

viewButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeView = button.dataset.view;
    viewButtons.forEach((viewButton) => {
      viewButton.setAttribute("aria-pressed", String(viewButton === button));
    });
    renderVisibleTasks();
  });
});

list.addEventListener("click", async (event) => {
  const target = event.target instanceof Element ? event.target.closest("[data-action]") : null;
  if (!target || !list.contains(target)) return;

  const { action, id, taskId, subtaskId } = target.dataset;

  if (action === "toggle") {
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: target.checked }),
    });
    await fetchTasks();
    const refreshedToggle = [...list.querySelectorAll('[data-action="toggle"]')]
      .find((checkbox) => checkbox.dataset.id === id);
    const focusTarget = refreshedToggle || viewButtons.find((button) => button.dataset.view === activeView);
    if (focusTarget) focusTarget.focus();
  }

  if (action === "delete") {
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "toggle-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: target.checked }),
    });
    await fetchTasks();
  }

  if (action === "delete-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
    await fetchTasks();
  }
});

list.addEventListener("submit", async (event) => {
  if (!event.target.classList.contains("subtask-form")) return;
  event.preventDefault();

  const taskId = event.target.dataset.taskId;
  const input = event.target.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();

  if (!title) return;

  await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });

  await fetchTasks();
});

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
