const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const titleInput = document.getElementById("title");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const searchInput = document.getElementById("task-search");
const filterSelect = document.getElementById("task-filter");
const listSummary = document.getElementById("list-summary");
const appStatus = document.getElementById("app-status");
const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.textContent;
const filterControls = document.querySelectorAll("[data-filter]");

let categories = [];
let tasks = [];
let activeFilter = "all";
let searchQuery = "";

async function requestResponse(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    const transportError = new Error("Request transport failed");
    transportError.unconfirmed = true;
    transportError.cause = error;
    throw transportError;
  }

  if (!response.ok) {
    const responseError = new Error(`Request failed: ${response.status}`);
    responseError.unconfirmed = false;
    throw responseError;
  }
  return response;
}

async function requestJson(url, options) {
  const response = await requestResponse(url, options);
  return response.json();
}

async function acknowledgeMutation(url, options, decodeResponse = false) {
  const response = await requestResponse(url, options);
  if (!decodeResponse || response.status === 204) {
    return { acknowledged: true, data: null, decodeError: null };
  }

  try {
    return { acknowledged: true, data: await response.json(), decodeError: null };
  } catch (decodeError) {
    return { acknowledged: true, data: null, decodeError };
  }
}

function isId(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function isBooleanFlag(value) {
  return value === true || value === false || value === 0 || value === 1;
}

function isNullableString(value) {
  return value === null || typeof value === "string";
}

function isSubtaskRecord(subtask, taskId) {
  return Boolean(
    subtask &&
    typeof subtask === "object" &&
    !Array.isArray(subtask) &&
    isId(subtask.id) &&
    isId(subtask.task_id) &&
    (taskId == null || String(subtask.task_id) === String(taskId)) &&
    typeof subtask.title === "string" &&
    isBooleanFlag(subtask.completed),
  );
}

function isTaskRecord(task) {
  const subtasksValid = Array.isArray(task?.subtasks) && task.subtasks.every((subtask) => isSubtaskRecord(subtask, task.id));
  const subtasksDone = subtasksValid
    ? task.subtasks.filter((subtask) => Boolean(subtask.completed)).length
    : -1;

  return Boolean(
    task &&
    typeof task === "object" &&
    !Array.isArray(task) &&
    isId(task.id) &&
    typeof task.title === "string" &&
    isBooleanFlag(task.completed) &&
    ["low", "medium", "high"].includes(task.priority) &&
    isNullableString(task.description) &&
    isNullableString(task.due_date) &&
    isNullableString(task.category_name) &&
    isNullableString(task.category_color) &&
    Number.isSafeInteger(task.subtasks_total) &&
    task.subtasks_total >= 0 &&
    Number.isSafeInteger(task.subtasks_done) &&
    task.subtasks_done >= 0 &&
    task.subtasks_done <= task.subtasks_total &&
    subtasksValid &&
    task.subtasks_total === task.subtasks.length &&
    task.subtasks_done === subtasksDone,
  );
}

function validateTaskCollection(value) {
  if (!Array.isArray(value) || value.some((task) => !isTaskRecord(task))) {
    throw new Error("Invalid task response");
  }

  const taskIds = new Set();
  const subtaskIds = new Set();
  for (const task of value) {
    if (taskIds.has(task.id)) {
      throw new Error("Invalid task response: duplicate task id");
    }
    taskIds.add(task.id);

    for (const subtask of task.subtasks) {
      if (subtaskIds.has(subtask.id)) {
        throw new Error("Invalid task response: duplicate subtask id");
      }
      subtaskIds.add(subtask.id);
    }
  }

  return value;
}

async function loadCategories() {
  categories = await requestJson(CATEGORIES_URL);
  categorySelect.replaceChildren(new Option("Sin categoría", ""));
  categorySelect.disabled = false;

  for (const category of categories) {
    categorySelect.add(new Option(category.name, category.id));
  }
}

function setCategoryFallback() {
  categories = [];
  categorySelect.replaceChildren(new Option("Sin categoría", ""));
  categorySelect.disabled = false;
}

async function fetchTasks(focusDescriptor) {
  const refreshedTasks = validateTaskCollection(await requestJson(TASKS_URL));
  tasks = refreshedTasks;
  renderStats(tasks);
  renderTasks();
  restoreListFocus(focusDescriptor);
}

function renderLocalTasks(focusDescriptor) {
  renderStats(tasks);
  renderTasks();
  restoreListFocus(focusDescriptor);
}

async function refreshAfterMutation(focusDescriptor, responseWasAmbiguous = false) {
  try {
    await fetchTasks(focusDescriptor);
    clearStatus();
  } catch (error) {
    showRefreshWarning(error, responseWasAmbiguous);
    restoreListFocus(focusDescriptor);
  }
}

async function reconcileAfterUnconfirmedMutation(focusDescriptor, subtaskDraft) {
  try {
    await fetchTasks(focusDescriptor);
    if (subtaskDraft) {
      const input = findSubtaskInput(subtaskDraft.taskId);
      if (input) input.value = subtaskDraft.title;
    }
    showUnconfirmedReconciled();
  } catch (error) {
    showUnconfirmedReconcileFailure(error);
    restoreListFocus(focusDescriptor);
  }
}

function renderStats(allTasks) {
  const pending = allTasks.filter((task) => !task.completed).length;
  const done = allTasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function taskMatchesFilter(task) {
  if (activeFilter === "important") return task.priority === "high";
  if (activeFilter === "planned") return Boolean(task.due_date);
  if (activeFilter === "today") return task.due_date === getToday();
  if (activeFilter === "completed") return Boolean(task.completed);
  return true;
}

function taskMatchesSearch(task) {
  if (!searchQuery) return true;
  const searchable = [
    task.title,
    task.description,
    task.category_name,
    ...(task.subtasks || []).map((subtask) => subtask.title),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
  return searchable.includes(searchQuery);
}

function visibleTasks() {
  return tasks.filter((task) => taskMatchesFilter(task) && taskMatchesSearch(task));
}

function renderTasks() {
  const filteredTasks = visibleTasks();
  list.replaceChildren();

  if (filteredTasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = tasks.length === 0
      ? "No hay tareas todavía. ¡Agrega una para comenzar!"
      : "No hay tareas que coincidan con esta vista.";
    list.appendChild(empty);
  } else {
    for (const task of filteredTasks) {
      list.appendChild(renderTaskItem(task));
    }
  }

  updateListSummary(filteredTasks.length);
}

function updateListSummary(count) {
  const filterNames = {
    all: "Todas las tareas",
    important: "Tareas importantes",
    planned: "Tareas planificadas",
    today: "Tareas para hoy",
    completed: "Tareas completadas",
  };
  const querySuffix = searchQuery ? ` · búsqueda: “${searchQuery}”` : "";
  listSummary.textContent = `${filterNames[activeFilter]} · ${count} visible${count === 1 ? "" : "s"}${querySuffix}`;
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item priority-${task.priority || "medium"}${task.completed ? " completed" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-check";
  checkbox.checked = Boolean(task.completed);
  checkbox.dataset.confirmedChecked = String(checkbox.checked);
  checkbox.dataset.action = "toggle";
  checkbox.dataset.id = task.id;
  checkbox.setAttribute("aria-label", `${task.completed ? "Marcar como pendiente" : "Marcar como completada"}: ${task.title}`);

  const content = document.createElement("div");
  content.className = "task-content";

  const titleRow = document.createElement("div");
  titleRow.className = "task-title-row";
  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;
  titleRow.appendChild(title);
  titleRow.appendChild(createPriorityBadge(task.priority));

  if (task.category_name) {
    const categoryBadge = document.createElement("span");
    categoryBadge.className = "badge";
    categoryBadge.textContent = task.category_name;
    categoryBadge.style.backgroundColor = safeCategoryColor(task.category_color);
    titleRow.appendChild(categoryBadge);
  }

  content.appendChild(titleRow);

  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description;
    content.appendChild(description);
  }

  if (task.due_date) {
    const meta = document.createElement("p");
    meta.className = "task-meta";
    meta.textContent = `Vence: ${task.due_date}`;
    content.appendChild(meta);
  }

  if (task.subtasks_total > 0) {
    const progressPct = Math.round((task.subtasks_done / task.subtasks_total) * 100);
    const progress = document.createElement("div");
    progress.className = "progress-bar";
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-valuenow", progressPct);
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", "100");
    progress.setAttribute("aria-label", "Progreso de subtareas");
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    fill.style.width = `${progressPct}%`;
    progress.appendChild(fill);
    content.appendChild(progress);

    const progressLabel = document.createElement("div");
    progressLabel.className = "progress-label";
    progressLabel.textContent = `${task.subtasks_done}/${task.subtasks_total} subtareas`;
    content.appendChild(progressLabel);
  }

  const subtaskList = document.createElement("ul");
  subtaskList.className = "subtask-list";
  subtaskList.dataset.taskId = task.id;
  for (const subtask of task.subtasks || []) {
    subtaskList.appendChild(renderSubtaskItem(subtask));
  }
  content.appendChild(subtaskList);

  const subtaskForm = document.createElement("form");
  subtaskForm.className = "subtask-form";
  subtaskForm.dataset.taskId = task.id;
  const subtaskLabel = document.createElement("label");
  subtaskLabel.className = "sr-only";
  subtaskLabel.textContent = `Nueva subtarea para ${task.title}`;
  const subtaskInput = document.createElement("input");
  subtaskInput.type = "text";
  subtaskInput.placeholder = "Agregar subtarea...";
  subtaskInput.maxLength = 200;
  subtaskInput.dataset.role = "subtask-input";
  subtaskInput.dataset.taskId = task.id;
  subtaskInput.setAttribute("aria-label", `Nueva subtarea para ${task.title}`);
  subtaskLabel.htmlFor = `subtask-${task.id}`;
  subtaskInput.id = `subtask-${task.id}`;
  const subtaskButton = document.createElement("button");
  subtaskButton.type = "submit";
  subtaskButton.textContent = "+";
  subtaskButton.setAttribute("aria-label", "Agregar subtarea");
  subtaskForm.append(subtaskLabel, subtaskInput, subtaskButton);
  content.appendChild(subtaskForm);

  const side = document.createElement("div");
  side.className = "task-side";
  if (task.due_date) {
    const date = document.createElement("div");
    date.className = "task-date";
    date.textContent = task.due_date;
    side.appendChild(date);
  }

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.id = task.id;
  deleteButton.textContent = "Eliminar";
  deleteButton.setAttribute("aria-label", `Eliminar tarea: ${task.title}`);
  actions.appendChild(deleteButton);
  side.appendChild(actions);

  li.append(checkbox, content, side);
  return li;
}

function renderSubtaskItem(subtask) {
  const item = document.createElement("li");
  item.className = `subtask-item${subtask.completed ? " completed" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "subtask-check";
  checkbox.checked = Boolean(subtask.completed);
  checkbox.dataset.confirmedChecked = String(checkbox.checked);
  checkbox.dataset.action = "toggle-subtask";
  checkbox.dataset.taskId = subtask.task_id;
  checkbox.dataset.subtaskId = subtask.id;
  checkbox.setAttribute("aria-label", `${subtask.completed ? "Marcar como pendiente" : "Marcar como completada"}: ${subtask.title}`);

  const text = document.createElement("span");
  text.textContent = subtask.title;
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-subtask";
  deleteButton.textContent = "×";
  deleteButton.dataset.action = "delete-subtask";
  deleteButton.dataset.taskId = subtask.task_id;
  deleteButton.dataset.subtaskId = subtask.id;
  deleteButton.setAttribute("aria-label", `Eliminar subtarea: ${subtask.title}`);

  item.append(checkbox, text, deleteButton);
  return item;
}

function createPriorityBadge(priority) {
  const badge = document.createElement("span");
  badge.className = `priority-pill priority-${priority || "medium"}`;
  badge.textContent = { high: "Alta", medium: "Media", low: "Baja" }[priority] || "Media";
  return badge;
}

function safeCategoryColor(color) {
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color || "")
    ? color
    : "#e4e2e4";
}

function getToday() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function setFilter(filter) {
  activeFilter = filter;
  filterSelect.value = filter;
  filterControls.forEach((control) => {
    const isActive = control.dataset.filter === filter;
    control.classList.toggle("is-active", isActive);
    control.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks();
}

function findTask(taskId) {
  return tasks.find((task) => String(task.id) === String(taskId));
}

function syncSubtaskCounts(task) {
  task.subtasks = task.subtasks || [];
  task.subtasks_total = task.subtasks.length;
  task.subtasks_done = task.subtasks.filter((subtask) => Boolean(subtask.completed)).length;
}

function applyTaskCreated(createdTask) {
  if (!createdTask || createdTask.id == null) return;
  tasks = [createdTask, ...tasks];
}

function applyTaskCompletion(taskId, completed) {
  const task = findTask(taskId);
  if (task) task.completed = completed ? 1 : 0;
}

function applySubtaskCompletion(taskId, subtaskId, completed) {
  const task = findTask(taskId);
  const subtask = task?.subtasks?.find((item) => String(item.id) === String(subtaskId));
  if (!subtask) return;
  subtask.completed = completed ? 1 : 0;
  syncSubtaskCounts(task);
}

function applyTaskDeleted(taskId) {
  tasks = tasks.filter((task) => String(task.id) !== String(taskId));
}

function applySubtaskCreated(taskId, subtask) {
  const task = findTask(taskId);
  if (!task || !isSubtaskRecord(subtask, taskId)) return;
  task.subtasks = [...(task.subtasks || []), subtask];
  syncSubtaskCounts(task);
}

function applySubtaskDeleted(taskId, subtaskId) {
  const task = findTask(taskId);
  if (!task) return;
  task.subtasks = (task.subtasks || []).filter((subtask) => String(subtask.id) !== String(subtaskId));
  syncSubtaskCounts(task);
}

function captureListFocus(target) {
  const action = target.dataset.action;
  const taskItem = target.closest(".task-item");
  const taskItems = Array.from(list.querySelectorAll(".task-item"));
  const index = taskItem ? taskItems.indexOf(taskItem) : -1;
  const taskId = target.dataset.taskId || target.dataset.id;

  if (!taskId) return null;
  if (action === "toggle") return { kind: "task-toggle", taskId };
  if (action === "delete") return { kind: "task-delete", taskId, index };
  if (action === "toggle-subtask") {
    return { kind: "subtask-toggle", taskId, subtaskId: target.dataset.subtaskId };
  }
  if (action === "delete-subtask") {
    return { kind: "subtask-delete", taskId, subtaskId: target.dataset.subtaskId };
  }
  if (target.matches('[data-role="subtask-input"]')) {
    return { kind: "subtask-input", taskId };
  }
  return null;
}

function findListAction(action, attribute, value) {
  return Array.from(list.querySelectorAll(`[data-action="${action}"]`)).find(
    (element) => String(element.dataset[attribute]) === String(value),
  );
}

function findSubtaskInput(taskId) {
  return Array.from(list.querySelectorAll('[data-role="subtask-input"]')).find(
    (input) => String(input.dataset.taskId) === String(taskId),
  );
}

function restoreListFocus(focusDescriptor) {
  if (!focusDescriptor) return;

  let focusTarget;
  if (focusDescriptor.kind === "task-toggle") {
    focusTarget = findListAction("toggle", "id", focusDescriptor.taskId);
  } else if (focusDescriptor.kind === "subtask-toggle") {
    focusTarget = findListAction("toggle-subtask", "subtaskId", focusDescriptor.subtaskId);
  } else if (focusDescriptor.kind === "subtask-input") {
    focusTarget = findSubtaskInput(focusDescriptor.taskId);
  } else if (focusDescriptor.kind === "subtask-delete") {
    focusTarget = findListAction("delete-subtask", "subtaskId", focusDescriptor.subtaskId);
  } else if (focusDescriptor.kind === "task-delete") {
    focusTarget = findListAction("delete", "id", focusDescriptor.taskId);
  }

  if (!focusTarget && focusDescriptor.kind === "subtask-delete") {
    focusTarget = findSubtaskInput(focusDescriptor.taskId);
  }

  if (!focusTarget && focusDescriptor.kind === "task-delete") {
    const taskItems = Array.from(list.querySelectorAll(".task-item"));
    const fallbackIndex = Math.min(Math.max(focusDescriptor.index, 0), taskItems.length - 1);
    focusTarget = taskItems[fallbackIndex]?.querySelector('[data-action="toggle"]');
  }

  (focusTarget || titleInput).focus({ preventScroll: true });
}

function beginMutation() {
  appStatus.textContent = "";
}

function clearStatus() {
  appStatus.textContent = "";
}

function showMutationError(error) {
  console.warn(error);
  appStatus.textContent = "No se pudo guardar el cambio; no se aplicaron modificaciones.";
}

function showAcknowledgedResponseWarning() {
  appStatus.textContent = "Servidor confirmó el cambio, pero la respuesta no fue utilizable; se intentará reconciliar la lista.";
}

function showUnconfirmedReconciled() {
  appStatus.textContent = "No se pudo confirmar la operación; la lista fue sincronizada con el servidor.";
}

function showUnconfirmedReconcileFailure(error) {
  console.warn("Mutation outcome and reconciliation are unconfirmed:", error);
  appStatus.textContent = "No se pudo confirmar ni sincronizar la operación. No se volvió a enviar el cambio.";
}

function showRefreshWarning(error, responseWasAmbiguous = false) {
  console.warn("Mutation committed, but task refresh failed:", error);
  appStatus.textContent = responseWasAmbiguous
    ? "Servidor confirmó el cambio, pero no se pudo reconciliar la lista. No se volvió a enviar el cambio."
    : "Cambio guardado, pero no se pudo actualizar la lista. La vista conserva el cambio.";
}

function showLoadError(error) {
  console.warn(error);
  appStatus.textContent = "No se pudo cargar la información de tareas.";
}

function showCategoryDegradation(error) {
  console.warn("Category loading failed:", error);
  appStatus.textContent = "Las categorías no están disponibles; puedes guardar tareas sin categoría.";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title) return;

  beginMutation();
  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.textContent = "Agregando...";
  appStatus.textContent = "";

  try {
    let createdTask;
    try {
      const mutation = await acknowledgeMutation(TASKS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: document.getElementById("description").value,
          priority: document.getElementById("priority").value,
          due_date: document.getElementById("due_date").value || null,
          category_id: categorySelect.value || null,
        }),
      }, true);
      createdTask = mutation.data;
      if (mutation.decodeError || !isTaskRecord(createdTask)) {
        showAcknowledgedResponseWarning();
      }
    } catch (error) {
      if (error.unconfirmed) {
        await reconcileAfterUnconfirmedMutation();
        return;
      }
      showMutationError(error);
      return;
    }

    form.reset();
    const responseWasAmbiguous = !isTaskRecord(createdTask);
    if (!responseWasAmbiguous) {
      applyTaskCreated(createdTask);
      renderLocalTasks();
    }
    await refreshAfterMutation(undefined, responseWasAmbiguous);
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.textContent = submitButtonDefaultText;
  }
});

list.addEventListener("change", async (event) => {
  const actionTarget = event.target.closest("[data-action]");
  if (!actionTarget) return;
  const focusDescriptor = captureListFocus(actionTarget);
  const previousChecked = actionTarget.dataset.confirmedChecked === "true";
  beginMutation();

  if (actionTarget.dataset.action === "toggle") {
    try {
      await acknowledgeMutation(`${TASKS_URL}/${actionTarget.dataset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: actionTarget.checked }),
      });
    } catch (error) {
      actionTarget.checked = previousChecked;
      if (error.unconfirmed) {
        await reconcileAfterUnconfirmedMutation(focusDescriptor);
        return;
      }
      showMutationError(error);
      return;
    }
    applyTaskCompletion(actionTarget.dataset.id, actionTarget.checked);
  }

  if (actionTarget.dataset.action === "toggle-subtask") {
    try {
      await acknowledgeMutation(`${TASKS_URL}/${actionTarget.dataset.taskId}/subtasks/${actionTarget.dataset.subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: actionTarget.checked }),
      });
    } catch (error) {
      actionTarget.checked = previousChecked;
      if (error.unconfirmed) {
        await reconcileAfterUnconfirmedMutation(focusDescriptor);
        return;
      }
      showMutationError(error);
      return;
    }
    applySubtaskCompletion(actionTarget.dataset.taskId, actionTarget.dataset.subtaskId, actionTarget.checked);
  }

  renderLocalTasks(focusDescriptor);
  await refreshAfterMutation(focusDescriptor);
});

list.addEventListener("click", async (event) => {
  const actionTarget = event.target.closest("[data-action]");
  if (!actionTarget || actionTarget.dataset.action.includes("toggle")) return;
  const focusDescriptor = captureListFocus(actionTarget);
  beginMutation();

  if (actionTarget.dataset.action === "delete") {
    try {
      await acknowledgeMutation(`${TASKS_URL}/${actionTarget.dataset.id}`, { method: "DELETE" });
    } catch (error) {
      if (error.unconfirmed) {
        await reconcileAfterUnconfirmedMutation(focusDescriptor);
        return;
      }
      showMutationError(error);
      return;
    }
    applyTaskDeleted(actionTarget.dataset.id);
  }

  if (actionTarget.dataset.action === "delete-subtask") {
    try {
      await acknowledgeMutation(`${TASKS_URL}/${actionTarget.dataset.taskId}/subtasks/${actionTarget.dataset.subtaskId}`, { method: "DELETE" });
    } catch (error) {
      if (error.unconfirmed) {
        await reconcileAfterUnconfirmedMutation(focusDescriptor);
        return;
      }
      showMutationError(error);
      return;
    }
    applySubtaskDeleted(actionTarget.dataset.taskId, actionTarget.dataset.subtaskId);
  }

  renderLocalTasks(focusDescriptor);
  await refreshAfterMutation(focusDescriptor);
});

list.addEventListener("submit", async (event) => {
  if (!event.target.classList.contains("subtask-form")) return;
  event.preventDefault();
  const input = event.target.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();
  if (!title) return;
  const focusDescriptor = captureListFocus(input);
  beginMutation();

  let createdSubtask;
  try {
    const mutation = await acknowledgeMutation(`${TASKS_URL}/${event.target.dataset.taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    }, true);
    createdSubtask = mutation.data;
    if (mutation.decodeError || !isSubtaskRecord(createdSubtask, event.target.dataset.taskId)) {
      showAcknowledgedResponseWarning();
    }
  } catch (error) {
    if (error.unconfirmed) {
      await reconcileAfterUnconfirmedMutation(focusDescriptor, { taskId: event.target.dataset.taskId, title });
      return;
    }
    showMutationError(error);
    return;
  }

  const responseWasAmbiguous = !isSubtaskRecord(createdSubtask, event.target.dataset.taskId);
  if (!responseWasAmbiguous) {
    applySubtaskCreated(event.target.dataset.taskId, createdSubtask);
    renderLocalTasks(focusDescriptor);
  }
  await refreshAfterMutation(focusDescriptor, responseWasAmbiguous);
});

searchInput.addEventListener("input", () => {
  searchQuery = searchInput.value.trim().toLocaleLowerCase();
  renderTasks();
});

filterSelect.addEventListener("change", () => setFilter(filterSelect.value));
filterControls.forEach((control) => {
  control.addEventListener("click", () => setFilter(control.dataset.filter));
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    titleInput.focus();
  }
});

(async function init() {
  setCategoryFallback();
  const [categoryResult, taskResult] = await Promise.allSettled([
    loadCategories(),
    fetchTasks(),
  ]);

  if (categoryResult.status === "rejected") {
    setCategoryFallback();
    showCategoryDegradation(categoryResult.reason);
  }

  if (taskResult.status === "rejected") {
    showLoadError(taskResult.reason);
  }
})();
