const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const taskSearch = document.getElementById("task-search");
const clearFiltersButton = document.getElementById("clear-filters");
const activeFilterLabel = document.getElementById("active-filter-label");
const taskCount = document.getElementById("task-count");
const statusMessage = document.getElementById("status-message");
const errorMessage = document.getElementById("error-message");
const tasksHeading = document.getElementById("tasks-heading");
const titleInput = document.getElementById("title");
const submitButton = document.getElementById("submit-task");
const submitLabel = submitButton.querySelector("[data-role='submit-label']") || submitButton.lastElementChild;

let categories = [];
let canonicalTasks = [];
let activeMode = "all";
let isSubmitting = false;
let categoriesLoadFailed = false;
let latestTasksRequest = 0;
let mutationQueue = Promise.resolve();
const pendingOperations = new Set();
const subtaskDrafts = new Map();

const modeLabels = {
  all: "Todas las tareas",
  today: "Tareas para hoy",
  planned: "Tareas planificadas",
  important: "Tareas importantes",
  completed: "Tareas completadas",
};

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let detail = `Código ${response.status}`;
    try {
      const body = await response.json();
      if (body && body.error) detail = body.error;
    } catch {
      // Keep the HTTP status when the server does not return JSON.
    }
    throw new Error(detail);
  }

  if (response.status === 204) return null;
  return response.json();
}

async function loadCategories() {
  const loadedCategories = await fetchJson(CATEGORIES_URL);
  categories = requireArrayPayload(loadedCategories, "categorías");

  categorySelect.replaceChildren();
  categorySelect.appendChild(createOption("", "Sin categoría"));
  for (const category of categories) {
    categorySelect.appendChild(createOption(category.id, category.name));
  }
}

function createOption(value, label) {
  const option = document.createElement("option");
  option.value = value == null ? "" : String(value);
  option.textContent = label == null ? "" : String(label);
  return option;
}

function requireArrayPayload(payload, resourceName) {
  if (!Array.isArray(payload)) {
    throw new Error(`Formato inválido de ${resourceName}`);
  }
  return payload;
}

async function fetchTasks({ showLoading = false } = {}) {
  const requestId = ++latestTasksRequest;
  if (showLoading) {
    setListBusy(true);
    list.replaceChildren(createEmptyState("Cargando tareas..."));
  }

  try {
    const tasks = await fetchJson(TASKS_URL);
    if (requestId !== latestTasksRequest) return canonicalTasks;
    canonicalTasks = requireArrayPayload(tasks, "tareas");
    renderStats(canonicalTasks);
    renderTasks();
    return canonicalTasks;
  } finally {
    if (requestId === latestTasksRequest) setListBusy(false);
  }
}

function renderStats(tasks) {
  const pending = tasks.filter((task) => !task.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
  statPending.setAttribute("aria-label", `${pending} pendiente${pending === 1 ? "" : "s"}`);
  statDone.setAttribute("aria-label", `${done} completada${done === 1 ? "" : "s"}`);
}

function renderTasks() {
  const filteredTasks = getFilteredTasks();
  list.replaceChildren();
  taskCount.textContent = filteredTasks.length;
  activeFilterLabel.textContent = getFilterDescription();

  const hasFilters = activeMode !== "all" || getSearchQuery() !== "";
  clearFiltersButton.hidden = !hasFilters;

  if (filteredTasks.length === 0) {
    const message = canonicalTasks.length === 0
      ? "No hay tareas todavía. Agrega una para comenzar."
      : "No hay tareas que coincidan con este filtro.";
    list.appendChild(createEmptyState(message));
    syncPendingControls();
    return;
  }

  for (const task of filteredTasks) {
    list.appendChild(renderTaskItem(task));
  }
  syncPendingControls();
}

function createEmptyState(message) {
  const emptyState = document.createElement("li");
  emptyState.className = "empty-state";
  emptyState.textContent = message;
  return emptyState;
}

function getFilteredTasks() {
  const query = getSearchQuery();
  const today = getLocalIsoDate();

  return canonicalTasks.filter((task) => {
    const matchesMode =
      activeMode === "all" ||
      (activeMode === "today" && task.due_date === today) ||
      (activeMode === "planned" && Boolean(task.due_date)) ||
      (activeMode === "important" && task.priority === "high") ||
      (activeMode === "completed" && Boolean(task.completed));

    if (!matchesMode) return false;
    if (!query) return true;

    return [task.title, task.description, task.category_name]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase("es").includes(query));
  });
}

function getSearchQuery() {
  return taskSearch.value.trim().toLocaleLowerCase("es");
}

function getFilterDescription() {
  const query = taskSearch.value.trim();
  if (query) return `${modeLabels[activeMode]} · búsqueda: “${query}”`;
  return modeLabels[activeMode];
}

function getLocalIsoDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function setMode(mode) {
  activeMode = modeLabels[mode] ? mode : "all";
  document.querySelectorAll("[data-mode]").forEach((control) => {
    const isActive = control.dataset.mode === activeMode;
    control.classList.toggle("is-active", isActive);
    control.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks();
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  const priority = ["low", "medium", "high"].includes(task.priority) ? task.priority : "medium";
  const taskId = task.id == null ? "" : String(task.id);
  const taskTitle = task.title == null ? "" : String(task.title);
  const taskDescription = task.description == null ? "" : String(task.description);
  const categoryName = task.category_name == null ? "" : String(task.category_name);
  const categoryColor = safeColor(task.category_color);

  li.classList.add("task-item", `priority-${priority}`);
  if (task.completed) li.classList.add("completed");

  const checkbox = document.createElement("input");
  checkbox.className = "task-check";
  checkbox.type = "checkbox";
  checkbox.checked = Boolean(task.completed);
  checkbox.dataset.action = "toggle";
  checkbox.dataset.id = taskId;
  checkbox.dataset.operationKey = `task:${taskId}:toggle`;
  checkbox.setAttribute("aria-label", `${task.completed ? "Reabrir" : "Completar"} ${taskTitle}`);

  const content = document.createElement("div");
  content.className = "task-content";

  const titleRow = document.createElement("div");
  titleRow.className = "task-title-row";
  titleRow.appendChild(createTextElement("span", "task-title", taskTitle));
  if (priority === "high") titleRow.appendChild(createTextElement("span", "badge priority-badge", "Alta"));
  if (categoryName) {
    const categoryBadge = createTextElement("span", "badge", categoryName);
    categoryBadge.style.backgroundColor = categoryColor;
    titleRow.appendChild(categoryBadge);
  }
  content.appendChild(titleRow);

  if (taskDescription) content.appendChild(createTextElement("div", "task-description", taskDescription));
  if (task.due_date) {
    const meta = createTextElement("div", "task-meta", `Fecha límite: ${String(task.due_date)}`);
    content.appendChild(meta);
  }

  if (task.subtasks_total > 0) {
    const progressPct = Math.round((task.subtasks_done / task.subtasks_total) * 100);
    const progressBar = document.createElement("div");
    progressBar.className = "progress-bar";
    progressBar.setAttribute("role", "progressbar");
    progressBar.setAttribute("aria-valuemin", "0");
    progressBar.setAttribute("aria-valuemax", "100");
    progressBar.setAttribute("aria-valuenow", String(progressPct));
    const progressFill = document.createElement("div");
    progressFill.className = "progress-fill";
    progressFill.style.width = `${progressPct}%`;
    progressBar.appendChild(progressFill);
    content.appendChild(progressBar);
    content.appendChild(createTextElement("div", "progress-label", `${task.subtasks_done}/${task.subtasks_total} subtareas`));
  }

  const subtaskList = document.createElement("ul");
  subtaskList.className = "subtask-list";
  subtaskList.dataset.taskId = taskId;
  for (const subtask of Array.isArray(task.subtasks) ? task.subtasks : []) {
    subtaskList.appendChild(renderSubtaskItem(subtask));
  }
  content.appendChild(subtaskList);

  const subtaskForm = document.createElement("form");
  subtaskForm.className = "subtask-form";
  subtaskForm.dataset.taskId = taskId;
  const subtaskInputId = `subtask-${taskId}`;
  const subtaskLabel = createTextElement("label", "sr-only", `Nueva subtarea para ${taskTitle}`);
  subtaskLabel.htmlFor = subtaskInputId;
  const subtaskInput = document.createElement("input");
  subtaskInput.id = subtaskInputId;
  subtaskInput.type = "text";
  subtaskInput.placeholder = "Agregar subtarea...";
  subtaskInput.dataset.role = "subtask-input";
  if (subtaskDrafts.has(taskId)) subtaskInput.value = subtaskDrafts.get(taskId);
  subtaskInput.addEventListener("input", () => {
    subtaskDrafts.set(taskId, subtaskInput.value);
  });
  const subtaskSubmit = document.createElement("button");
  subtaskSubmit.type = "submit";
  subtaskSubmit.dataset.operationKey = `subtask:${taskId}:create`;
  subtaskSubmit.setAttribute("aria-label", `Agregar subtarea a ${taskTitle}`);
  subtaskSubmit.textContent = "+";
  subtaskForm.append(subtaskLabel, subtaskInput, subtaskSubmit);
  content.appendChild(subtaskForm);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.id = taskId;
  deleteButton.dataset.operationKey = `task:${taskId}:delete`;
  deleteButton.setAttribute("aria-label", `Eliminar ${taskTitle}`);
  deleteButton.textContent = "×";
  actions.appendChild(deleteButton);

  li.append(checkbox, content, actions);
  return li;
}

function renderSubtaskItem(subtask) {
  const item = document.createElement("li");
  item.className = "subtask-item";
  if (subtask.completed) item.classList.add("completed");

  const taskId = subtask.task_id == null ? "" : String(subtask.task_id);
  const subtaskId = subtask.id == null ? "" : String(subtask.id);
  const title = subtask.title == null ? "" : String(subtask.title);
  const checkbox = document.createElement("input");
  checkbox.className = "subtask-check";
  checkbox.type = "checkbox";
  checkbox.checked = Boolean(subtask.completed);
  checkbox.dataset.action = "toggle-subtask";
  checkbox.dataset.taskId = taskId;
  checkbox.dataset.subtaskId = subtaskId;
  checkbox.dataset.operationKey = `subtask:${taskId}:${subtaskId}:toggle`;
  checkbox.setAttribute("aria-label", `${subtask.completed ? "Reabrir" : "Completar"} subtarea ${title}`);

  const titleElement = createTextElement("span", "", title);
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete-subtask";
  deleteButton.dataset.taskId = taskId;
  deleteButton.dataset.subtaskId = subtaskId;
  deleteButton.dataset.operationKey = `subtask:${taskId}:${subtaskId}:delete`;
  deleteButton.setAttribute("aria-label", `Eliminar subtarea ${title}`);
  deleteButton.textContent = "×";

  item.append(checkbox, titleElement, deleteButton);
  return item;
}

function createTextElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  element.textContent = text == null ? "" : String(text);
  return element;
}

function setListBusy(isBusy) {
  list.setAttribute("aria-busy", String(isBusy));
}

function showStatus(message) {
  statusMessage.textContent = message;
  statusMessage.hidden = !message;
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = !message;
}

function clearError() {
  showError("");
}

function setSubmitting(isBusy) {
  isSubmitting = isBusy;
  submitButton.disabled = isBusy;
  submitButton.classList.toggle("is-loading", isBusy);
  submitLabel.textContent = isBusy ? "Agregando..." : "Agregar";
}

function syncPendingControls() {
  list.querySelectorAll("[data-operation-key]").forEach((control) => {
    const isPending = pendingOperations.has(control.dataset.operationKey);
    control.disabled = isPending;
    if (isPending) {
      control.setAttribute("aria-busy", "true");
    } else {
      control.removeAttribute("aria-busy");
    }
  });
}

function scheduleMutation(key, operation) {
  if (pendingOperations.has(key)) return null;
  pendingOperations.add(key);
  syncPendingControls();

  const run = mutationQueue.then(operation);
  const settled = run.then(
    (result) => {
      pendingOperations.delete(key);
      syncPendingControls();
      if (result && typeof result.focusAfterPending === "function") {
        try {
          result.focusAfterPending();
        } catch {
          focusTasksHeading();
        }
      }
      return result;
    },
    (error) => {
      pendingOperations.delete(key);
      syncPendingControls();
      throw error;
    },
  );
  mutationQueue = settled.catch(() => undefined);
  return settled;
}

async function refreshAfterMutation(successMessage, focusAfterRefresh) {
  try {
    await fetchTasks();
    clearError();
    if (successMessage) showStatus(successMessage);
    return { focusAfterPending: focusAfterRefresh };
  } catch {
    showStatus("");
    showError("El cambio se guardó, pero no se pudo actualizar la vista. Intenta de nuevo.");
    focusTasksHeading();
    return false;
  }
}

function focusTasksHeading() {
  tasksHeading.tabIndex = -1;
  tasksHeading.focus({ preventScroll: true });
}

function focusFormTitle() {
  titleInput.focus({ preventScroll: true });
}

function findSubtaskInput(taskId) {
  const targetTaskId = String(taskId);
  return Array.from(list.querySelectorAll('.subtask-form input[data-role="subtask-input"]'))
    .find((candidate) => candidate.closest(".subtask-form").dataset.taskId === targetTaskId);
}

function clearSubtaskDraft(taskId) {
  subtaskDrafts.delete(String(taskId));
  const currentInput = findSubtaskInput(taskId);
  if (currentInput) currentInput.value = "";
}

function focusSubtaskInput(taskId) {
  const input = findSubtaskInput(taskId);
  focusControl(input);
}

function focusControl(control) {
  if (control && control.isConnected) {
    control.focus({ preventScroll: true });
  } else {
    focusTasksHeading();
  }
}

function focusTaskToggle(taskId) {
  const targetId = String(taskId);
  const control = Array.from(list.querySelectorAll('input[data-action="toggle"]'))
    .find((candidate) => candidate.dataset.id === targetId);
  focusControl(control);
}

function focusSubtaskToggle(taskId, subtaskId) {
  const targetTaskId = String(taskId);
  const targetSubtaskId = String(subtaskId);
  const control = Array.from(list.querySelectorAll('input[data-action="toggle-subtask"]'))
    .find((candidate) => candidate.dataset.taskId === targetTaskId && candidate.dataset.subtaskId === targetSubtaskId);
  if (control) {
    focusControl(control);
  } else {
    focusTaskToggle(taskId);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSubmitting || pendingOperations.has("task:create")) return;
  if (!form.reportValidity()) return;

  const title = titleInput.value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  setSubmitting(true);
  clearError();
  showStatus("Guardando tarea...");

  const run = scheduleMutation("task:create", async () => {
    await fetchJson(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });

    form.reset();
    try {
      await fetchTasks();
      showStatus("Tarea agregada correctamente.");
      return { focusAfterPending: focusFormTitle };
    } catch {
      showStatus("Tarea guardada en el servidor.");
      showError("La tarea se creó, pero no se pudo actualizar la vista. El borrador se limpió; intenta recargar.");
      return { focusAfterPending: focusFormTitle };
    }
  });

  try {
    await run;
  } catch (error) {
    showStatus("");
    showError(`No se pudo agregar la tarea (${error.message}). El borrador se conserva; puedes reintentarlo.`);
    focusFormTitle();
  } finally {
    setSubmitting(false);
  }
});

document.querySelectorAll("[data-mode]").forEach((control) => {
  control.addEventListener("click", () => setMode(control.dataset.mode));
});

taskSearch.addEventListener("input", () => {
  renderTasks();
});

clearFiltersButton.addEventListener("click", () => {
  taskSearch.value = "";
  setMode("all");
  taskSearch.focus();
});

list.addEventListener("change", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;

  const { action, id, taskId, subtaskId } = control.dataset;
  if (action === "toggle") {
    const desiredState = control.checked;
    const previousState = !desiredState;
    const run = scheduleMutation(`task:${id}:toggle`, async () => {
      await fetchJson(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: desiredState }),
      });
      return refreshAfterMutation(null, () => focusTaskToggle(id));
    });
    if (!run) {
      control.checked = previousState;
      return;
    }
    try {
      await run;
    } catch (error) {
      control.checked = previousState;
      showError(`No se pudo actualizar la tarea (${error.message}).`);
      focusControl(control);
    }
  }

  if (action === "toggle-subtask") {
    const desiredState = control.checked;
    const previousState = !desiredState;
    const run = scheduleMutation(`subtask:${taskId}:${subtaskId}:toggle`, async () => {
      await fetchJson(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: desiredState }),
      });
      return refreshAfterMutation(null, () => focusSubtaskToggle(taskId, subtaskId));
    });
    if (!run) {
      control.checked = previousState;
      return;
    }
    try {
      await run;
    } catch (error) {
      control.checked = previousState;
      showError(`No se pudo actualizar la subtarea (${error.message}).`);
      focusControl(control);
    }
  }
});

list.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;

  const { action, id, taskId, subtaskId } = control.dataset;
  if (action === "delete") {
    const run = scheduleMutation(`task:${id}:delete`, async () => {
      await fetchJson(`${TASKS_URL}/${id}`, { method: "DELETE" });
      clearSubtaskDraft(id);
      return refreshAfterMutation("Tarea eliminada.", focusTasksHeading);
    });
    if (!run) return;
    try {
      await run;
    } catch (error) {
      showError(`No se pudo eliminar la tarea (${error.message}).`);
      focusControl(control);
    }
  }

  if (action === "delete-subtask") {
    const run = scheduleMutation(`subtask:${taskId}:${subtaskId}:delete`, async () => {
      await fetchJson(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
      return refreshAfterMutation(null, () => focusTaskToggle(taskId));
    });
    if (!run) return;
    try {
      await run;
    } catch (error) {
      showError(`No se pudo eliminar la subtarea (${error.message}).`);
      focusControl(control);
    }
  }
});

list.addEventListener("submit", async (event) => {
  if (!event.target.classList.contains("subtask-form")) return;
  event.preventDefault();

  const subtaskForm = event.target;
  const taskId = subtaskForm.dataset.taskId;
  const input = subtaskForm.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();
  if (!title) {
    input.focus();
    return;
  }

  const run = scheduleMutation(`subtask:${taskId}:create`, async () => {
    const createdSubtask = await fetchJson(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    clearSubtaskDraft(taskId);
    return refreshAfterMutation("Subtarea agregada.", () => focusSubtaskToggle(taskId, createdSubtask && createdSubtask.id));
  });
  if (!run) return;
  try {
    await run;
  } catch (error) {
    showError(`No se pudo agregar la subtarea (${error.message}).`);
    focusSubtaskInput(taskId);
  }
});

function safeColor(color) {
  return /^#[0-9a-f]{3,8}$/i.test(String(color || "")) ? color : "#d8e4f3";
}

(async function init() {
  showStatus("Cargando espacio de trabajo...");
  try {
    await loadCategories();
  } catch (error) {
    categoriesLoadFailed = true;
    showError(`No se pudieron cargar las categorías (${error.message}).`);
  }

  try {
    await fetchTasks({ showLoading: true });
    if (!categoriesLoadFailed) clearError();
    showStatus("");
  } catch (error) {
    showStatus("");
    list.replaceChildren(createEmptyState("No se pudieron cargar las tareas."));
    showError(`No se pudieron cargar las tareas (${error.message}). Intenta recargar.`);
  }
})();
