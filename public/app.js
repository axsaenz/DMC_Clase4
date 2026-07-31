const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const taskSearch = document.getElementById("task-search");
const filterLabel = document.getElementById("active-filter-label");
const appStatus = document.getElementById("app-status");
const filterControls = document.querySelectorAll("[data-filter]");

const filterLabels = {
  focus: "Incomplete tasks",
  all: "All tasks",
  today: "Due today",
  important: "High-priority work",
  planned: "Planned work",
  completed: "Completed work",
};

const statusMessages = new Map();
let categories = [];
let tasks = [];
let activeFilter = "focus";
let searchQuery = "";

function isScalarId(value) {
  return typeof value === "string" || typeof value === "number";
}

function renderStatus() {
  const messages = [...statusMessages.values()];
  appStatus.hidden = messages.length === 0;
  appStatus.textContent = messages.join(" ");
  appStatus.classList.toggle("is-visible", messages.length > 0);
}

function setStatus(key, message) {
  statusMessages.set(key, message);
  renderStatus();
}

function clearStatus(key) {
  statusMessages.delete(key);
  renderStatus();
}

function errorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function requestJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`Request failed with status ${res.status}`);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("The server returned malformed data.");
  }
}

async function requestOk(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error(`Request failed with status ${res.status}`);
  }
}

function validateCategories(data) {
  if (!Array.isArray(data)) throw new Error("Categories response was not a list.");
  for (const category of data) {
    if (!category || typeof category !== "object" || !isScalarId(category.id) || typeof category.name !== "string") {
      throw new Error("Categories response was malformed.");
    }
  }
  return data;
}

function validateTasks(data) {
  if (!Array.isArray(data)) throw new Error("Tasks response was not a list.");
  for (const task of data) {
    if (!task || typeof task !== "object" || !isScalarId(task.id) || typeof task.title !== "string") {
      throw new Error("Tasks response was malformed.");
    }
    if (task.subtasks != null && !Array.isArray(task.subtasks)) {
      throw new Error("Tasks response contained malformed subtasks.");
    }
    for (const subtask of task.subtasks || []) {
      if (!subtask || typeof subtask !== "object" || !isScalarId(subtask.id) || !isScalarId(subtask.task_id) || typeof subtask.title !== "string") {
        throw new Error("Tasks response contained malformed subtask data.");
      }
    }
  }
  return data;
}

function renderCategoryOptions() {
  categorySelect.replaceChildren();
  const emptyOption = document.createElement("option");
  emptyOption.value = "";
  emptyOption.textContent = "No category";
  categorySelect.appendChild(emptyOption);

  for (const category of categories) {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    categorySelect.appendChild(option);
  }
}

async function loadCategories() {
  try {
    categories = validateCategories(await requestJson(CATEGORIES_URL));
    renderCategoryOptions();
    clearStatus("categories");
    return true;
  } catch (error) {
    categories = [];
    renderCategoryOptions();
    setStatus("categories", `Categories unavailable. ${errorMessage(error, "Try again later.")}`);
    return false;
  }
}

async function fetchTasks() {
  try {
    const nextTasks = validateTasks(await requestJson(TASKS_URL));
    tasks = nextTasks;
    renderStats(tasks);
    renderTasks(tasks);
    clearStatus("tasks");
    return true;
  } catch (error) {
    setStatus("tasks", `Tasks unavailable. ${errorMessage(error, "Try again later.")}`);
    return false;
  }
}

function renderStats(taskData) {
  const pending = taskData.filter((task) => !task.completed).length;
  const done = taskData.length - pending;
  statPending.textContent = pending;
  statPending.setAttribute("aria-label", `${pending} pending task${pending === 1 ? "" : "s"}`);
  statDone.textContent = done;
  statDone.setAttribute("aria-label", `${done} completed task${done === 1 ? "" : "s"}`);
}

function startOfToday() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

function parseDueDate(dateValue) {
  if (!dateValue) return null;
  const date = new Date(`${dateValue}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dueDayDifference(dateValue) {
  const date = parseDueDate(dateValue);
  if (!date) return null;
  return Math.round((date.getTime() - startOfToday().getTime()) / 86400000);
}

function isToday(dateValue) {
  return dueDayDifference(dateValue) === 0;
}

function dueStatus(dateValue) {
  const difference = dueDayDifference(dateValue);
  if (difference == null) return { relative: dateValue || "", className: "" };
  if (difference < 0) return { relative: difference === -1 ? "Yesterday" : "Overdue", className: "is-overdue" };
  if (difference === 0) return { relative: "Today", className: "is-urgent" };
  if (difference === 1) return { relative: "Tomorrow", className: "is-urgent" };
  return {
    relative: new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(parseDueDate(dateValue)),
    className: "",
  };
}

function formatDueDate(dateValue) {
  const date = parseDueDate(dateValue);
  if (!date) return dateValue || "";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

function taskMatchesFilter(task) {
  if (activeFilter === "focus") return !task.completed;
  if (activeFilter === "today") return isToday(task.due_date);
  if (activeFilter === "important") return task.priority === "high";
  if (activeFilter === "planned") return Boolean(task.due_date);
  if (activeFilter === "completed") return Boolean(task.completed);
  return true;
}

function taskMatchesSearch(task) {
  if (!searchQuery) return true;
  const haystack = [
    task.title,
    task.description,
    task.category_name,
    ...(Array.isArray(task.subtasks) ? task.subtasks.map((subtask) => subtask.title) : []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
  return haystack.includes(searchQuery);
}

function renderTasks(taskData) {
  list.replaceChildren();
  filterLabel.textContent = filterLabels[activeFilter];

  const visibleTasks = taskData.filter((task) => taskMatchesFilter(task) && taskMatchesSearch(task));
  if (visibleTasks.length === 0) {
    const emptyState = document.createElement("li");
    emptyState.className = "empty-state";
    emptyState.textContent = taskData.length === 0 ? "No tasks yet. Add one to get started." : "No tasks match this view.";
    list.appendChild(emptyState);
    return;
  }

  for (const task of visibleTasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function createBadge(text, className, color) {
  const badge = document.createElement("span");
  badge.className = `badge ${className}`;
  badge.textContent = text;
  if (color) badge.style.setProperty("--tag-color", color);
  return badge;
}

function renderTaskItem(task) {
  const due = dueStatus(task.due_date);
  const li = document.createElement("li");
  li.dataset.taskId = task.id;
  li.className = `task-item priority-${task.priority} ${task.completed ? "completed" : ""} ${due.className}`;

  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = Boolean(task.completed);
  toggle.className = "task-toggle";
  toggle.dataset.action = "toggle";
  toggle.dataset.id = task.id;
  toggle.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Mark complete"} task: ${task.title}`);
  li.appendChild(toggle);

  const content = document.createElement("div");
  content.className = "task-content";

  const mainRow = document.createElement("div");
  mainRow.className = "task-main-row";

  const details = document.createElement("div");
  details.className = "task-details";

  const titleRow = document.createElement("div");
  titleRow.className = "task-title-row";
  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;
  titleRow.appendChild(title);

  const priorityLabels = { low: "Low", medium: "Medium", high: "High" };
  titleRow.appendChild(createBadge(priorityLabels[task.priority] || "Priority", `priority-badge priority-${task.priority}`));
  if (task.category_name) {
    titleRow.appendChild(createBadge(task.category_name, "category-badge", task.category_color));
  }
  details.appendChild(titleRow);

  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description;
    details.appendChild(description);
  }

  const meta = document.createElement("div");
  meta.className = `task-meta ${due.className}`;
  if (task.due_date) {
    const dueLabel = document.createElement("strong");
    dueLabel.textContent = due.relative;
    const dueTime = document.createElement("time");
    dueTime.dateTime = task.due_date;
    dueTime.textContent = formatDueDate(task.due_date);
    meta.append(dueLabel, dueTime);
  }
  mainRow.append(details, meta);
  content.appendChild(mainRow);

  const progressPct = task.subtasks_total > 0
    ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
    : null;
  if (progressPct !== null) {
    const progressBar = document.createElement("div");
    progressBar.className = "progress-bar";
    progressBar.setAttribute("role", "progressbar");
    progressBar.setAttribute("aria-valuemin", "0");
    progressBar.setAttribute("aria-valuemax", "100");
    progressBar.setAttribute("aria-valuenow", String(progressPct));
    progressBar.setAttribute("aria-label", "Subtask completion");
    const progressFill = document.createElement("div");
    progressFill.className = "progress-fill";
    progressFill.style.width = `${progressPct}%`;
    progressBar.appendChild(progressFill);
    content.appendChild(progressBar);

    const progressLabel = document.createElement("div");
    progressLabel.className = "progress-label";
    progressLabel.textContent = `${task.subtasks_done}/${task.subtasks_total} subtasks`;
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
  const subtaskInput = document.createElement("input");
  subtaskInput.type = "text";
  subtaskInput.placeholder = "Add subtask...";
  subtaskInput.setAttribute("aria-label", `Add subtask to ${task.title}`);
  subtaskInput.dataset.role = "subtask-input";
  const subtaskButton = document.createElement("button");
  subtaskButton.type = "submit";
  subtaskButton.textContent = "+";
  subtaskButton.setAttribute("aria-label", `Add subtask to ${task.title}`);
  subtaskForm.append(subtaskInput, subtaskButton);
  content.appendChild(subtaskForm);

  li.appendChild(content);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete";
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.id = task.id;
  deleteButton.textContent = "Delete";
  deleteButton.setAttribute("aria-label", `Delete task: ${task.title}`);
  actions.appendChild(deleteButton);
  li.appendChild(actions);

  return li;
}

function renderSubtaskItem(subtask) {
  const item = document.createElement("li");
  item.dataset.subtaskId = subtask.id;
  item.className = `subtask-item ${subtask.completed ? "completed" : ""}`;

  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.checked = Boolean(subtask.completed);
  toggle.dataset.action = "toggle-subtask";
  toggle.dataset.taskId = subtask.task_id;
  toggle.dataset.subtaskId = subtask.id;
  toggle.setAttribute("aria-label", `${subtask.completed ? "Mark incomplete" : "Mark complete"} subtask: ${subtask.title}`);

  const title = document.createElement("span");
  title.textContent = subtask.title;

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete-subtask";
  deleteButton.dataset.taskId = subtask.task_id;
  deleteButton.dataset.subtaskId = subtask.id;
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Delete subtask: ${subtask.title}`);

  item.append(toggle, title, deleteButton);
  return item;
}

function updateFilterControls() {
  for (const control of filterControls) {
    const isActive = control.dataset.filter === activeFilter;
    control.classList.toggle("is-active", isActive);
    if (isActive) control.setAttribute("aria-current", "page");
    else control.removeAttribute("aria-current");
  }
}

function findControl(action, value, attribute = "id") {
  return [...list.querySelectorAll(`[data-action="${action}"]`)].find((control) => control.dataset[attribute] === String(value));
}

function findSubtaskInput(taskId) {
  const formForTask = [...list.querySelectorAll(".subtask-form")]
    .find((subtaskForm) => subtaskForm.dataset.taskId === String(taskId));
  return formForTask?.querySelector('[data-role="subtask-input"]') || null;
}

function nearbyTaskId(item) {
  const next = item.nextElementSibling || item.previousElementSibling;
  return next?.dataset.taskId || null;
}

function nearbySubtaskId(item) {
  const next = item.nextElementSibling || item.previousElementSibling;
  return next?.dataset.subtaskId || null;
}

function captureFocus(target) {
  const action = target.dataset.action;
  if (action === "toggle" || action === "delete") {
    return {
      action,
      id: target.dataset.id,
      fallbackTaskId: nearbyTaskId(target.closest(".task-item")),
    };
  }
  if (action === "toggle-subtask" || action === "delete-subtask") {
    return {
      action,
      taskId: target.dataset.taskId,
      subtaskId: target.dataset.subtaskId,
      fallbackSubtaskId: nearbySubtaskId(target.closest(".subtask-item")),
    };
  }
  return { action: "subtask-create", taskId: target.closest(".subtask-form")?.dataset.taskId };
}

function restoreFocus(descriptor) {
  if (!descriptor) return;
  let control = null;
  if (descriptor.action === "toggle") control = findControl("toggle", descriptor.id);
  if (descriptor.action === "toggle-subtask") control = findControl("toggle-subtask", descriptor.subtaskId, "subtaskId");
  if (descriptor.action === "delete" && descriptor.fallbackTaskId) control = findControl("toggle", descriptor.fallbackTaskId);
  if (descriptor.action === "delete-subtask" && descriptor.fallbackSubtaskId) {
    control = findControl("toggle-subtask", descriptor.fallbackSubtaskId, "subtaskId");
  }
  if ((descriptor.action === "delete-subtask" || descriptor.action === "subtask-create") && !control) {
    control = findSubtaskInput(descriptor.taskId);
  }
  if (!control && (descriptor.action === "subtask-create" || descriptor.action === "create")) control = document.getElementById("title");
  if (!control) control = list.querySelector('[data-action="toggle"]') || document.getElementById("title");
  control?.focus();
}

async function refreshAfterMutation(descriptor) {
  const refreshed = await fetchTasks();
  if (!refreshed) {
    setStatus("refresh", "The change was saved, but the task list could not be refreshed. The visible view may be stale.");
    return false;
  }
  clearStatus("refresh");
  restoreFocus(descriptor);
  return true;
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonText = submitButton.querySelector("span:last-child");
const submitButtonDefaultText = submitButtonText.textContent;

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButtonText.textContent = "Adding...";

  try {
    await requestOk(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });
    clearStatus("create");
    form.reset();
    await refreshAfterMutation({ action: "create" });
  } catch (error) {
    setStatus("create", `Task could not be created. ${errorMessage(error, "Try again later.")}`);
    document.getElementById("title").focus();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButtonText.textContent = submitButtonDefaultText;
  }
});

list.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || !list.contains(target)) return;

  const { action, id, taskId, subtaskId } = target.dataset;
  const isCheckboxMutation = action === "toggle" || action === "toggle-subtask";
  if (isCheckboxMutation && target.dataset.pending === "true") return;

  const descriptor = captureFocus(target);
  const checkedBefore = isCheckboxMutation && target.matches('input[type="checkbox"]') ? !target.checked : null;
  let rejected = false;

  if (isCheckboxMutation) {
    target.dataset.pending = "true";
    target.disabled = true;
    target.setAttribute("aria-busy", "true");
  }

  try {
    if (action === "toggle") {
      await requestOk(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: target.checked }),
      });
      clearStatus("task-mutation");
    } else if (action === "delete") {
      await requestOk(`${TASKS_URL}/${id}`, { method: "DELETE" });
      clearStatus("task-mutation");
    } else if (action === "toggle-subtask") {
      await requestOk(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: target.checked }),
      });
      clearStatus("subtask-mutation");
    } else if (action === "delete-subtask") {
      await requestOk(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
      clearStatus("subtask-mutation");
    } else {
      return;
    }
    await refreshAfterMutation(descriptor);
  } catch (error) {
    rejected = true;
    if (checkedBefore !== null && target.isConnected) target.checked = checkedBefore;
    const key = action.includes("subtask") ? "subtask-mutation" : "task-mutation";
    setStatus(key, `${action.includes("delete") ? "Item could not be deleted." : "Item could not be updated."} ${errorMessage(error, "Try again later.")}`);
  } finally {
    if (isCheckboxMutation) {
      target.disabled = false;
      delete target.dataset.pending;
      target.removeAttribute("aria-busy");
    }
    if (rejected && target.isConnected) target.focus();
  }
});

list.addEventListener("submit", async (event) => {
  if (!event.target.classList.contains("subtask-form")) return;
  event.preventDefault();

  const subtaskForm = event.target;
  const taskId = subtaskForm.dataset.taskId;
  const input = subtaskForm.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();
  if (!title) return;

  const descriptor = captureFocus(input);
  try {
    await requestOk(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    clearStatus("subtask-mutation");
    await refreshAfterMutation(descriptor);
  } catch (error) {
    setStatus("subtask-mutation", `Subtask could not be created. ${errorMessage(error, "Try again later.")}`);
    input.focus();
  }
});

for (const control of filterControls) {
  control.addEventListener("click", () => {
    activeFilter = control.dataset.filter;
    updateFilterControls();
    renderTasks(tasks);
  });
}

taskSearch.addEventListener("input", () => {
  searchQuery = taskSearch.value.trim().toLocaleLowerCase();
  renderTasks(tasks);
});

updateFilterControls();
renderCategoryOptions();
void loadCategories();
void fetchTasks();
