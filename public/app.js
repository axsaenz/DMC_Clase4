const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const resultCount = document.getElementById("result-count");
const searchInput = document.getElementById("task-search");
const filterButtons = document.querySelectorAll("[data-filter]");
const submitButton = form.querySelector('button[type="submit"]');
const submitLabel = submitButton.querySelector("span");

let categories = [];
let tasks = [];
let activeFilter = "all";
let searchQuery = "";

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  tasks = await res.json();
  renderStats();
  renderTasks();
}

function renderStats() {
  const pending = tasks.filter((task) => !task.completed).length;
  statPending.textContent = pending;
  statDone.textContent = tasks.length - pending;
}

function renderTasks() {
  const visibleTasks = getVisibleTasks();
  list.innerHTML = "";
  resultCount.textContent = `${visibleTasks.length} ${visibleTasks.length === 1 ? "tarea" : "tareas"}`;

  if (visibleTasks.length === 0) {
    const filtered = activeFilter !== "all" || searchQuery;
    list.innerHTML = filtered
      ? '<li class="empty-state"><strong>Sin coincidencias</strong>Prueba con otra búsqueda o cambia el filtro.</li>'
      : '<li class="empty-state"><strong>Tu agenda está despejada</strong>Agrega una tarea para comenzar.</li>';
    return;
  }

  for (const task of visibleTasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function getVisibleTasks() {
  const today = getLocalDateString();
  const normalizedQuery = searchQuery.toLocaleLowerCase("es");

  return tasks.filter((task) => {
    const matchesFilter = {
      all: true,
      today: task.due_date === today,
      important: task.priority === "high" && !task.completed,
      planned: Boolean(task.due_date) && !task.completed,
      completed: Boolean(task.completed),
    }[activeFilter];

    const searchableText = [task.title, task.description, task.category_name]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("es");

    return matchesFilter && searchableText.includes(normalizedQuery);
  });
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  const priority = ["low", "medium", "high"].includes(task.priority) ? task.priority : "medium";
  li.className = `task-item priority-${priority} ${task.completed ? "completed" : ""}`;

  const categoryBadge = task.category_name
    ? `<span class="badge" style="background-color:${normalizeColor(task.category_color)}">${escapeHtml(task.category_name)}</span>`
    : "";
  const priorityLabels = { high: "Urgente", medium: "Media", low: "Baja" };
  const priorityBadge = `<span class="priority-badge ${priority}">${priorityLabels[priority]}</span>`;
  const dueDate = formatDueDate(task.due_date);
  const subtasks = task.subtasks || [];
  const progressPct = task.subtasks_total > 0
    ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
    : null;

  li.innerHTML = `
    <input class="task-check" type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${task.id}" aria-label="Marcar ${escapeHtml(task.title)} como ${task.completed ? "pendiente" : "completada"}" />
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        ${priorityBadge}
        ${categoryBadge}
      </div>
      ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
      ${progressPct !== null ? `
        <div class="progress-wrap">
          <div class="progress-bar" aria-hidden="true"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <span class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</span>
        </div>
      ` : ""}
      <ul class="subtask-list" data-task-id="${task.id}">
        ${subtasks.map(renderSubtaskItem).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea para ${escapeHtml(task.title)}" />
        <button type="submit" aria-label="Agregar subtarea">+</button>
      </form>
    </div>
    <div class="task-due">
      <strong>${dueDate.label}</strong>
      <span>${dueDate.detail}</span>
    </div>
    <div class="task-actions">
      <button class="delete" type="button" data-action="delete" data-id="${task.id}" aria-label="Eliminar ${escapeHtml(task.title)}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"></path></svg>
      </button>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Marcar subtarea ${escapeHtml(subtask.title)}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea ${escapeHtml(subtask.title)}">×</button>
    </li>
  `;
}

function formatDueDate(date) {
  if (!date) return { label: "Sin fecha", detail: "" };

  const parsedDate = new Date(`${date}T12:00:00`);
  const today = getLocalDateString();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);

  let label = new Intl.DateTimeFormat("es", { weekday: "short" }).format(parsedDate);
  if (date === today) label = "Hoy";
  if (date === getLocalDateString(tomorrowDate)) label = "Mañana";

  return {
    label: label.charAt(0).toUpperCase() + label.slice(1),
    detail: new Intl.DateTimeFormat("es", { day: "numeric", month: "short" }).format(parsedDate),
  };
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}

function normalizeColor(value) {
  const color = String(value || "");
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color)
    ? color
    : "#5d5e63";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitLabel.textContent = "Agregando...";

  try {
    const res = await fetch(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });

    if (!res.ok) throw new Error("No se pudo crear la tarea");
    form.reset();
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitLabel.textContent = "Agregar";
  }
});

list.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;

  const { action, id, taskId, subtaskId } = control.dataset;

  if (action === "toggle") {
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: control.checked }),
    });
    await fetchTasks();
  }

  if (action === "delete") {
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "toggle-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: control.checked }),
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

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    for (const candidate of filterButtons) {
      const isActive = candidate.dataset.filter === activeFilter;
      candidate.classList.toggle("is-active", isActive);
      candidate.setAttribute("aria-pressed", String(isActive));
    }
    renderTasks();
  });
}

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value.trim();
  renderTasks();
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "n") {
    event.preventDefault();
    const titleInput = document.getElementById("title");
    titleInput.focus();
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }
});

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
