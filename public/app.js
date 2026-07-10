const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const searchInput = document.getElementById("search");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const headTitle = document.getElementById("head-title");
const headSub = document.getElementById("head-sub");
const submitButton = document.getElementById("submit-btn");
const submitButtonDefaultLabel = submitButton.querySelector("span:last-child").textContent;
const newTaskHint = document.getElementById("new-task-hint");

let categories = [];
let allTasks = [];
let activeFilter = "all";
let editingTaskId = null;

const FILTER_LABELS = {
  all: "All Tasks",
  important: "Important",
  today: "Today's Tasks",
  assigned: "Assigned Tasks",
  completed: "Completed Tasks",
  archive: "Archive",
  trash: "Trash",
};

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();
  renderCategoryOptions();
}

function renderCategoryOptions() {
  categorySelect.innerHTML =
    '<option value="">No category</option>' +
    categories
      .map(
        (c) =>
          `<option value="${c.id}">${escapeHtml(c.name)}</option>`
      )
      .join("");
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  allTasks = await res.json();
  render();
}

function priorityChip(task) {
  if (task.completed) return "";
  if (task.priority === "high") {
    return `<span class="chip chip--urgent">Urgent</span>`;
  }
  if (task.priority === "low") {
    return `<span class="chip chip--team">Low</span>`;
  }
  return "";
}

function categoryChip(task) {
  if (!task.category_name) return "";
  const bg = task.category_color || "var(--color-primary)";
  return `<span class="chip" style="background:${bg};color:#fff">${escapeHtml(task.category_name)}</span>`;
}

function formatDue(task) {
  if (!task.due_date) return null;
  const [y, m, d] = task.due_date.split("-").map(Number);
  if (!y) return null;
  const due = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isUrgent = due < today;
  const dayName = due.toLocaleDateString("en-US", { weekday: "long" });
  const dateStr = due.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return { day: dayName, date: dateStr, isUrgent };
}

function isToday(task) {
  if (!task.due_date) return false;
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  return task.due_date === `${yyyy}-${mm}-${dd}`;
}

function applyFilter(tasks) {
  const q = (searchInput.value || "").trim().toLowerCase();
  let filtered = tasks;

  switch (activeFilter) {
    case "important":
      filtered = filtered.filter((t) => !t.completed && t.priority === "high");
      break;
    case "today":
      filtered = filtered.filter((t) => !t.completed && isToday(t));
      break;
    case "assigned":
      filtered = filtered.filter((t) => !t.completed && t.category_id);
      break;
    case "completed":
      filtered = filtered.filter((t) => t.completed);
      break;
    case "archive":
    case "trash":
      filtered = [];
      break;
  }

  if (q) {
    filtered = filtered.filter(
      (t) =>
        (t.title || "").toLowerCase().includes(q) ||
        (t.description || "").toLowerCase().includes(q)
    );
  }

  return filtered;
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function renderSidebarCounts(tasks) {
  const counts = {
    all: tasks.length,
    important: tasks.filter((t) => !t.completed && t.priority === "high").length,
    today: tasks.filter((t) => !t.completed && isToday(t)).length,
    assigned: tasks.filter((t) => !t.completed && t.category_id).length,
    completed: tasks.filter((t) => t.completed).length,
  };
  for (const key of Object.keys(counts)) {
    const el = document.querySelector(`[data-count="${key}"]`);
    if (el) el.textContent = counts[key];
  }
}

function renderHead() {
  if (activeFilter === "archive" || activeFilter === "trash") {
    headTitle.textContent = FILTER_LABELS[activeFilter];
    headSub.textContent = "This area is reserved for future use.";
    return;
  }
  headTitle.textContent = "Daily Focus";
  const hour = new Date().getHours();
  if (activeFilter !== "all") {
    headSub.textContent = `Showing ${FILTER_LABELS[activeFilter]}.`;
  } else if (hour < 12) {
    headSub.textContent = "Good morning. Here is your executive summary.";
  } else if (hour < 18) {
    headSub.textContent = "Focus on what matters this afternoon.";
  } else {
    headSub.textContent = "Reviewing your end-of-day accomplishments.";
  }
}

function render() {
  renderSidebarCounts(allTasks);
  renderStats(allTasks);
  renderHead();
  renderTasks(applyFilter(allTasks));
}

function renderEmpty(filteredCount) {
  if (activeFilter === "archive" || activeFilter === "trash") {
    return `
      <div class="empty">
        <span class="material-symbols-outlined">inbox</span>
        <div><strong>${FILTER_LABELS[activeFilter]} is empty</strong></div>
        <div class="empty__hint">Reserved for future use.</div>
      </div>
    `;
  }
  if (allTasks.length === 0) {
    return `
      <div class="empty">
        <span class="material-symbols-outlined">checklist</span>
        <div><strong>No tasks yet</strong></div>
        <div class="empty__hint">Use the form above to add your first task.</div>
      </div>
    `;
  }
  return `
    <div class="empty">
      <span class="material-symbols-outlined">search_off</span>
      <div><strong>No tasks match this filter</strong></div>
      <div class="empty__hint">Try a different view or clear the search.</div>
    </div>
  `;
}

function renderTasks(tasks) {
  list.innerHTML = "";
  if (tasks.length === 0) {
    list.innerHTML = renderEmpty();
    return;
  }
  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask ${subtask.completed ? "is-done" : ""}" data-subtask-id="${subtask.id}">
      <span class="subtask__check ${subtask.completed ? "is-checked" : ""}" data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" role="button" tabindex="0" aria-label="Toggle subtask">
        <span class="material-symbols-outlined">check</span>
      </span>
      <span class="subtask__title">${escapeHtml(subtask.title)}</span>
      <button class="subtask__remove" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Delete subtask" title="Delete subtask">×</button>
    </li>
  `;
}

function renderTaskItem(task) {
  if (editingTaskId === task.id) {
    return renderTaskEditItem(task);
  }

  const li = document.createElement("li");
  li.className = `task task--p-${task.priority} ${task.completed ? "is-done" : ""}`;
  li.dataset.id = task.id;

  const due = formatDue(task);
  const dueHtml = due
    ? `<div class="task__due">
         <p class="task__due-day ${due.isUrgent ? "is-urgent" : ""}">${escapeHtml(due.day)}</p>
         <p class="task__due-date">${escapeHtml(due.date)}</p>
       </div>`
    : "";

  const total = task.subtasks_total || 0;
  const done = task.subtasks_done || 0;
  const hasSubtasks = total > 0;
  const progressPct = hasSubtasks ? Math.round((done / total) * 100) : 0;

  const subtasksHtml = `
    <div class="task__subtasks">
      <ul class="subtasks" data-task-id="${task.id}">
        ${(task.subtasks || []).map(renderSubtaskItem).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Add a subtask..." data-role="subtask-input" maxlength="200" required />
        <button type="submit" aria-label="Add subtask">+</button>
      </form>
    </div>
  `;

  li.innerHTML = `
    <div class="task__left">
      <span class="task__check ${task.completed ? "is-checked" : ""}" data-action="toggle" data-id="${task.id}" role="button" tabindex="0" aria-label="Toggle task">
        <span class="material-symbols-outlined">check</span>
      </span>
      <div class="task__body">
        <div class="task__title-row">
          <span class="task__title">${escapeHtml(task.title)}</span>
          <span class="task__chips">
            ${priorityChip(task)}
            ${categoryChip(task)}
          </span>
        </div>
        <p class="task__desc ${task.description ? "" : "is-empty"}">${escapeHtml(task.description || "")}</p>
        ${hasSubtasks ? `
          <div class="task__sub-progress">
            <div class="progress"><div class="progress__fill" style="width:${progressPct}%"></div></div>
            <span class="progress__label">${done}/${total}</span>
          </div>
        ` : ""}
        ${subtasksHtml}
      </div>
    </div>
    <div class="task__right">
      ${dueHtml}
      <div class="task__actions">
        <button class="icon-btn" data-action="edit" data-id="${task.id}" aria-label="Edit task" title="Edit">
          <span class="material-symbols-outlined">edit</span>
        </button>
        <button class="icon-btn is-danger" data-action="delete" data-id="${task.id}" aria-label="Delete task" title="Delete">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    </div>
  `;

  return li;
}

function renderTaskEditItem(task) {
  const li = document.createElement("li");
  li.className = "task is-editing";
  li.dataset.id = task.id;

  const catOptions = categories
    .map(
      (c) =>
        `<option value="${c.id}" ${c.id === task.category_id ? "selected" : ""}>${escapeHtml(c.name)}</option>`
    )
    .join("");

  li.innerHTML = `
    <form class="edit-form" data-action="save-edit" data-id="${task.id}">
      <div class="field field--title">
        <label>Title</label>
        <input type="text" name="title" value="${escapeAttr(task.title)}" required />
      </div>
      <div class="field field--prio">
        <label>Priority</label>
        <select name="priority">
          <option value="low" ${task.priority === "low" ? "selected" : ""}>Low</option>
          <option value="medium" ${task.priority === "medium" ? "selected" : ""}>Medium</option>
          <option value="high" ${task.priority === "high" ? "selected" : ""}>High</option>
        </select>
      </div>
      <div class="field field--cat">
        <label>Category</label>
        <select name="category_id">
          <option value="" ${!task.category_id ? "selected" : ""}>No category</option>
          ${catOptions}
        </select>
      </div>
      <div class="field field--date">
        <label>Due Date</label>
        <input type="date" name="due_date" value="${escapeAttr(task.due_date || "")}" />
      </div>
      <div class="field field--desc">
        <label>Description</label>
        <textarea name="description" rows="2">${escapeHtml(task.description || "")}</textarea>
      </div>
      <div class="field field--actions">
        <button type="button" class="btn-secondary" data-action="cancel-edit" data-id="${task.id}">Cancel</button>
        <button type="submit" class="btn-primary" style="width:auto;padding:9px 18px">
          <span class="material-symbols-outlined">save</span>
          <span>Save</span>
        </button>
      </div>
    </form>
  `;
  return li;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;");
}

/* --- Form submit (create) --- */

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value ? Number(categorySelect.value) : null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.querySelector("span:last-child").textContent = "Adding...";

  try {
    await fetch(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });
    form.reset();
    document.getElementById("priority").value = "medium";
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.querySelector("span:last-child").textContent = submitButtonDefaultLabel;
  }
});

/* --- Task list interactions (event delegation) --- */

list.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;
  const { action, id, taskId, subtaskId } = target.dataset;

  if (action === "toggle") {
    const isChecked = target.classList.contains("is-checked");
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !isChecked }),
    });
    await fetchTasks();
  }

  if (action === "toggle-subtask") {
    const isChecked = target.classList.contains("is-checked");
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !isChecked }),
    });
    await fetchTasks();
  }

  if (action === "delete") {
    if (!confirm("Delete this task? Its subtasks will also be removed.")) return;
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "delete-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "edit") {
    editingTaskId = Number(id);
    render();
    const input = list.querySelector(`[data-id="${id}"] input[name="title"]`);
    if (input) input.focus();
  }

  if (action === "cancel-edit") {
    editingTaskId = null;
    render();
  }
});

list.addEventListener("submit", async (e) => {
  const target = e.target;
  if (target.dataset.action === "save-edit") {
    e.preventDefault();
    const id = target.dataset.id;
    const fd = new FormData(target);
    const payload = {
      title: fd.get("title"),
      description: fd.get("description") || "",
      priority: fd.get("priority"),
      due_date: fd.get("due_date") || null,
      category_id: fd.get("category_id") ? Number(fd.get("category_id")) : null,
    };
    if (!payload.title || !payload.title.trim()) return;
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    editingTaskId = null;
    await fetchTasks();
    return;
  }

  if (target.classList.contains("subtask-form")) {
    e.preventDefault();
    const taskId = target.dataset.taskId;
    const input = target.querySelector('[data-role="subtask-input"]');
    const title = (input.value || "").trim();
    if (!title) return;
    await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    input.value = "";
    await fetchTasks();
  }
});

/* --- Sidebar filter --- */

document.getElementById("sidebar-primary").addEventListener("click", (e) => {
  const item = e.target.closest(".sidebar__item");
  if (!item) return;
  e.preventDefault();
  const filter = item.dataset.filter;
  if (!filter) return;
  activeFilter = filter;
  document.querySelectorAll(".sidebar__item").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.filter === filter);
  });
  editingTaskId = null;
  render();
});

document.querySelector(".sidebar__footer").addEventListener("click", (e) => {
  const item = e.target.closest(".sidebar__item");
  if (!item) return;
  e.preventDefault();
  const filter = item.dataset.filter;
  if (filter === "archive" || filter === "trash") {
    activeFilter = filter;
    document.querySelectorAll(".sidebar__item").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.filter === filter);
    });
    editingTaskId = null;
    render();
  }
});

/* --- Top nav view tabs (visual + Today shortcut) --- */

document.querySelector(".topbar__nav").addEventListener("click", (e) => {
  const link = e.target.closest(".topbar__nav-link");
  if (!link) return;
  e.preventDefault();
  document.querySelectorAll(".topbar__nav-link").forEach((el) => {
    el.classList.toggle("is-active", el === link);
  });
  const view = link.dataset.view;
  if (view === "today") {
    activeFilter = "today";
    document.querySelectorAll(".sidebar__item").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.filter === "today");
    });
  } else {
    activeFilter = "all";
    document.querySelectorAll(".sidebar__item").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.filter === "all");
    });
  }
  editingTaskId = null;
  render();
});

/* --- Search --- */

let searchTimer = null;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(render, 80);
});

/* --- Keyboard shortcut: Cmd/Ctrl + N focuses the new-task form --- */

document.addEventListener("keydown", (e) => {
  const isSave = (e.metaKey || e.ctrlKey) && (e.key === "n" || e.key === "N");
  if (!isSave) return;
  const inField = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
  if (inField) return;
  e.preventDefault();
  document.getElementById("title").focus();
});

newTaskHint.addEventListener("click", () => {
  document.getElementById("title").focus();
});

/* --- Init --- */

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
