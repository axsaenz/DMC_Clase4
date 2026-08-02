const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const titleInput = document.getElementById("title");
const descriptionInput = document.getElementById("description");
const categorySelect = document.getElementById("category_id");
const prioritySelect = document.getElementById("priority");
const dueDateInput = document.getElementById("due_date");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const submitButton = document.getElementById("submit-task");
const cancelEditButton = document.getElementById("cancel-edit");
const formStatus = document.getElementById("form-status");
const retryRefreshButton = document.getElementById("retry-refresh");
const searchInput = document.getElementById("task-search");
const listCount = document.getElementById("list-count");
const activeFilterLabel = document.getElementById("active-filter-label");

const filterLabels = {
  all: "Todas",
  important: "Importantes",
  planned: "Planificadas",
  completed: "Completadas",
  today: "Hoy",
};

let categories = [];
let tasks = [];
let activeFilter = "all";
let searchQuery = "";
let editingTaskId = null;
let editSubmissionActive = false;

const priorityValues = new Set(["low", "medium", "high"]);

function normalizePriority(value) {
  return priorityValues.has(value) ? value : "medium";
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let detail = "No se pudo completar la operación.";
    try {
      const payload = await response.json();
      if (payload.error) detail = payload.error;
    } catch (_error) {
      // Keep the user-facing error stable when the server returns no JSON.
    }
    throw new Error(detail);
  }
  return response.status === 204 ? null : response.json();
}

async function loadCategories() {
  const response = await fetch(CATEGORIES_URL);
  categories = await response.json();
  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((category) => `<option value="${escapeHtml(String(category.id))}">${escapeHtml(category.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  const response = await fetch(TASKS_URL);
  tasks = await response.json();
  renderStats(tasks);
  renderTasks(tasks);
}

function renderStats(allTasks) {
  const pending = allTasks.filter((task) => !task.completed).length;
  const done = allTasks.length - pending;
  statPending.textContent = `${pending} pendiente${pending === 1 ? "" : "s"}`;
  statDone.textContent = `${done} completada${done === 1 ? "" : "s"}`;
}

function getTodayValue() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function matchesFilter(task) {
  if (activeFilter === "important") return task.priority === "high";
  if (activeFilter === "planned") return Boolean(task.due_date);
  if (activeFilter === "completed") return Boolean(task.completed);
  if (activeFilter === "today") return task.due_date === getTodayValue();
  return true;
}

function matchesSearch(task) {
  if (!searchQuery) return true;
  const haystack = [task.title, task.description, task.category_name].filter(Boolean).join(" ").toLocaleLowerCase("es");
  return haystack.includes(searchQuery);
}

function getVisibleTasks(allTasks) {
  return allTasks.filter((task) => matchesFilter(task) && matchesSearch(task));
}

function renderTasks(allTasks) {
  const visibleTasks = getVisibleTasks(allTasks);
  list.innerHTML = "";
  listCount.textContent = `${visibleTasks.length} visible${visibleTasks.length === 1 ? "" : "s"}`;
  activeFilterLabel.textContent = filterLabels[activeFilter];
  updateFilterButtons();

  if (visibleTasks.length === 0) {
    const message = allTasks.length === 0
      ? "No hay tareas todavía. ¡Agrega una!"
      : searchQuery
        ? "No hay tareas que coincidan con tu búsqueda."
        : `No hay tareas en ${filterLabels[activeFilter].toLocaleLowerCase("es")}.`;
    list.innerHTML = `<li class="empty-state">${escapeHtml(message)}</li>`;
    return;
  }

  for (const task of visibleTasks) list.appendChild(renderTaskItem(task));
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  const priority = normalizePriority(task.priority);
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const subtasksTotal = Number.isFinite(Number(task.subtasks_total)) ? Number(task.subtasks_total) : subtasks.length;
  const subtasksDone = Number.isFinite(Number(task.subtasks_done)) ? Number(task.subtasks_done) : subtasks.filter((subtask) => subtask.completed).length;
  li.className = `task-item priority-${priority} ${task.completed ? "completed" : ""}`;

  const categoryBadge = task.category_name
    ? `<span class="badge category-badge">${escapeHtml(task.category_name)}</span>`
    : "";
  const progressPct = subtasksTotal > 0
    ? Math.round((subtasksDone / subtasksTotal) * 100)
    : null;
  const dueInfo = task.due_date ? getDueInfo(task.due_date, Boolean(task.completed)) : null;
  const dueBadge = dueInfo
    ? `<span class="due-chip ${dueInfo.overdue ? "is-overdue" : ""}"><svg class="icon" aria-hidden="true"><use href="#icon-clock"></use></svg>${escapeHtml(dueInfo.label)}</span>`
    : "";
  const priorityLabel = { low: "Baja", medium: "Media", high: "Alta" }[priority];
  const safeTaskId = escapeHtml(String(task.id));
  const safeTitle = escapeHtml(task.title);

  li.innerHTML = `
    <input class="task-check" type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${safeTaskId}" aria-label="Marcar como completada: ${safeTitle}" />
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${safeTitle}</span>
        <span class="priority-chip">${escapeHtml(priorityLabel)}</span>
        ${categoryBadge}
      </div>
      ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
      <div class="task-meta">
        ${dueBadge}
        ${!task.due_date ? '<span class="due-chip"><svg class="icon" aria-hidden="true"><use href="#icon-calendar"></use></svg>Sin fecha</span>' : ""}
        ${progressPct !== null ? `
          <span class="progress-compact" role="progressbar" aria-label="Progreso de subtareas" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPct}">
            <span class="progress-bar"><span class="progress-fill" style="width:${progressPct}%"></span></span>
            <span class="progress-label">${escapeHtml(String(subtasksDone))}/${escapeHtml(String(subtasksTotal))}</span>
          </span>
        ` : ""}
        <details class="subtask-details" data-task-id="${safeTaskId}">
          <summary><span>Subtareas</span><span class="subtask-summary-count">${escapeHtml(String(subtasksDone))}/${escapeHtml(String(subtasksTotal))} completadas</span></summary>
          <ul class="subtask-list" data-task-id="${safeTaskId}">
            ${subtasks.map(renderSubtaskItem).join("")}
          </ul>
          <form class="subtask-form" data-task-id="${safeTaskId}">
            <label class="sr-only" for="subtask-${safeTaskId}">Nueva subtarea para ${safeTitle}</label>
            <input id="subtask-${safeTaskId}" type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
            <button type="submit" aria-label="Agregar subtarea"><svg class="icon" aria-hidden="true"><use href="#icon-plus"></use></svg></button>
          </form>
        </details>
      </div>
    </div>
    <div class="task-actions">
      <button type="button" data-action="edit" data-id="${safeTaskId}" aria-label="Editar tarea: ${safeTitle}" title="Editar"><svg class="icon" aria-hidden="true"><use href="#icon-edit"></use></svg></button>
      <button type="button" class="delete" data-action="delete" data-id="${safeTaskId}" aria-label="Eliminar tarea: ${safeTitle}" title="Eliminar"><svg class="icon" aria-hidden="true"><use href="#icon-trash"></use></svg></button>
    </div>
  `;

  const categoryElement = li.querySelector(".category-badge");
  if (categoryElement && task.category_color) categoryElement.style.backgroundColor = safeColor(task.category_color);
  return li;
}

function renderSubtaskItem(subtask) {
  const taskId = escapeHtml(String(subtask.task_id));
  const subtaskId = escapeHtml(String(subtask.id));
  const safeTitle = escapeHtml(subtask.title);
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${taskId}" data-subtask-id="${subtaskId}" aria-label="Marcar subtarea como completada: ${safeTitle}" />
      <span>${safeTitle}</span>
      <button type="button" class="delete" data-action="delete-subtask" data-task-id="${taskId}" data-subtask-id="${subtaskId}" aria-label="Eliminar subtarea: ${safeTitle}" title="Eliminar subtarea"><svg class="icon" aria-hidden="true"><use href="#icon-close"></use></svg></button>
    </li>
  `;
}

function getDueInfo(value, completed) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return { label: value, overdue: false };
  const today = getTodayValue();
  const overdue = !completed && value < today;
  let label;
  if (value === today) label = "Hoy · " + date.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  else label = date.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
  return { label: overdue ? `Vencida · ${label}` : `Vence · ${label}`, overdue };
}

function safeColor(value) {
  return /^#[0-9a-f]{3,8}$/i.test(String(value)) ? String(value) : "#718096";
}

function updateFilterButtons() {
  document.querySelectorAll("[data-filter]").forEach((control) => {
    const isActive = control.dataset.filter === activeFilter;
    control.classList.toggle("is-active", isActive);
    if (control.tagName === "A") {
      if (isActive) control.setAttribute("aria-current", "page");
      else control.removeAttribute("aria-current");
    } else {
      control.setAttribute("aria-pressed", String(isActive));
    }
  });
}

function setActiveFilter(filter) {
  activeFilter = filter;
  renderTasks(tasks);
}

function setFormStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.style.color = isError ? "var(--red)" : "";
}

function setRetryRefreshVisible(visible) {
  retryRefreshButton.hidden = !visible;
}

function updateFormMode() {
  const editing = editingTaskId !== null;
  form.classList.toggle("is-editing", editing);
  cancelEditButton.hidden = !editing;
  cancelEditButton.disabled = editSubmissionActive;
  submitButton.disabled = editSubmissionActive;
  submitButton.querySelector("span").textContent = editing ? "Guardar cambios" : "Agregar tarea";
  submitButton.querySelector("use").setAttribute("href", editing ? "#icon-edit" : "#icon-plus");
}

function beginCreationMode(shouldFocus = false, force = false) {
  if (editSubmissionActive && !force) return;
  editingTaskId = null;
  form.reset();
  updateFormMode();
  setFormStatus("");
  setRetryRefreshVisible(false);
  if (shouldFocus) titleInput.focus();
}

function beginEdit(taskId) {
  if (editSubmissionActive) return;
  const task = tasks.find((item) => String(item.id) === String(taskId));
  if (!task) return;
  editingTaskId = task.id;
  titleInput.value = task.title || "";
  descriptionInput.value = task.description || "";
  prioritySelect.value = normalizePriority(task.priority);
  dueDateInput.value = task.due_date || "";
  categorySelect.value = task.category_id ? String(task.category_id) : "";
  updateFormMode();
  setFormStatus("Editando esta tarea. Puedes cancelar para volver a crear.");
  titleInput.focus();
  form.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function focusNewTaskFallback() {
  const fallback = document.getElementById("new-task-shortcut") || titleInput;
  fallback.focus();
}

function openSubtaskDetails(taskId) {
  const details = [...list.querySelectorAll(".subtask-details")].find((item) => item.dataset.taskId === String(taskId));
  if (details) details.open = true;
  return details;
}

function findTaskControl(taskId) {
  return [...list.querySelectorAll('[data-action="toggle"]')].find((control) => control.dataset.id === String(taskId));
}

function findSubtaskControl(taskId, subtaskId) {
  return [...list.querySelectorAll('[data-action="toggle-subtask"]')].find(
    (control) => control.dataset.taskId === String(taskId) && control.dataset.subtaskId === String(subtaskId),
  );
}

function focusTaskAfterRender(taskId) {
  const target = findTaskControl(taskId);
  if (target) target.focus();
  else focusNewTaskFallback();
}

function focusSubtaskAfterRender(taskId, subtaskId) {
  openSubtaskDetails(taskId);
  const target = subtaskId == null ? null : findSubtaskControl(taskId, subtaskId);
  if (target) {
    target.focus();
    return;
  }
  const input = [...list.querySelectorAll('[data-role="subtask-input"]')].find((control) => control.closest(".subtask-details")?.dataset.taskId === String(taskId));
  if (input) input.focus();
  else {
    const taskControl = findTaskControl(taskId);
    if (taskControl) taskControl.focus();
    else focusNewTaskFallback();
  }
}

function getAdjacentTaskId(control) {
  const taskItems = [...list.querySelectorAll(".task-item")];
  const currentItem = control.closest(".task-item");
  const currentIndex = taskItems.indexOf(currentItem);
  if (currentIndex === -1) return null;
  const adjacentItem = taskItems[currentIndex + 1] || taskItems[currentIndex - 1];
  return adjacentItem?.querySelector('[data-action="toggle"]')?.dataset.id || null;
}

function getAdjacentSubtaskId(control) {
  const item = control.closest(".subtask-item");
  const items = item ? [...item.parentElement.querySelectorAll(".subtask-item")] : [];
  const currentIndex = items.indexOf(item);
  if (currentIndex === -1) return null;
  const adjacentItem = items[currentIndex + 1] || items[currentIndex - 1];
  return adjacentItem?.querySelector('[data-action="toggle-subtask"]')?.dataset.subtaskId || null;
}

async function refreshTasksAfterEdit() {
  const response = await fetch(TASKS_URL);
  if (!response.ok) throw new Error("La actualización de la lista no está disponible.");
  const refreshedTasks = await response.json();
  if (!Array.isArray(refreshedTasks)) throw new Error("La actualización de la lista no devolvió tareas válidas.");
  tasks = refreshedTasks;
  renderStats(tasks);
  renderTasks(tasks);
}

async function retryRefresh() {
  if (editSubmissionActive) return;
  editSubmissionActive = true;
  retryRefreshButton.disabled = true;
  updateFormMode();
  try {
    await refreshTasksAfterEdit();
    setFormStatus("");
    setRetryRefreshVisible(false);
  } catch (_error) {
    setFormStatus("La tarea se actualizó, pero no se pudo actualizar la lista. Reintenta actualizar.", true);
  } finally {
    editSubmissionActive = false;
    retryRefreshButton.disabled = false;
    updateFormMode();
  }
}

async function submitTask(event) {
  event.preventDefault();
  if (editSubmissionActive) return;
  const taskId = editingTaskId;
  const payload = {
    title: titleInput.value,
    description: descriptionInput.value,
    priority: prioritySelect.value,
    due_date: dueDateInput.value || null,
    category_id: categorySelect.value || null,
  };
  submitButton.disabled = true;
  cancelEditButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.querySelector("span").textContent = taskId === null ? "Agregando..." : "Guardando...";

  if (taskId === null) {
    try {
      await fetch(TASKS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      form.reset();
      await fetchTasks();
    } finally {
      submitButton.disabled = false;
      cancelEditButton.disabled = false;
      submitButton.classList.remove("is-loading");
      updateFormMode();
    }
    return;
  }

  editSubmissionActive = true;
  setRetryRefreshVisible(false);
  try {
    await requestJson(`${TASKS_URL}/${taskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    beginCreationMode(false, true);
    setFormStatus("Tarea actualizada.");
    try {
      await refreshTasksAfterEdit();
      setRetryRefreshVisible(false);
    } catch (_error) {
      setFormStatus("La tarea se actualizó, pero no se pudo actualizar la lista. Reintenta actualizar.", true);
      setRetryRefreshVisible(true);
    }
  } catch (error) {
    setFormStatus(error.message, true);
  } finally {
    editSubmissionActive = false;
    submitButton.disabled = false;
    cancelEditButton.disabled = false;
    submitButton.classList.remove("is-loading");
    updateFormMode();
  }
}

form.addEventListener("submit", submitTask);

cancelEditButton.addEventListener("click", () => {
  beginCreationMode(true);
});

document.getElementById("new-task-shortcut").addEventListener("click", () => beginCreationMode(true));
retryRefreshButton.addEventListener("click", retryRefresh);

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    if (!editSubmissionActive) beginCreationMode(true);
  }
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => setActiveFilter(button.dataset.filter));
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value.trim().toLocaleLowerCase("es");
  renderTasks(tasks);
});

list.addEventListener("change", async (event) => {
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
    focusTaskAfterRender(id);
  }
  if (action === "toggle-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: control.checked }),
    });
    await fetchTasks();
    focusSubtaskAfterRender(taskId, subtaskId);
  }
});

list.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const { action, id, taskId, subtaskId } = control.dataset;
  if (action === "edit") {
    beginEdit(id);
    return;
  }
  if (action === "delete") {
    const adjacentTaskId = getAdjacentTaskId(control);
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
    if (adjacentTaskId) focusTaskAfterRender(adjacentTaskId);
    else focusNewTaskFallback();
  }
  if (action === "delete-subtask") {
    const adjacentSubtaskId = getAdjacentSubtaskId(control);
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
    await fetchTasks();
    focusSubtaskAfterRender(taskId, adjacentSubtaskId);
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
  focusSubtaskAfterRender(taskId, null);
});

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value == null ? "" : String(value);
  return div.innerHTML;
}

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
