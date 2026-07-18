const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const searchInput = document.getElementById("search");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const filterButtons = document.querySelectorAll("[data-filter]");
const submitButton = document.getElementById("submit-task");
const submitButtonDefaultHTML = submitButton.innerHTML;
const formError = document.getElementById("form-error");

let categories = [];
let allTasks = [];
let currentFilter = "all";
let searchQuery = "";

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
  render();
}

function render() {
  const filtered = filterTasks(allTasks, currentFilter, searchQuery);
  renderStats(filtered);
  renderTasks(filtered);
}

function filterTasks(tasks, filter, query) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let result = tasks;

  switch (filter) {
    case "focus":
      result = tasks.filter((t) => !t.completed);
      break;
    case "today":
      result = tasks.filter((t) => {
        if (!t.due_date) return false;
        const d = new Date(t.due_date + "T00:00:00");
        d.setHours(0, 0, 0, 0);
        return d.getTime() === today.getTime();
      });
      break;
    case "planned":
    case "calendar":
      result = tasks.filter((t) => !!t.due_date);
      break;
    case "important":
      result = tasks.filter((t) => t.priority === "high");
      break;
    case "assigned":
      result = tasks.filter((t) => !!t.category_id);
      break;
    case "completed":
      result = tasks.filter((t) => t.completed);
      break;
    case "all":
    default:
      result = tasks.slice();
      break;
  }

  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    result = result.filter(
      (t) =>
        (t.title && t.title.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q))
    );
  }

  return result;
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (tasks.length === 0) {
    let emptyTitle = "Sin resultados";
    let emptyLabel = "No hay tareas en esta vista.";

    if (allTasks.length === 0) {
      emptyTitle = "Sin tareas";
      emptyLabel = "No hay tareas todavía. ¡Agrega una!";
    } else if (searchQuery.trim()) {
      emptyLabel = `No se encontraron tareas para "${escapeHtml(searchQuery)}".`;
    }

    list.innerHTML = `
      <li class="empty-state">
        <div class="empty-state-title">${emptyTitle}</div>
        <div class="empty-state-desc">${emptyLabel}</div>
      </li>`;
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item priority-${task.priority} ${task.completed ? "completed" : ""}`;

  const categoryBadge = renderCategoryBadge(task.category_name, task.category_color);

  const priorityBadge = `<span class="badge badge-priority badge-priority-${escapeHtml(task.priority)}">${priorityLabel(task.priority)}</span>`;

  const dueInfo = formatDueDate(task.due_date, task.completed);

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  li.innerHTML = `
    <input type="checkbox" class="task-checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${task.id}" aria-label="Completar ${escapeHtml(task.title)}" />
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        <div class="task-badges">
          ${priorityBadge}
          ${categoryBadge}
        </div>
      </div>
      ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
      <div class="task-meta">
        ${dueInfo ? `<span class="task-due ${dueInfo.className}">${dueInfo.text}</span>` : ""}
      </div>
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
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea" />
        <button type="submit">+</button>
      </form>
    </div>
    <div class="task-actions">
      <button class="action-btn delete" data-action="delete" data-id="${task.id}" aria-label="Eliminar tarea" type="button">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" fill="currentColor"/></svg>
      </button>
    </div>
  `;

  return li;
}

function priorityLabel(priority) {
  switch (priority) {
    case "high":
      return "Urgent";
    case "medium":
      return "Normal";
    case "low":
      return "Low";
    default:
      return priority;
  }
}

function renderCategoryBadge(name, color) {
  if (!name) return "";
  const safeColor = sanitizeHexColor(color) || "#6b7280";
  const bg = hexToRgba(safeColor, 0.13);
  return `<span class="badge badge-category" style="background:${bg};color:${safeColor}">${escapeHtml(name)}</span>`;
}

function sanitizeHexColor(color) {
  if (typeof color !== "string") return null;
  const hex = color.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(hex)) return hex.toLowerCase();
  if (/^#[0-9A-Fa-f]{3}$/.test(hex)) {
    const r = hex[1];
    const g = hex[2];
    const b = hex[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatDueDate(dueDate, completed) {
  if (!dueDate) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate + "T00:00:00");
  due.setHours(0, 0, 0, 0);

  const diffMs = due.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  let className = "";
  let text = "";

  if (diffDays === 0) {
    className = "is-today";
    text = "Today";
  } else if (diffDays === 1) {
    text = "Tomorrow";
  } else if (diffDays === -1) {
    className = "is-overdue";
    text = "Yesterday";
  } else if (diffDays < -1) {
    className = completed ? "" : "is-overdue";
    text = formatShortDate(due);
  } else {
    text = formatShortDate(due);
  }

  return { text, className };
}

function formatShortDate(date) {
  return date.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Completar subtarea" />
      <span>${escapeHtml(subtask.title)}</span>
      <button data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea" type="button">×</button>
    </li>
  `;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  if (isLoading) {
    submitButton.classList.add("is-loading");
    submitButton.textContent = "Adding...";
  } else {
    submitButton.classList.remove("is-loading");
    submitButton.innerHTML = submitButtonDefaultHTML;
  }
}

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  formError.textContent = "";
  formError.hidden = true;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFormError();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  setLoading(true);

  try {
    const res = await fetch(TASKS_URL, {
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

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const message = data.error || `Error ${res.status}: no se pudo crear la tarea.`;
      showFormError(message);
      return;
    }

    form.reset();
    clearFormError();

    try {
      await fetchTasks();
    } catch (refreshErr) {
      showFormError("La tarea se creó correctamente, pero no se pudo actualizar la lista. Recarga la página para verla.");
    }
  } catch (err) {
    showFormError("No se pudo conectar con el servidor. Intenta de nuevo.");
  } finally {
    setLoading(false);
  }
});

list.addEventListener("click", async (e) => {
  const trigger = e.target.closest("[data-action]");
  if (!trigger) return;

  const { action, id, taskId, subtaskId } = trigger.dataset;

  if (action === "toggle") {
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: trigger.checked }),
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
      body: JSON.stringify({ completed: trigger.checked }),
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
  searchQuery = e.target.value;
  render();
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    updateFilterUI();
    render();
  });
});

function updateFilterUI() {
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

(async function init() {
  await loadCategories();
  updateFilterUI();
  await fetchTasks();
})();
