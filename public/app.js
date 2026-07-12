const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const submitButton = document.getElementById("submit-btn");
const searchInput = document.getElementById("search-input");

let categories = [];
let allTasks = [];
let currentFilter = "all";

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
  applyFilterAndRender();
}

function applyFilterAndRender() {
  let filtered = [...allTasks];

  // Apply search filter
  const searchTerm = searchInput.value.toLowerCase().trim();
  if (searchTerm) {
    filtered = filtered.filter(
      (t) =>
        t.title.toLowerCase().includes(searchTerm) ||
        (t.description && t.description.toLowerCase().includes(searchTerm))
    );
  }

  // Apply sidebar filter
  switch (currentFilter) {
    case "important":
      filtered = filtered.filter((t) => t.priority === "high" && !t.completed);
      break;
    case "planned":
      filtered = filtered.filter((t) => t.due_date && !t.completed);
      break;
    case "completed":
      filtered = filtered.filter((t) => t.completed);
      break;
    case "all":
    default:
      break;
  }

  renderStats(filtered);
  renderTasks(filtered);
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.filter((t) => t.completed).length;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (tasks.length === 0) {
    list.innerHTML =
      '<li class="empty-state">No hay tareas todavía. ¡Agrega una!</li>';
    return;
  }

  // Sort: incomplete first, then by due date, then by id
  tasks.sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
    if (a.due_date) return -1;
    if (b.due_date) return 1;
    return b.id - a.id;
  });

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item priority-${task.priority} ${task.completed ? "completed" : ""}`;
  li.dataset.id = task.id;

  const dueDate = task.due_date ? formatDate(task.due_date) : "";
  const categoryBadge = task.category_name
    ? `<span class="badge badge-category" style="background:${task.category_color}20; color:${task.category_color}">${escapeHtml(task.category_name)}</span>`
    : "";

  const priorityLabel =
    task.priority === "high"
      ? '<span class="badge badge-priority">Urgente</span>'
      : "";

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  li.innerHTML = `
    <div class="task-left">
      <div class="task-checkbox ${task.completed ? "checked" : ""}" data-action="toggle" data-id="${task.id}"></div>
      <div class="task-info">
        <div class="task-title-row">
          <span class="task-title">${escapeHtml(task.title)}</span>
          ${priorityLabel}
          ${categoryBadge}
        </div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
        ${dueDate ? `<div class="task-meta">Vence: ${dueDate}</div>` : ""}
        ${
          progressPct !== null
            ? `
          <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
        `
            : ""
        }
        <div class="subtask-section">
          <ul class="subtask-list" data-task-id="${task.id}">
            ${task.subtasks.map(renderSubtaskItem).join("")}
          </ul>
          <form class="subtask-form" data-task-id="${task.id}">
            <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
            <button type="submit">+</button>
          </form>
        </div>
      </div>
    </div>
    <div class="task-right">
      ${dueDate ? `<div class="task-date"><span class="date-label">${getRelativeDate(task.due_date)}</span><br><span class="date-value">${formatDateShort(task.due_date)}</span></div>` : ""}
      <div class="task-actions">
        <button class="task-action-btn delete" data-action="delete" data-id="${task.id}" title="Eliminar">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <div class="subtask-checkbox ${subtask.completed ? "checked" : ""}" data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}"></div>
      <span>${escapeHtml(subtask.title)}</span>
      <button class="subtask-delete" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}">×</button>
    </li>
  `;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("es-ES", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatDateShort(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr + "T00:00:00");
  return date.toLocaleDateString("es-ES", {
    month: "short",
    day: "numeric",
  });
}

function getRelativeDate(dateStr) {
  if (!dateStr) return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const date = new Date(dateStr + "T00:00:00");
  const diffDays = Math.round((date - today) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Mañana";
  if (diffDays === -1) return "Ayer";
  if (diffDays > 0 && diffDays <= 7) return `En ${diffDays} días`;
  if (diffDays < 0) return `Hace ${Math.abs(diffDays)} días`;
  return "";
}

// Form submission
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.innerHTML =
    '<span class="material-symbols-outlined">hourglass_empty</span> Agregando...';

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
    submitButton.innerHTML =
      '<span class="material-symbols-outlined">add_circle</span> Agregar';
  }
});

// Event delegation for task list
list.addEventListener("click", async (e) => {
  const target = e.target.closest("[data-action]");
  if (!target) return;

  const { action, id, taskId, subtaskId } = target.dataset;

  if (action === "toggle") {
    const task = allTasks.find((t) => t.id === parseInt(id));
    if (!task) return;
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !task.completed }),
    });
    await fetchTasks();
  }

  if (action === "delete") {
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "toggle-subtask") {
    const task = allTasks.find((t) => t.id === parseInt(taskId));
    if (!task) return;
    const subtask = task.subtasks.find((s) => s.id === parseInt(subtaskId));
    if (!subtask) return;
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !subtask.completed }),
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

// Subtask form submission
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

// Sidebar navigation
document.querySelectorAll(".sidebar-link").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelectorAll(".sidebar-link").forEach((l) => l.classList.remove("active"));
    link.classList.add("active");
    currentFilter = link.dataset.filter || "all";
    applyFilterAndRender();
  });
});

// Search functionality
searchInput.addEventListener("input", () => {
  applyFilterAndRender();
});

// Keyboard shortcut
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "n") {
    e.preventDefault();
    document.getElementById("title").focus();
  }
});

// Dynamic greeting
function updateGreeting() {
  const hour = new Date().getHours();
  const subtitle = document.querySelector(".subtitle");
  if (!subtitle) return;

  if (hour < 12) {
    subtitle.textContent = "Buenos días. Aquí está tu resumen ejecutivo.";
  } else if (hour < 18) {
    subtitle.textContent = "Enfócate en lo importante esta tarde.";
  } else {
    subtitle.textContent = "Revisa tus logros del día.";
  }
}

// Initialize
(async function init() {
  updateGreeting();
  await loadCategories();
  await fetchTasks();
})();
