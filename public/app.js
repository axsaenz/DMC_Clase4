const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const taskCount = document.getElementById("task-count");
const taskListTitle = document.getElementById("task-list-title");
const taskSearch = document.getElementById("task-search");
const focusSubtitle = document.getElementById("focus-subtitle");

const viewLabels = {
  all: "Todas las tareas",
  important: "Importantes",
  planned: "Planificadas",
  completed: "Completadas",
};

const priorityLabels = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
};

const priorityColors = {
  low: "#087b62",
  medium: "#a16c00",
  high: "#ba1a1a",
};

let categories = [];
let allTasks = [];
let activeView = "all";
let searchQuery = "";

async function api(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }

  return res.status === 204 ? null : res.json();
}

async function loadCategories() {
  categories = await api(CATEGORIES_URL);
  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  allTasks = await api(TASKS_URL);
  renderStats(allTasks);
  renderTasks(allTasks);
}

function renderStats(tasks) {
  const pending = tasks.filter((task) => !task.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function getVisibleTasks(tasks) {
  return tasks.filter((task) => {
    const matchesView =
      activeView === "all" ||
      (activeView === "important" && task.priority === "high") ||
      (activeView === "planned" && Boolean(task.due_date)) ||
      (activeView === "completed" && Boolean(task.completed));

    if (!matchesView) return false;
    if (!searchQuery) return true;

    const haystack = [task.title, task.description, task.category_name]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(searchQuery);
  });
}

function renderTasks(tasks) {
  const visibleTasks = getVisibleTasks(tasks);
  taskListTitle.textContent = viewLabels[activeView];
  taskCount.textContent = `${visibleTasks.length} tarea${visibleTasks.length === 1 ? "" : "s"}`;
  list.innerHTML = "";

  if (visibleTasks.length === 0) {
    const message = searchQuery
      ? "No encontramos tareas con esa búsqueda."
      : activeView === "all"
        ? "No hay tareas todavía. Agrega una para comenzar."
        : "No hay tareas en esta vista.";
    list.innerHTML = `<li class="empty-state">${message}</li>`;
    return;
  }

  for (const task of visibleTasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  const priority = task.priority || "medium";
  const dueDate = task.due_date ? formatDueDate(task.due_date) : "";
  const categoryBadge = task.category_name
    ? `<span class="badge" style="--badge-color:${escapeHtml(task.category_color || "#0058bc")}">${escapeHtml(task.category_name)}</span>`
    : "";
  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  li.className = `task-item priority-${priority} ${task.completed ? "completed" : ""}`;
  li.style.setProperty("--priority-color", priorityColors[priority] || priorityColors.medium);
  li.innerHTML = `
    <input class="task-check" type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${task.id}" aria-label="Marcar ${escapeHtml(task.title)} como ${task.completed ? "pendiente" : "completada"}" />
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        <span class="priority-chip priority-${priority}">${priorityLabels[priority] || priorityLabels.medium}</span>
        ${categoryBadge}
      </div>
      ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ""}
      <div class="task-meta-row">
        ${dueDate ? `<span class="task-meta is-due">Vence ${escapeHtml(dueDate)}</span>` : ""}
        ${progressPct !== null ? `
          <span class="progress-wrap">
            <span class="progress-bar"><span class="progress-fill" style="width:${progressPct}%"></span></span>
            <span class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</span>
          </span>
        ` : ""}
      </div>
      <ul class="subtask-list" data-task-id="${task.id}">
        ${task.subtasks.map(renderSubtaskItem).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea" />
        <button type="submit" aria-label="Agregar subtarea">+</button>
      </form>
    </div>
    <div class="task-actions">
      <button type="button" data-action="delete" data-id="${task.id}" aria-label="Eliminar ${escapeHtml(task.title)}" title="Eliminar">×</button>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Completar ${escapeHtml(subtask.title)}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea">×</button>
    </li>
  `;
}

function formatDueDate(value) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}

function setActiveView(view) {
  activeView = view;
  document.querySelectorAll(".sidebar-link").forEach((button) => {
    const isActive = button.dataset.view === view;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks(allTasks);
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.querySelector("span:last-child").textContent;

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.querySelector("span:last-child").textContent = "Agregando...";

  try {
    await api(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });

    form.reset();
    await fetchTasks();
  } catch (error) {
    console.error("Could not create task:", error);
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.querySelector("span:last-child").textContent = submitButtonDefaultText;
  }
});

document.querySelectorAll(".sidebar-link").forEach((button) => {
  button.addEventListener("click", () => setActiveView(button.dataset.view));
});

taskSearch.addEventListener("input", (event) => {
  searchQuery = event.target.value.trim().toLowerCase();
  renderTasks(allTasks);
});

list.addEventListener("click", async (event) => {
  const actionTarget = event.target.closest("[data-action]");
  if (!actionTarget || !list.contains(actionTarget)) return;

  const { action, id, taskId, subtaskId } = actionTarget.dataset;

  try {
    if (action === "toggle") {
      await api(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: actionTarget.checked }),
      });
      await fetchTasks();
    }

    if (action === "delete") {
      await api(`${TASKS_URL}/${id}`, { method: "DELETE" });
      await fetchTasks();
    }

    if (action === "toggle-subtask") {
      await api(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: actionTarget.checked }),
      });
      await fetchTasks();
    }

    if (action === "delete-subtask") {
      await api(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
      await fetchTasks();
    }
  } catch (error) {
    console.error("Could not update task:", error);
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
    await api(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    await fetchTasks();
  } catch (error) {
    console.error("Could not create subtask:", error);
  }
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    document.getElementById("title").focus();
  }
});

const hour = new Date().getHours();
focusSubtitle.textContent =
  hour < 12
    ? "Buenos días. Este es tu resumen ejecutivo."
    : hour < 18
      ? "Enfócate en lo que importa esta tarde."
      : "Revisa tus avances y cierra el día con claridad.";

(async function init() {
  try {
    await loadCategories();
    await fetchTasks();
  } catch (error) {
    console.error("Could not load the task workspace:", error);
    list.innerHTML = '<li class="empty-state">No se pudo cargar el workspace.</li>';
  }
})();
