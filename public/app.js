const TASKS_URL = "/api/tasks";
const CATEGORIES_URL = "/api/categories";

const form = document.getElementById("task-form");
const list = document.getElementById("task-list");
const categorySelect = document.getElementById("category_id");
const statPending = document.getElementById("stat-pending");
const statDone = document.getElementById("stat-done");
const searchInput = document.getElementById("search");
const filterButtons = document.querySelectorAll(".filter-btn");
const greeting = document.getElementById("greeting");
const formError = document.getElementById("form-error");
const taskLoading = document.getElementById("task-loading");

let categories = [];
let allTasks = [];
let currentFilter = "all";
let currentSearch = "";
let refreshToken = 0;
let pendingRefreshCount = 0;

const DEFAULT_CATEGORY_COLOR = "#717786";

function sanitizeColor(color) {
  if (typeof color === "string" && /^#[0-9A-Fa-f]{6}$/.test(color)) {
    return color.toLowerCase();
  }
  return DEFAULT_CATEGORY_COLOR;
}

function sanitizePriority(priority) {
  const allowed = { low: true, medium: true, high: true };
  return allowed[priority] ? priority : "medium";
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function showError(message) {
  if (!formError) return;
  formError.textContent = message;
  formError.classList.add("visible");
  clearTimeout(formError.hideTimeout);
  formError.hideTimeout = setTimeout(() => {
    clearError();
  }, 6000);
}

function clearError() {
  if (!formError) return;
  formError.classList.remove("visible");
  formError.textContent = "";
}

function setTaskLoading(isLoading) {
  list.setAttribute("aria-busy", isLoading ? "true" : "false");
  if (taskLoading) {
    taskLoading.classList.toggle("visible", isLoading);
    taskLoading.setAttribute("aria-hidden", isLoading ? "false" : "true");
  }
}

function setGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    greeting.textContent = "Buenos días. Aquí está tu resumen ejecutivo.";
  } else if (hour < 18) {
    greeting.textContent = "Enfócate en lo que importa esta tarde.";
  } else {
    greeting.textContent = "Revisa tus logros al final del día.";
  }
}

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  categories = await res.json();

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((c) => `<option value="${escapeAttr(c.id)}">${escapeHtml(c.name)}</option>`)
      .join("");
}

async function fetchTasks() {
  const myToken = ++refreshToken;
  pendingRefreshCount++;
  setTaskLoading(true);

  let isSuperseded = false;

  try {
    const res = await fetch(TASKS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const tasks = await res.json();
    if (myToken === refreshToken) {
      allTasks = tasks;
      renderStats(allTasks);
      applyFilters();
    } else {
      isSuperseded = true;
    }
  } catch (err) {
    if (myToken !== refreshToken) {
      isSuperseded = true;
    } else {
      throw err;
    }
  } finally {
    pendingRefreshCount = Math.max(0, pendingRefreshCount - 1);
    setTaskLoading(pendingRefreshCount > 0);
  }

  if (isSuperseded) {
    return;
  }
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function getFilteredTasks() {
  let tasks = allTasks;

  if (currentFilter === "high") {
    tasks = tasks.filter((t) => t.priority === "high");
  } else if (currentFilter === "planned") {
    tasks = tasks.filter((t) => Boolean(t.due_date));
  } else if (currentFilter === "completed") {
    tasks = tasks.filter((t) => t.completed);
  }

  const q = currentSearch.trim().toLowerCase();
  if (q) {
    tasks = tasks.filter((t) => {
      const inTitle = (t.title || "").toLowerCase().includes(q);
      const inDesc = (t.description || "").toLowerCase().includes(q);
      const inCategory = (t.category_name || "").toLowerCase().includes(q);
      return inTitle || inDesc || inCategory;
    });
  }

  return tasks;
}

function applyFilters() {
  renderTasks(getFilteredTasks());
}

function renderTasks(tasks) {
  list.innerHTML = "";

  if (tasks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.innerHTML = "<p>No hay tareas para mostrar.</p>";
    list.appendChild(empty);
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement("li");
  li.className = `task-item priority-${sanitizePriority(task.priority)} ${task.completed ? "completed" : ""}`;
  li.tabIndex = 0;

  const meta = task.due_date ? `Vence: ${task.due_date}` : "";
  const categoryBadge = task.category_name
    ? `<span class="badge" style="background:${sanitizeColor(task.category_color)}">${escapeHtml(task.category_name)}</span>`
    : "";

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  const escapedTitle = escapeHtml(task.title);
  const escapedTitleAttr = escapeAttr(task.title);

  li.innerHTML = `
    <div class="task-check">
      <input type="checkbox" ${task.completed ? "checked" : ""} data-action="toggle" data-id="${escapeAttr(task.id)}" aria-label="Completar ${escapedTitleAttr}" />
    </div>
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapedTitle}</span>
        ${categoryBadge}
      </div>
      ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
      ${meta ? `<div class="task-meta">${escapeHtml(meta)}</div>` : ""}
      ${
        progressPct !== null
          ? `
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
        <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
      `
          : ""
      }
      <ul class="subtask-list" data-task-id="${escapeAttr(task.id)}">
        ${task.subtasks.map((s) => renderSubtaskItem(s, task.title)).join("")}
      </ul>
      <form class="subtask-form" data-task-id="${escapeAttr(task.id)}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea para ${escapedTitleAttr}" />
        <button type="submit" aria-label="Agregar subtarea">+</button>
      </form>
    </div>
    <div class="task-actions">
      <button class="delete" data-action="delete" data-id="${escapeAttr(task.id)}" aria-label="Eliminar tarea">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" fill="currentColor"/></svg>
      </button>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask, taskTitle) {
  return `
    <li class="subtask-item ${subtask.completed ? "completed" : ""}">
      <input type="checkbox" ${subtask.completed ? "checked" : ""} data-action="toggle-subtask" data-task-id="${escapeAttr(subtask.task_id)}" data-subtask-id="${escapeAttr(subtask.id)}" aria-label="Completar subtarea de ${escapeAttr(taskTitle)}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button data-action="delete-subtask" data-task-id="${escapeAttr(subtask.task_id)}" data-subtask-id="${escapeAttr(subtask.id)}" aria-label="Eliminar subtarea de ${escapeAttr(taskTitle)}">×</button>
    </li>
  `;
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultHtml = submitButton.innerHTML;

function setSubmitLoading(isLoading) {
  submitButton.disabled = isLoading;
  if (isLoading) {
    submitButton.classList.add("is-loading");
    submitButton.textContent = "Agregando...";
  } else {
    submitButton.classList.remove("is-loading");
    submitButton.innerHTML = submitButtonDefaultHtml;
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();

  const title = document.getElementById("title").value;
  const description = document.getElementById("description").value;
  const priority = document.getElementById("priority").value;
  const due_date = document.getElementById("due_date").value || null;
  const category_id = categorySelect.value || null;

  setSubmitLoading(true);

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
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    showError("No se pudo crear la tarea. Revisa tu conexión e intenta de nuevo.");
    setSubmitLoading(false);
    return;
  }

  form.reset();

  try {
    await fetchTasks();
  } catch (err) {
    showError("La tarea se creó, pero no se pudo actualizar la lista.");
  } finally {
    setSubmitLoading(false);
  }
});

list.addEventListener("click", async (e) => {
  const trigger = e.target.closest("[data-action]");
  if (!trigger) return;

  const { action, id, taskId, subtaskId } = trigger.dataset;

  if (action === "toggle") {
    clearError();
    try {
      const res = await fetch(`${TASKS_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: trigger.checked }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      trigger.checked = !trigger.checked;
      showError("No se pudo actualizar la tarea.");
      return;
    }
    try {
      await fetchTasks();
    } catch (err) {
      showError("La tarea se actualizó, pero no se pudo actualizar la lista.");
    }
  }

  if (action === "delete") {
    clearError();
    try {
      const res = await fetch(`${TASKS_URL}/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      showError("No se pudo eliminar la tarea.");
      return;
    }
    try {
      await fetchTasks();
    } catch (err) {
      showError("La tarea se eliminó, pero no se pudo actualizar la lista.");
    }
  }

  if (action === "toggle-subtask") {
    clearError();
    try {
      const res = await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: trigger.checked }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      trigger.checked = !trigger.checked;
      showError("No se pudo actualizar la subtarea.");
      return;
    }
    try {
      await fetchTasks();
    } catch (err) {
      showError("La subtarea se actualizó, pero no se pudo actualizar la lista.");
    }
  }

  if (action === "delete-subtask") {
    clearError();
    try {
      const res = await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      showError("No se pudo eliminar la subtarea.");
      return;
    }
    try {
      await fetchTasks();
    } catch (err) {
      showError("La subtarea se eliminó, pero no se pudo actualizar la lista.");
    }
  }
});

list.addEventListener("submit", async (e) => {
  if (!e.target.classList.contains("subtask-form")) return;
  e.preventDefault();
  clearError();

  const subtaskForm = e.target;
  const taskId = subtaskForm.dataset.taskId;
  const input = subtaskForm.querySelector('[data-role="subtask-input"]');
  const submitBtn = subtaskForm.querySelector('button[type="submit"]');
  const title = input.value.trim();

  if (!title) return;

  subtaskForm.setAttribute("aria-busy", "true");
  input.disabled = true;
  submitBtn.disabled = true;

  try {
    const res = await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    showError("No se pudo agregar la subtarea.");
    input.disabled = false;
    submitBtn.disabled = false;
    subtaskForm.removeAttribute("aria-busy");
    input.focus();
    return;
  }

  input.value = "";

  try {
    await fetchTasks();
  } catch (err) {
    showError("La subtarea se guardó, pero no se pudo actualizar la lista.");
  } finally {
    input.disabled = false;
    submitBtn.disabled = false;
    subtaskForm.removeAttribute("aria-busy");
  }
});

searchInput.addEventListener("input", (e) => {
  currentSearch = e.target.value;
  applyFilters();
});

function updateFilterButtons() {
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
  });
}

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    updateFilterButtons();
    applyFilters();
  });
});

(async function init() {
  setGreeting();
  updateFilterButtons();
  try {
    await loadCategories();
  } catch (err) {
    showError("No se pudieron cargar las categorías.");
  }
  try {
    await fetchTasks();
  } catch (err) {
    showError("No se pudieron cargar las tareas.");
  }
})();
