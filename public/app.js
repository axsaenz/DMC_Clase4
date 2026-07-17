const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const searchInput = document.getElementById("search");
const filterButtons = document.querySelectorAll("[data-filter]");
const errorBanner = document.getElementById("error-banner");

let categories = [];
let allTasks = [];
let currentFilter = "all";
let currentSearch = "";

function showError(message) {
  if (!errorBanner) return;
  errorBanner.textContent = message;
  errorBanner.hidden = false;
}

function hideError() {
  if (!errorBanner) return;
  errorBanner.hidden = true;
}

async function safeFetch(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Error ${res.status}`);
  }
  return res;
}

async function loadCategories() {
  const res = await safeFetch(CATEGORIES_URL);
  categories = await res.json();

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  const res = await safeFetch(TASKS_URL);
  const tasks = await res.json();
  allTasks = tasks;
  renderStats(tasks);
  renderFilteredTasks();
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function getFilteredTasks() {
  let tasks = allTasks;

  if (currentFilter === "important") {
    tasks = tasks.filter((t) => t.priority === "high");
  } else if (currentFilter === "planned") {
    tasks = tasks.filter((t) => t.due_date && !t.completed);
  } else if (currentFilter === "today") {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    tasks = tasks.filter((t) => t.due_date === today);
  } else if (currentFilter === "completed") {
    tasks = tasks.filter((t) => t.completed);
  }

  const query = currentSearch.trim().toLowerCase();
  if (query) {
    tasks = tasks.filter(
      (t) =>
        (t.title && t.title.toLowerCase().includes(query)) ||
        (t.description && t.description.toLowerCase().includes(query))
    );
  }

  return tasks;
}

function renderFilteredTasks() {
  renderTasks(getFilteredTasks());
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (allTasks.length === 0) {
    list.innerHTML =
      '<li class="empty-state">No hay tareas todavía. ¡Agrega una!</li>';
    return;
  }

  if (tasks.length === 0) {
    list.innerHTML =
      '<li class="empty-state">No se encontraron tareas con los filtros actuales.</li>';
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function formatDueDate(dateStr) {
  const date = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = date.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  let label;
  if (diffDays === 0) label = "Hoy";
  else if (diffDays === 1) label = "Mañana";
  else if (diffDays === -1) label = "Ayer";
  else {
    label = date.toLocaleDateString("es-ES", { weekday: "long" });
    label = label.charAt(0).toUpperCase() + label.slice(1);
  }

  const dateFormatted = date.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });

  return { label, dateFormatted, isOverdue: diffDays < 0 };
}

function priorityLabel(priority) {
  switch (priority) {
    case "high":
      return "Alta";
    case "medium":
      return "Media";
    case "low":
      return "Baja";
    default:
      return "Media";
  }
}

function renderTaskItem(task) {
  const safePriority = normalizePriority(task.priority);
  const safeColor = normalizeHexColor(task.category_color);

  const li = document.createElement("li");
  li.className = `task-item priority-${safePriority} ${task.completed ? "completed" : ""}`;

  const due = task.due_date ? formatDueDate(task.due_date) : null;
  const categoryBadge = task.category_name
    ? `<span class="badge category-badge" style="background:${safeColor};color:#fff">${escapeHtml(task.category_name)}</span>`
    : "";

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  const toggleLabel = task.completed
    ? "Marcar como pendiente"
    : "Marcar como completada";

  li.innerHTML = `
    <label class="task-toggle" aria-label="${toggleLabel}">
      <input type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${task.id}" />
      <span class="toggle-visual" aria-hidden="true"></span>
    </label>
    <div class="task-content">
      <div class="task-title-row">
        <h3 class="task-title">${escapeHtml(task.title)}</h3>
        <div class="task-badges">
          <span class="badge priority-badge ${safePriority}">${escapeHtml(priorityLabel(safePriority))}</span>
          ${categoryBadge}
        </div>
      </div>
      ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
      ${
        due
          ? `<div class="task-meta ${due.isOverdue ? "urgent" : ""}">${escapeHtml(due.label)} · ${escapeHtml(due.dateFormatted)}</div>`
          : ""
      }
      ${
        progressPct !== null
          ? `
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
        <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
      `
          : ""
      }
      <ul class="subtask-list" data-task-id="${task.id}">
        ${task.subtasks.map(renderSubtaskItem).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Agregar subtarea" />
        <button type="submit" aria-label="Agregar subtarea">+</button>
      </form>
    </div>
    <div class="task-actions">
      <button class="delete" data-action="delete" data-id="${task.id}" aria-label="Eliminar tarea">
        <span class="icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
        </span>
      </button>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="${subtask.completed ? "Marcar como pendiente" : "Marcar como completada"}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea">×</button>
    </li>
  `;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function normalizeHexColor(color) {
  const fallback = "#6b7280";
  if (typeof color !== "string") return fallback;
  const normalized = color.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(normalized)) return normalized;
  return fallback;
}

function normalizePriority(priority) {
  return new Set(["low", "medium", "high"]).has(priority) ? priority : "medium";
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.innerHTML;

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.innerHTML = `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></span><span>Agregando...</span>`;

  try {
    await safeFetch(TASKS_URL, {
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
    hideError();
    await fetchTasks();
  } catch (err) {
    showError("No se pudo agregar la tarea. Inténtalo de nuevo.");
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.innerHTML = submitButtonDefaultText;
  }
});

list.addEventListener("click", async (e) => {
  const actionEl = e.target.closest("[data-action]");
  if (!actionEl || !list.contains(actionEl)) return;
  const { action, id, taskId, subtaskId } = actionEl.dataset;
  if (!action) return;

  if (action === "toggle") {
    const task = allTasks.find((t) => String(t.id) === id);
    const newCompleted = task ? !task.completed : true;
    try {
      await safeFetch(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: newCompleted }),
      });
      hideError();
      await fetchTasks();
    } catch (err) {
      showError("No se pudo actualizar la tarea.");
    }
  }

  if (action === "delete") {
    try {
      await safeFetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
      hideError();
      await fetchTasks();
    } catch (err) {
      showError("No se pudo eliminar la tarea.");
    }
  }

  if (action === "toggle-subtask") {
    const task = allTasks.find((t) => String(t.id) === taskId);
    const subtask = task?.subtasks.find((s) => String(s.id) === subtaskId);
    const newCompleted = subtask ? !subtask.completed : true;
    try {
      await safeFetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: newCompleted }),
      });
      hideError();
      await fetchTasks();
    } catch (err) {
      showError("No se pudo actualizar la subtarea.");
    }
  }

  if (action === "delete-subtask") {
    try {
      await safeFetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "DELETE",
      });
      hideError();
      await fetchTasks();
    } catch (err) {
      showError("No se pudo eliminar la subtarea.");
    }
  }
});

list.addEventListener("submit", async (e) => {
  if (!e.target.classList.contains("subtask-form")) return;
  e.preventDefault();

  const taskId = e.target.dataset.taskId;
  const input = e.target.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();

  if (!title) return;

  try {
    await safeFetch(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    hideError();
    await fetchTasks();
  } catch (err) {
    showError("No se pudo agregar la subtarea.");
  }
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    filterButtons.forEach((b) => {
      const isActive = b === btn;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-pressed", String(isActive));
    });
    renderFilteredTasks();
  });
});

searchInput.addEventListener("input", (e) => {
  currentSearch = e.target.value;
  renderFilteredTasks();
});

(async function init() {
  try {
    await loadCategories();
    await fetchTasks();
  } catch (err) {
    showError("No se pudieron cargar los datos iniciales.");
  }
})();
