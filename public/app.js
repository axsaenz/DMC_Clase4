const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const categorySelect = document.getElementById("category_id");
const categoryNav = document.getElementById("category-nav");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const searchInput = document.getElementById("search");
const subtitle = document.getElementById("subtitle");

let categories = [];
let allTasks = [];
let currentFilter = "all";
let currentCategoryFilter = null;
let searchQuery = "";

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");

  categoryNav.innerHTML = categories
    .map((c) => `<li class="cat-nav-link" data-cat-id="${c.id}"><span class="cat-dot" style="background:${c.color}"></span>${escapeHtml(c.name)}</li>`)
    .join("");
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  allTasks = await res.json();
  renderStats(allTasks);
  render();
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function visibleTasks() {
  return allTasks.filter((t) => {
    if (currentFilter === "pending" && t.completed) return false;
    if (currentFilter === "completed" && !t.completed) return false;
    if (currentCategoryFilter !== null && t.category_id !== currentCategoryFilter) return false;
    if (searchQuery && !(t.title || "").toLowerCase().includes(searchQuery) && !(t.description || "").toLowerCase().includes(searchQuery)) return false;
    return true;
  });
}

function render() {
  const tasks = visibleTasks();
  list.innerHTML = "";

  if (tasks.length === 0) {
    emptyState.classList.remove("hidden");
  } else {
    emptyState.classList.add("hidden");
    for (const task of tasks) list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-row flex items-center justify-between glass-input p-4 rounded-2xl hover:bg-white/60 transition-all cursor-pointer priority-${task.priority} ${task.completed ? "completed" : ""}`;
  li.dataset.id = task.id;

  const priorityBadge = task.priority === "high"
    ? '<span class="badge badge-urgent">Urgent</span>'
    : "";
  const categoryBadge = task.category_name
    ? `<span class="badge badge-cat" style="background:${hexToRgba(task.category_color, 0.12)};color:${shiftHue(task.category_color)}">${escapeHtml(task.category_name)}</span>`
    : "";

  const dueBlock = task.due_date
    ? `<div class="text-right hidden sm:block"><p class="text-label-sm font-bold ${task.priority === "high" ? "text-error" : "text-secondary"}">${formatDueLabel(task.due_date)}</p><p class="text-label-sm text-secondary opacity-60">${task.due_date}</p></div>`
    : '<div class="text-right hidden sm:block">&nbsp;</div>';

  const progressPct = task.subtasks_total > 0 ? Math.round((task.subtasks_done / task.subtasks_total) * 100) : null;

  li.innerHTML = `
    <div class="flex items-center gap-4 flex-1 min-w-0">
      <button class="task-check ${task.completed ? "is-checked" : ""}" data-action="toggle" data-id="${task.id}" aria-label="toggle complete">
        ${task.completed ? '<span class="material-symbols-outlined">check</span>' : ""}
      </button>
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-3 flex-wrap">
          <h3 class="text-body-lg font-bold text-on-surface task-title">${escapeHtml(task.title)}</h3>
          ${priorityBadge}
          ${categoryBadge}
        </div>
        ${task.description ? `<p class="text-label-sm text-secondary mt-0.5 task-desc">${escapeHtml(task.description)}</p>` : ""}
        ${progressPct !== null ? `
          <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
        ` : ""}
        <ul class="subtask-list" data-task-id="${task.id}">${task.subtasks.map(renderSubtaskItem).join("")}</ul>
        <form class="subtask-form" data-task-id="${task.id}">
          <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
          <button type="submit">+</button>
        </form>
      </div>
    </div>
    <div class="flex items-center gap-4 flex-shrink-0">
      ${dueBlock}
      <div class="task-actions flex gap-2">
        <button class="p-2 hover:bg-black/5 rounded-lg text-secondary transition-colors" data-action="edit" data-id="${task.id}" title="Edit"><span class="material-symbols-outlined">edit</span></button>
        <button class="p-2 hover:bg-error/10 rounded-lg text-error transition-colors" data-action="delete" data-id="${task.id}" title="Delete"><span class="material-symbols-outlined">delete</span></button>
      </div>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" />
      <span class="s-title">${escapeHtml(subtask.title)}</span>
      <button class="s-del" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" title="Eliminar">&times;</button>
    </li>
  `;
}

function formatDueLabel(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  return d.toLocaleDateString("en", { weekday: "short" });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : str;
  return div.innerHTML;
}

function hexToRgba(hex, a) {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
function shiftHue(hex) { return hex; }

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.textContent;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add("is-loading");
  submitButton.textContent = "Agregando...";

  try {
    await fetch(TASKS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });
    form.reset();
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove("is-loading");
    submitButton.textContent = submitButtonDefaultText;
  }
});

list.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const { action, id, taskId, subtaskId } = btn.dataset;
  e.stopPropagation();

  if (action === "toggle") {
    const task = allTasks.find((t) => String(t.id) === String(id));
    await fetch(`${TASKS_URL}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: task ? !task.completed : true }),
    });
    await fetchTasks();
  }

  if (action === "delete") {
    await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
    await fetchTasks();
  }

  if (action === "edit") {
    const task = allTasks.find((t) => String(t.id) === String(id));
    const newTitle = prompt("Editar título de la tarea:", task ? task.title : "");
    if (newTitle && newTitle.trim() && task) {
      await fetch(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      await fetchTasks();
    }
  }

  if (action === "toggle-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: btn.checked }),
    });
    await fetchTasks();
  }

  if (action === "delete-subtask") {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: "DELETE" });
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

document.querySelectorAll("[data-filter]").forEach((link) => {
  link.addEventListener("click", () => {
    currentFilter = link.dataset.filter;
    currentCategoryFilter = null;
    updateActiveNav();
    render();
  });
});

categoryNav.addEventListener("click", (e) => {
  const li = e.target.closest("[data-cat-id]");
  if (!li) return;
  const catId = Number(li.dataset.catId);
  currentCategoryFilter = currentCategoryFilter === catId ? null : catId;
  currentFilter = "all";
  updateActiveNav();
  render();
});

function updateActiveNav() {
  document.querySelectorAll("[data-filter]").forEach((l) => {
    const isActive = l.dataset.filter === currentFilter && currentCategoryFilter === null;
    l.classList.toggle("bg-primary/10", isActive);
    l.classList.toggle("text-primary", isActive);
    l.classList.toggle("font-bold", isActive);
    l.classList.toggle("text-secondary", !isActive && l.dataset.filter !== currentFilter);
  });
  categoryNav.querySelectorAll(".cat-nav-link").forEach((l) => {
    l.classList.toggle("active", Number(l.dataset.catId) === currentCategoryFilter);
  });
}

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  render();
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
    e.preventDefault();
    document.getElementById("title").focus();
  }
});

(function dynamicGreeting() {
  const h = new Date().getHours();
  if (h < 12) subtitle.textContent = "Buenos días. Aquí está tu resumen ejecutivo.";
  else if (h < 18) subtitle.textContent = "Concéntrate en lo que importa esta tarde.";
  else subtitle.textContent = "Revisando tus logros del día.";
})();

(async function init() {
  await loadCategories();
  await fetchTasks();
})();