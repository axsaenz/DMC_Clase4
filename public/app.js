const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const statPendingLabel = document.getElementById("stat-pending-label");
const statDoneLabel = document.getElementById("stat-done-label");

let categories = [];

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
  const tasks = await res.json();
  renderStats(tasks);
  renderTasks(tasks);
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
  statPendingLabel.textContent = pending === 1 ? "pendiente" : "pendientes";
  statDoneLabel.textContent = done === 1 ? "completada" : "completadas";
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (tasks.length === 0) {
    list.innerHTML =
      '<li class="empty-state">No hay tareas todavía. ¡Agrega una!</li>';
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");

  const priorityLabels = { low: "Baja", medium: "Media", high: "Alta" };
  const priorityLabel = priorityLabels[task.priority] || task.priority;
  const categoryName = task.category_name
    ? escapeHtml(task.category_name)
    : null;
  const categoryColor = task.category_color || "#6b7280";

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  const dueDateText = task.due_date
    ? formatDueDate(task.due_date)
    : null;

  li.className = `task-card priority-${task.priority} ${task.completed ? "completed" : ""}`;

  li.innerHTML = `
    <div class="task-card-main">
      <div class="checkbox-circle"
           data-action="toggle"
           data-id="${task.id}"
           title="${task.completed ? "Marcar pendiente" : "Marcar completada"}">
      </div>
      <div class="task-info">
        <div class="task-title-row">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <span class="tag tag-priority tag-priority-${task.priority}">${escapeHtml(priorityLabel)}</span>
          ${categoryName
            ? `<span class="tag tag-category" style="background:${categoryColor}18; color:${categoryColor}">${categoryName}</span>`
            : ""}
        </div>
        ${task.description
          ? `<div class="task-desc">${escapeHtml(task.description)}</div>`
          : ""}
        ${
          progressPct !== null || task.subtasks.length > 0
            ? renderSubtasksSection(task, progressPct)
            : `<form class="subtask-form" data-task-id="${task.id}">
                 <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
                 <button type="submit">+</button>
               </form>`
        }
      </div>
    </div>
    <div class="task-meta">
      ${dueDateText
        ? `<div class="task-date">
             <p class="task-date-label">${dueDateText.label}</p>
             <p class="task-date-value">${dueDateText.date}</p>
           </div>`
        : ""}
      <div class="task-actions">
        <button class="btn-icon danger" data-action="delete" data-id="${task.id}" title="Eliminar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>
  `;

  return li;
}

function renderSubtasksSection(task, progressPct) {
  const bars = `<div class="subtask-progress">
    <div class="progress-bar">
      <div class="progress-fill" style="width:${progressPct || 0}%"></div>
    </div>
    <span class="progress-label">${task.subtasks_done}/${task.subtasks_total}</span>
  </div>`;

  const subtaskList = task.subtasks.length > 0
    ? `<ul class="subtask-list" data-task-id="${task.id}">
         ${task.subtasks.map(renderSubtaskItem).join("")}
       </ul>`
    : "";

  return `
    <div class="subtasks-section">
      ${bars}
      ${subtaskList}
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
        <button type="submit">+</button>
      </form>
    </div>
  `;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <div class="subtask-checkbox"
           data-action="toggle-subtask"
           data-task-id="${subtask.task_id}"
           data-subtask-id="${subtask.id}">
      </div>
      <span class="subtask-title">${escapeHtml(subtask.title)}</span>
      <button class="subtask-delete"
              data-action="delete-subtask"
              data-task-id="${subtask.task_id}"
              data-subtask-id="${subtask.id}"
              title="Eliminar subtarea">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </li>
  `;
}

function formatDueDate(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return { label: dateStr, date: "" };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (d.getTime() < today.getTime()) {
    return { label: "Vencida", date: d.toLocaleDateString("es-ES", { month: "short", day: "numeric" }) };
  }
  if (d.getTime() === today.getTime()) {
    return { label: "Hoy", date: d.toLocaleDateString("es-ES", { month: "short", day: "numeric" }) };
  }
  if (d.getTime() === tomorrow.getTime()) {
    return { label: "Mañana", date: d.toLocaleDateString("es-ES", { month: "short", day: "numeric" }) };
  }

  const diffDays = Math.ceil((d - today) / (1000 * 60 * 60 * 24));
  if (diffDays <= 7) {
    const weekday = d.toLocaleDateString("es-ES", { weekday: "long" });
    const cap = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    return { label: cap, date: d.toLocaleDateString("es-ES", { month: "short", day: "numeric" }) };
  }

  return { label: d.toLocaleDateString("es-ES", { month: "long", day: "numeric" }), date: d.getFullYear().toString() };
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultHTML = submitButton.innerHTML;

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");

  try {
    await fetch(TASKS_URL, {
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
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
  }
});

list.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const { action, id, taskId, subtaskId } = el.dataset;

  if (action === "toggle") {
    const taskCard = el.closest(".task-card");
    const isCompleted = taskCard.classList.contains("completed");
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: isCompleted ? 0 : 1 }),
    });
    await fetchTasks();
  }

  if (action === "delete") {
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "toggle-subtask") {
    const subtaskItem = el.closest(".subtask-item");
    const isCompleted = subtaskItem.classList.contains("completed");
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: isCompleted ? 0 : 1 }),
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

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "n") {
    e.preventDefault();
    document.getElementById("title").focus();
  }
});

(async function init() {
  await loadCategories();
  await fetchTasks();
})();
