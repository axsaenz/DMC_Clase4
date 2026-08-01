const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const titleInput = document.getElementById("title");
const searchInput = document.getElementById("task-search");
const searchForm = document.getElementById("search-form");
const viewStatus = document.getElementById("view-status");
const filterControls = document.querySelectorAll("[data-filter]");

let categories = [];
let currentTasks = [];
let activeFilter = "all";
let searchQuery = "";

const FILTER_LABELS = {
  all: "Todas",
  important: "Importantes",
  today: "Hoy",
  planned: "Planificadas",
  completed: "Completadas",
};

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
  currentTasks = await res.json();
  renderStats(currentTasks);
  renderTasks();
}

function renderStats(tasks) {
  const pending = tasks.filter((task) => !task.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
  statPending.parentElement.setAttribute(
    "aria-label",
    `${pending} tarea${pending === 1 ? " pendiente" : "s pendientes"}`,
  );
  statDone.parentElement.setAttribute(
    "aria-label",
    `${done} tarea${done === 1 ? " completada" : "s completadas"}`,
  );
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getVisibleTasks() {
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase();
  const today = getLocalDateString();

  return currentTasks.filter((task) => {
    const matchesFilter = {
      all: true,
      important: task.priority === "high",
      today: task.due_date === today,
      planned: !task.completed && Boolean(task.due_date),
      completed: Boolean(task.completed),
    }[activeFilter];

    if (!matchesFilter) return false;
    if (!normalizedQuery) return true;

    return [task.title, task.description, task.category_name]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase().includes(normalizedQuery));
  });
}

function renderTasks() {
  const tasks = getVisibleTasks();
  list.innerHTML = "";
  viewStatus.textContent = searchQuery.trim()
    ? `${FILTER_LABELS[activeFilter]} · búsqueda`
    : FILTER_LABELS[activeFilter];

  if (tasks.length === 0) {
    const message =
      currentTasks.length === 0
        ? "No hay tareas todavía. ¡Agrega una!"
        : "No hay tareas que coincidan con esta vista.";
    list.innerHTML = `<li class="empty-state">${message}</li>`;
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item priority-${escapeHtml(task.priority)} ${task.completed ? "completed" : ""}`;

  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const categoryBadge = task.category_name
    ? `<span class="badge" data-category-badge>${escapeHtml(task.category_name)}</span>`
    : "";
  const priorityLabel =
    task.priority === "high" ? "Alta" : task.priority === "low" ? "Baja" : "Media";
  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;
  const dueMarkup = task.due_date
    ? `<div class="task-due"><strong>${escapeHtml(task.completed ? "Completada" : "Fecha límite")}</strong><span>${escapeHtml(task.due_date)}</span></div>`
    : "";

  li.innerHTML = `
    <input class="task-check" type="checkbox" ${task.completed ? "checked" : ""}
      data-action="toggle" data-id="${task.id}"
      aria-label="${task.completed ? "Reabrir" : "Completar"} tarea: ${escapeHtml(task.title)}" />
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        <span class="priority-badge priority-${escapeHtml(task.priority)}">${priorityLabel}</span>
        ${categoryBadge}
      </div>
      ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ""}
      ${
        progressPct !== null
          ? `<div class="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPct}" aria-label="Progreso de subtareas: ${task.subtasks_done} de ${task.subtasks_total} completadas"><div class="progress-fill" style="width:${progressPct}%"></div></div>
             <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>`
          : ""
      }
      <ul class="subtask-list" data-task-id="${task.id}">
        ${subtasks.map(renderSubtaskItem).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <label class="sr-only" for="subtask-${task.id}">Nueva subtarea</label>
        <input id="subtask-${task.id}" type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
        <button type="submit" aria-label="Agregar subtarea">＋</button>
      </form>
    </div>
    <div class="task-side">
      ${dueMarkup}
      <div class="task-actions">
        <button type="button" data-action="delete" data-id="${task.id}" aria-label="Eliminar tarea: ${escapeHtml(task.title)}">
          <span class="delete-icon" aria-hidden="true">×</span>
        </button>
      </div>
    </div>
  `;

  const categoryBadgeElement = li.querySelector("[data-category-badge]");
  if (categoryBadgeElement) {
    categoryBadgeElement.style.backgroundColor = getSafeCategoryColor(task.category_color);
  }

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input class="subtask-check" type="checkbox" ${subtask.completed ? "checked" : ""}
        data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}"
        aria-label="${subtask.completed ? "Reabrir" : "Completar"} subtarea: ${escapeHtml(subtask.title)}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}"
        aria-label="Eliminar subtarea: ${escapeHtml(subtask.title)}">×</button>
    </li>
  `;
}

function getSafeCategoryColor(color) {
  return /^#[\da-f]{3,8}$/i.test(color || "") ? color : "#717786";
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

function setActiveFilter(filter) {
  activeFilter = filter;
  filterControls.forEach((control) => {
    const isActive = control.dataset.filter === filter;
    control.classList.toggle("is-active", isActive);
    control.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks();
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.querySelector("span:last-child").textContent;

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.querySelector("span:last-child").textContent = "Agregando...";

  try {
    await fetch(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: titleInput.value,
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
    submitButton.querySelector("span:last-child").textContent = submitButtonDefaultText;
  }
});

filterControls.forEach((control) => {
  control.addEventListener("click", () => setActiveFilter(control.dataset.filter));
});

searchInput.addEventListener("input", (event) => {
  searchQuery = event.target.value;
  renderTasks();
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderTasks();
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

document.addEventListener("keydown", (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "n") return;
  event.preventDefault();
  titleInput.scrollIntoView({ behavior: "smooth", block: "center" });
  titleInput.focus({ preventScroll: true });
});

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
