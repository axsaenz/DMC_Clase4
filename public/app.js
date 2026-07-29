const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const titleInput = document.getElementById("title");
const searchInput = document.getElementById("task-search");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const statusMessage = document.getElementById("status-message");

let categories = [];
let tasks = [];
let activeFilter = "all";
let searchQuery = "";
const taskMutationQueues = new Map();
const expandedTaskIds = new Set();

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  if (!res.ok) throw new Error("No se pudieron cargar las categorías");

  categories = await res.json();
  categorySelect.replaceChildren();
  categorySelect.disabled = false;

  const emptyOption = document.createElement("option");
  emptyOption.value = "";
  emptyOption.textContent = "Sin categoría";
  categorySelect.appendChild(emptyOption);

  for (const category of categories) {
    const option = document.createElement("option");
    option.value = String(category.id);
    option.textContent = String(category.name ?? "");
    categorySelect.appendChild(option);
  }
}

function setCategoryFallback() {
  categorySelect.replaceChildren();
  const emptyOption = document.createElement("option");
  emptyOption.value = "";
  emptyOption.textContent = "Sin categoría";
  categorySelect.appendChild(emptyOption);
  categorySelect.disabled = false;
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  if (!res.ok) throw new Error("No se pudieron cargar las tareas");

  tasks = await res.json();
  renderStats(tasks);
  renderTasks(tasks);
}

function announce(message, kind = "") {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-error", kind === "error");
}

async function refreshTasksAfterMutation(focusToken, successMessage) {
  try {
    await fetchTasks();
    announce(successMessage);
  } catch {
    renderStats(tasks);
    renderTasks(tasks);
    announce(`${successMessage} La lista no pudo actualizarse; se muestra el estado confirmado localmente.`, "error");
  }
  restoreFocus(focusToken);
}

function renderStats(taskItems) {
  const pending = taskItems.filter((task) => !task.completed).length;
  const done = taskItems.length - pending;
  statPending.textContent = `${pending} pendiente${pending === 1 ? "" : "s"}`;
  statDone.textContent = `${done} completada${done === 1 ? "" : "s"}`;
}

function renderTasks(taskItems) {
  list.replaceChildren();
  const visibleTasks = getVisibleTasks(taskItems);

  if (visibleTasks.length === 0) {
    const emptyState = document.createElement("li");
    emptyState.className = "empty-state";
    emptyState.textContent = taskItems.length === 0
      ? "No hay tareas todavía. ¡Agrega una!"
      : "No hay tareas que coincidan con esta vista.";
    list.appendChild(emptyState);
    return;
  }

  for (const task of visibleTasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function getVisibleTasks(taskItems) {
  const query = searchQuery.trim().toLocaleLowerCase();

  return taskItems.filter((task) => {
    const matchesFilter = activeFilter === "all"
      || (activeFilter === "pending" && !task.completed)
      || (activeFilter === "today" && isDueToday(task.due_date))
      || (activeFilter === "planned" && Boolean(task.due_date) && !task.completed)
      || (activeFilter === "completed" && Boolean(task.completed));

    if (!matchesFilter) return false;
    if (!query) return true;

    const searchableText = [task.title, task.description, task.category_name]
      .map((value) => String(value ?? ""))
      .join(" ")
      .toLocaleLowerCase();
    return searchableText.includes(query);
  });
}

function isDueToday(value) {
  const date = String(value ?? "").slice(0, 10);
  const today = new Date();
  const todayKey = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  return date === todayKey;
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item priority-${safeClassToken(task.priority)}${task.completed ? " completed" : ""}`;

  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = Boolean(task.completed);
  toggle.dataset.action = "toggle";
  toggle.dataset.id = String(task.id);
  toggle.setAttribute("aria-label", `${task.completed ? "Marcar como pendiente" : "Completar"}: ${String(task.title ?? "tarea")}`);
  li.appendChild(toggle);

  const content = document.createElement("div");
  content.className = "task-content";

  const titleRow = document.createElement("div");
  titleRow.className = "task-title-row";
  const taskTitle = document.createElement("span");
  taskTitle.className = "task-title";
  taskTitle.textContent = String(task.title ?? "");
  titleRow.appendChild(taskTitle);

  if (task.category_name) {
    const categoryBadge = document.createElement("span");
    categoryBadge.className = "badge";
    categoryBadge.textContent = String(task.category_name);
    const color = safeCategoryColor(task.category_color);
    if (color) categoryBadge.style.setProperty("--badge-color", color);
    titleRow.appendChild(categoryBadge);
  }
  content.appendChild(titleRow);

  if (task.description) {
    const description = document.createElement("div");
    description.className = "task-description";
    description.textContent = String(task.description);
    content.appendChild(description);
  }

  if (task.due_date) {
    const meta = document.createElement("div");
    meta.className = "task-meta";
    meta.textContent = `Vence: ${String(task.due_date)}`;
    content.appendChild(meta);
  }

  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const subtasksTotal = Number(task.subtasks_total ?? subtasks.length);
  const subtasksDone = Number(task.subtasks_done ?? subtasks.filter((subtask) => subtask.completed).length);
  const progressPct = subtasksTotal > 0
    ? Math.round((subtasksDone / subtasksTotal) * 100)
    : null;

  if (progressPct !== null) {
    const progressBar = document.createElement("div");
    progressBar.className = "progress-bar";
    progressBar.setAttribute("role", "progressbar");
    progressBar.setAttribute("aria-valuemin", "0");
    progressBar.setAttribute("aria-valuemax", "100");
    progressBar.setAttribute("aria-valuenow", String(Math.min(100, Math.max(0, progressPct))));
    progressBar.setAttribute("aria-label", "Progreso de subtareas");
    const progressFill = document.createElement("div");
    progressFill.className = "progress-fill";
    progressFill.style.width = `${Math.min(100, Math.max(0, progressPct))}%`;
    progressBar.appendChild(progressFill);
    content.appendChild(progressBar);

    const progressLabel = document.createElement("div");
    progressLabel.className = "progress-label";
    progressLabel.textContent = `${subtasksDone}/${subtasksTotal} subtareas`;
    content.appendChild(progressLabel);
  }

  const subtaskDetails = document.createElement("details");
  subtaskDetails.className = "task-details";
  subtaskDetails.open = expandedTaskIds.has(String(task.id));

  const subtaskSummary = document.createElement("summary");
  subtaskSummary.className = "task-details-summary";
  const updateSubtaskSummary = () => {
    const verb = subtaskDetails.open ? "Ocultar" : "Mostrar";
    subtaskSummaryHint.textContent = subtaskDetails.open ? "Ocultar" : "Ver detalles";
    subtaskSummary.setAttribute(
      "aria-label",
      `${verb} subtareas de ${String(task.title ?? "tarea")}: ${subtasksDone} de ${subtasksTotal} completadas`,
    );
  };
  subtaskDetails.addEventListener("toggle", () => {
    if (subtaskDetails.open) {
      expandedTaskIds.add(String(task.id));
    } else {
      expandedTaskIds.delete(String(task.id));
    }
    updateSubtaskSummary();
  });
  const subtaskSummaryLabel = document.createElement("span");
  subtaskSummaryLabel.className = "task-details-label";
  subtaskSummaryLabel.textContent = "Subtareas";
  const subtaskSummaryCount = document.createElement("span");
  subtaskSummaryCount.className = "task-details-count";
  subtaskSummaryCount.textContent = `${subtasksDone}/${subtasksTotal}`;
  const subtaskSummaryHint = document.createElement("span");
  subtaskSummaryHint.className = "task-details-hint";
  subtaskSummaryHint.textContent = "Ver detalles";
  subtaskSummary.append(subtaskSummaryLabel, subtaskSummaryCount, subtaskSummaryHint);
  updateSubtaskSummary();
  subtaskDetails.appendChild(subtaskSummary);

  const subtaskList = document.createElement("ul");
  subtaskList.className = "subtask-list";
  subtaskList.dataset.taskId = String(task.id);
  for (const subtask of subtasks) {
    subtaskList.appendChild(renderSubtaskItem(subtask));
  }
  subtaskDetails.appendChild(subtaskList);

  const subtaskForm = document.createElement("form");
  subtaskForm.className = "subtask-form";
  subtaskForm.dataset.taskId = String(task.id);
  const subtaskInput = document.createElement("input");
  subtaskInput.type = "text";
  subtaskInput.placeholder = "Agregar subtarea...";
  subtaskInput.dataset.role = "subtask-input";
  subtaskInput.setAttribute("aria-label", `Nueva subtarea para ${String(task.title ?? "tarea")}`);
  const subtaskButton = document.createElement("button");
  subtaskButton.type = "submit";
  subtaskButton.textContent = "+";
  subtaskButton.setAttribute("aria-label", "Agregar subtarea");
  subtaskForm.append(subtaskInput, subtaskButton);
  subtaskDetails.appendChild(subtaskForm);
  content.appendChild(subtaskDetails);

  li.appendChild(content);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.id = String(task.id);
  deleteButton.textContent = "Eliminar";
  deleteButton.setAttribute("aria-label", `Eliminar tarea: ${String(task.title ?? "tarea")}`);
  actions.appendChild(deleteButton);
  li.appendChild(actions);

  return li;
}

function renderSubtaskItem(subtask) {
  const item = document.createElement("li");
  item.className = `subtask-item${subtask.completed ? " completed" : ""}`;

  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = Boolean(subtask.completed);
  toggle.dataset.action = "toggle-subtask";
  toggle.dataset.taskId = String(subtask.task_id);
  toggle.dataset.subtaskId = String(subtask.id);
  toggle.setAttribute("aria-label", `${subtask.completed ? "Marcar como pendiente" : "Completar"} subtarea: ${String(subtask.title ?? "subtarea")}`);

  const label = document.createElement("span");
  label.textContent = String(subtask.title ?? "");

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete-subtask";
  deleteButton.dataset.taskId = String(subtask.task_id);
  deleteButton.dataset.subtaskId = String(subtask.id);
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Eliminar subtarea: ${String(subtask.title ?? "subtarea")}`);

  item.append(toggle, label, deleteButton);
  return item;
}

function safeClassToken(value) {
  return /^(low|medium|high)$/.test(String(value)) ? String(value) : "medium";
}

function safeCategoryColor(value) {
  const color = String(value ?? "").trim();
  return /^#[0-9a-f]{3,8}$/i.test(color) ? color : "";
}

function captureFocus(control) {
  if (!control || document.activeElement !== control) return null;

  if (control.matches('[data-role="subtask-input"]')) {
    return { type: "subtask-input", taskId: control.closest(".subtask-form")?.dataset.taskId };
  }

  const { action, id, taskId, subtaskId } = control.dataset;
  if (action === "toggle") return { type: "task-toggle", id };
  if (action === "toggle-subtask") return { type: "subtask-toggle", taskId, subtaskId };
  if (action === "delete") return { type: "deleted-item" };
  if (action === "delete-subtask") return { type: "deleted-item" };
  if (control === searchInput) return { type: "search" };
  return null;
}

function findActionControl(action, predicate) {
  return Array.from(list.querySelectorAll(`[data-action="${action}"]`)).find(predicate);
}

function restoreFocus(focusToken) {
  if (!focusToken) return;

  let target = null;
  if (focusToken.type === "search" || focusToken.type === "deleted-item") {
    target = searchInput;
  } else if (focusToken.type === "task-toggle") {
    target = findActionControl("toggle", (control) => control.dataset.id === String(focusToken.id));
  } else if (focusToken.type === "subtask-toggle") {
    target = findActionControl(
      "toggle-subtask",
      (control) => control.dataset.taskId === String(focusToken.taskId)
        && control.dataset.subtaskId === String(focusToken.subtaskId),
    );
  } else if (focusToken.type === "subtask-input") {
    target = Array.from(list.querySelectorAll('[data-role="subtask-input"]')).find(
      (input) => input.closest(".subtask-form")?.dataset.taskId === String(focusToken.taskId),
    );
  }

  (target || searchInput).focus({ preventScroll: true });
}

function recoverToggleFailure(focusToken, message) {
  renderStats(tasks);
  renderTasks(tasks);
  restoreFocus(focusToken);
  announce(message, "error");
}

function replaceTask(updatedTask) {
  if (!updatedTask || updatedTask.id == null) return false;
  const taskId = String(updatedTask.id);
  const existingIndex = tasks.findIndex((task) => String(task.id) === taskId);
  if (existingIndex === -1) {
    tasks = [...tasks, updatedTask];
  } else {
    tasks = tasks.map((task, index) => (index === existingIndex ? updatedTask : task));
  }
  return true;
}

function updateSubtaskInState(updatedSubtask) {
  if (!updatedSubtask || updatedSubtask.id == null) return false;
  let updated = false;
  tasks = tasks.map((task) => {
    if (String(task.id) !== String(updatedSubtask.task_id)) return task;
    updated = true;
    const subtasks = (Array.isArray(task.subtasks) ? task.subtasks : []).map((subtask) => (
      String(subtask.id) === String(updatedSubtask.id) ? updatedSubtask : subtask
    ));
    return {
      ...task,
      subtasks,
      subtasks_total: subtasks.length,
      subtasks_done: subtasks.filter((subtask) => subtask.completed).length,
    };
  });
  return updated;
}

function addSubtaskToState(subtask) {
  if (!subtask || subtask.task_id == null) return false;
  let updated = false;
  tasks = tasks.map((task) => {
    if (String(task.id) !== String(subtask.task_id)) return task;
    updated = true;
    const subtasks = [...(Array.isArray(task.subtasks) ? task.subtasks : []), subtask];
    return {
      ...task,
      subtasks,
      subtasks_total: subtasks.length,
      subtasks_done: subtasks.filter((item) => item.completed).length,
    };
  });
  return updated;
}

function removeTaskFromState(taskId) {
  expandedTaskIds.delete(String(taskId));
  tasks = tasks.filter((task) => String(task.id) !== String(taskId));
}

function removeSubtaskFromState(taskId, subtaskId) {
  tasks = tasks.map((task) => {
    if (String(task.id) !== String(taskId)) return task;
    const subtasks = (Array.isArray(task.subtasks) ? task.subtasks : [])
      .filter((subtask) => String(subtask.id) !== String(subtaskId));
    return {
      ...task,
      subtasks,
      subtasks_total: subtasks.length,
      subtasks_done: subtasks.filter((subtask) => subtask.completed).length,
    };
  });
}

async function requestMutation(url, options, errorMessage, expectsJson = false) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(errorMessage);
  if (!expectsJson) return null;

  try {
    return await res.json();
  } catch {
    throw new Error(errorMessage);
  }
}

function queueTaskMutation(taskId, operation) {
  const key = String(taskId);
  const previous = taskMutationQueues.get(key) || Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(operation)
    .catch(() => {
      announce("No se pudo completar la actualización de la tarea.", "error");
    });

  taskMutationQueues.set(key, next);
  return next.finally(() => {
    if (taskMutationQueues.get(key) === next) taskMutationQueues.delete(key);
  });
}

function setFilter(filter) {
  activeFilter = ["all", "pending", "today", "planned", "completed"].includes(filter) ? filter : "all";
  document.querySelectorAll("[data-filter]").forEach((button) => {
    const isActive = button.dataset.filter === activeFilter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks(tasks);
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.querySelector("span").textContent;

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.querySelector("span").textContent = "Agregando...";

  try {
    const createdTask = await requestMutation(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: titleInput.value,
        description,
        priority,
        due_date,
        category_id,
      }),
    }, "No se pudo agregar la tarea", true);
    if (!replaceTask(createdTask)) throw new Error("No se pudo confirmar la tarea creada");
    form.reset();
    await refreshTasksAfterMutation(null, "Tarea agregada.");
  } catch {
    announce("No se pudo agregar la tarea. Los datos del formulario se conservaron.", "error");
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.querySelector("span").textContent = submitButtonDefaultText;
  }
});

list.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;

  const { action, id, taskId, subtaskId } = control.dataset;
  if (action === "toggle") {
    const focusToken = captureFocus(control);
    const completed = control.checked;
    return queueTaskMutation(id, async () => {
      try {
        const updatedTask = await requestMutation(`${TASKS_URL}/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed }),
        }, "No se pudo actualizar la tarea", true);
        if (!replaceTask(updatedTask)) throw new Error("No se pudo confirmar la tarea actualizada");
        await refreshTasksAfterMutation(focusToken, "Tarea actualizada.");
      } catch {
        recoverToggleFailure(focusToken, "No se pudo actualizar la tarea; se restauró el último estado confirmado.");
      }
    });
  }

  if (action === "delete") {
    const focusToken = captureFocus(control);
    return queueTaskMutation(id, async () => {
      try {
        await requestMutation(`${TASKS_URL}/${id}`, { method: "DELETE" }, "No se pudo eliminar la tarea");
        removeTaskFromState(id);
        await refreshTasksAfterMutation(focusToken, "Tarea eliminada.");
      } catch {
        announce("No se pudo eliminar la tarea; no se modificó la vista.", "error");
      }
    });
  }

  if (action === "toggle-subtask") {
    const focusToken = captureFocus(control);
    const completed = control.checked;
    return queueTaskMutation(taskId, async () => {
      try {
        const updatedSubtask = await requestMutation(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed }),
        }, "No se pudo actualizar la subtarea", true);
        if (!updateSubtaskInState(updatedSubtask)) throw new Error("No se pudo confirmar la subtarea actualizada");
        await refreshTasksAfterMutation(focusToken, "Subtarea actualizada.");
      } catch {
        recoverToggleFailure(focusToken, "No se pudo actualizar la subtarea; se restauró el último estado confirmado.");
      }
    });
  }

  if (action === "delete-subtask") {
    const focusToken = captureFocus(control);
    return queueTaskMutation(taskId, async () => {
      try {
        await requestMutation(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" }, "No se pudo eliminar la subtarea");
        removeSubtaskFromState(taskId, subtaskId);
        await refreshTasksAfterMutation(focusToken, "Subtarea eliminada.");
      } catch {
        announce("No se pudo eliminar la subtarea; no se modificó la vista.", "error");
      }
    });
  }
});

list.addEventListener("submit", async (event) => {
  if (!event.target.classList.contains("subtask-form")) return;
  event.preventDefault();

  const taskId = event.target.dataset.taskId;
  const input = event.target.querySelector('[data-role="subtask-input"]');
  const subtaskTitle = input.value.trim();
  if (!subtaskTitle) return;

  const focusToken = { type: "subtask-input", taskId };
  return queueTaskMutation(taskId, async () => {
    try {
      const subtask = await requestMutation(`${TASKS_URL}/${taskId}/subtasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: subtaskTitle }),
      }, "No se pudo agregar la subtarea", true);
      if (!addSubtaskToState(subtask)) throw new Error("No se pudo confirmar la subtarea creada");
      input.value = "";
      await refreshTasksAfterMutation(focusToken, "Subtarea agregada.");
    } catch {
      announce("No se pudo agregar la subtarea. El texto se conservó.", "error");
    }
  });
});

searchInput.addEventListener("input", (event) => {
  searchQuery = event.target.value;
  renderTasks(tasks);
});

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

document.querySelector("[data-focus-search]").addEventListener("click", () => {
  searchInput.focus();
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    titleInput.focus();
  }
});

(async function init() {
  const [categoriesResult, tasksResult] = await Promise.allSettled([
    loadCategories(),
    fetchTasks(),
  ]);
  const categoriesFailed = categoriesResult.status === "rejected";
  const tasksFailed = tasksResult.status === "rejected";
  const categoryMessage = "Las categorías no están disponibles; solo puedes usar Sin categoría.";
  const taskMessage = "No se pudieron cargar las tareas. Intenta actualizar la página.";

  if (categoriesFailed) setCategoryFallback();

  if (categoriesFailed && tasksFailed) {
    announce(`${categoryMessage} ${taskMessage}`, "error");
  } else if (categoriesFailed) {
    announce(categoryMessage, "error");
  } else if (tasksFailed) {
    announce(taskMessage, "error");
  }
})();
