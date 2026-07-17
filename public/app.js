const TASKS_URL = '/api/tasks';
const CATEGORIES_URL = '/api/categories';

const form = document.getElementById('task-form');
const list = document.getElementById('task-list');
const categorySelect = document.getElementById('category_id');
const searchInput = document.getElementById('search');
const statPending = document.getElementById('stat-pending');
const statDone = document.getElementById('stat-done');
const greeting = document.getElementById('greeting');
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');
const sidebarOverlay = document.getElementById('sidebar-overlay');

let categories = [];
let allTasks = [];
let currentFilter = 'all';
let searchQuery = '';

const FILTERS = {
  all: () => true,
  focus: (t) => !t.completed,
  important: (t) => t.priority === 'high',
  planned: (t) => !!t.due_date,
  completed: (t) => t.completed,
  today: (t) => {
    if (!t.due_date) return false;
    return t.due_date === todayISO();
  },
};

function todayISO() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

function setGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) greeting.textContent = 'Buenos días. Este es tu resumen ejecutivo.';
  else if (hour < 18) greeting.textContent = 'Enfócate en lo que importa esta tarde.';
  else greeting.textContent = 'Revisa tus logros al final del día.';
}

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();
  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  allTasks = await res.json();
  renderStats(allTasks);
  renderTasksList();
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function getFilteredTasks() {
  const filterFn = FILTERS[currentFilter] || FILTERS.all;
  const query = searchQuery.trim().toLowerCase();
  return allTasks.filter((t) => {
    const passesFilter = filterFn(t);
    if (!passesFilter) return false;
    if (!query) return true;
    const text = [t.title, t.description, t.category_name]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return text.includes(query);
  });
}

function renderTasksList() {
  const tasks = getFilteredTasks();
  list.innerHTML = '';

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'No hay tareas que coincidan. ¡Agrega una nueva!';
    list.appendChild(empty);
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const li = document.createElement('li');
  li.className = `task-item priority-${task.priority} ${task.completed ? 'completed' : ''}`;

  const category = task.category_name
    ? `<span class="badge" style="background:${escapeHtml(task.category_color || '#6b7280')}">${escapeHtml(task.category_name)}</span>`
    : '';

  const priorityBadge = !task.completed
    ? renderPriorityBadge(task.priority)
    : '';

  const meta = buildMeta(task);

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  const subtasksHtml = task.subtasks.map(renderSubtaskItem).join('');

  li.innerHTML = `
    <button type="button" class="task-toggle ${task.completed ? 'is-checked' : ''}" data-action="toggle" data-id="${task.id}" aria-label="${task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}">
      <span class="material-symbols-outlined" aria-hidden="true">check</span>
    </button>
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        ${priorityBadge}
        ${category}
      </div>
      ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
      ${meta ? `<div class="task-meta">${meta}</div>` : ''}
      ${
        progressPct !== null
          ? `
        <div class="progress-bar" aria-hidden="true"><div class="progress-fill" style="width:${progressPct}%"></div></div>
        <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
      `
          : ''
      }
      <ul class="subtask-list" data-task-id="${task.id}">
        ${subtasksHtml}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea" />
        <button type="submit" aria-label="Agregar subtarea">+</button>
      </form>
    </div>
    <div class="task-actions">
      <button type="button" class="delete" data-action="delete" data-id="${task.id}" aria-label="Eliminar tarea" title="Eliminar">
        <span class="material-symbols-outlined" aria-hidden="true">delete</span>
      </button>
    </div>
  `;

  return li;
}

function renderPriorityBadge(priority) {
  const labels = { low: 'Baja', medium: 'Media', high: 'Alta' };
  const colors = {
    low: 'rgba(16, 185, 129, 0.15);color:#047857',
    medium: 'rgba(0, 88, 188, 0.12);color:#0058bc',
    high: 'rgba(186, 26, 26, 0.12);color:#ba1a1a',
  };
  return `<span class="badge" style="background:${colors[priority].split(';')[0].replace('background:', '')};color:${colors[priority].split('color:')[1]}">${labels[priority]}</span>`;
}

function buildMeta(task) {
  const parts = [];
  const today = todayISO();

  if (task.due_date) {
    const isOverdue = !task.completed && task.due_date < today;
    const isToday = task.due_date === today;
    const label = isToday ? 'Hoy' : formatDueDate(task.due_date);
    parts.push(`
      <span class="task-meta-item ${isOverdue ? 'is-overdue' : ''} ${isToday ? 'is-today' : ''}">
        <span class="material-symbols-outlined" aria-hidden="true">event</span>
        <span>${escapeHtml(label)}${isOverdue ? ' (vencida)' : ''}</span>
      </span>
    `);
  }

  return parts.join('');
}

function formatDueDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? 'completed' : ''}">
      <input type="checkbox" ${subtask.completed ? 'checked' : ''} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Subtarea completada" />
      <span>${escapeHtml(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea" title="Eliminar">×</button>
    </li>
  `;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultHTML = submitButton.innerHTML;

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = document.getElementById('title').value;
  const description = document.getElementById('description').value;
  const priority = document.getElementById('priority').value;
  const due_date = document.getElementById('due_date').value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add('is-loading');
  submitButton.innerHTML = `<span class="material-symbols-outlined" aria-hidden="true">hourglass_empty</span><span>Agregando...</span>`;

  try {
    await fetch(TASKS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });

    form.reset();
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove('is-loading');
    submitButton.innerHTML = submitButtonDefaultHTML;
  }
});

function getActionButton(target) {
  return target.closest('[data-action]');
}

list.addEventListener('click', async (e) => {
  const btn = getActionButton(e.target);
  if (!btn) return;

  const { action, id, taskId, subtaskId } = btn.dataset;

  if (action === 'toggle') {
    const willComplete = !btn.classList.contains('is-checked');
    await fetch(`${TASKS_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: willComplete }),
    });
    await fetchTasks();
  }

  if (action === 'delete') {
    await fetch(`${TASKS_URL}/${id}`, { method: 'DELETE' });
    await fetchTasks();
  }

  if (action === 'toggle-subtask') {
    const checkbox = btn;
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: checkbox.checked }),
    });
    await fetchTasks();
  }

  if (action === 'delete-subtask') {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' });
    await fetchTasks();
  }
});

list.addEventListener('submit', async (e) => {
  if (!e.target.classList.contains('subtask-form')) return;
  e.preventDefault();

  const taskId = e.target.dataset.taskId;
  const input = e.target.querySelector('[data-role="subtask-input"]');
  const title = input.value.trim();

  if (!title) return;

  await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });

  await fetchTasks();
});

function setFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll('.sidebar-link[data-filter], .topbar-link[data-filter]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.filter === filter);
  });
  renderTasksList();
}

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderTasksList();
});

document.querySelectorAll('.sidebar-link[data-filter], .topbar-link[data-filter]').forEach((el) => {
  el.addEventListener('click', () => {
    setFilter(el.dataset.filter);
    if (sidebar.classList.contains('is-open')) {
      closeSidebar();
    }
  });
});

function openSidebar() {
  sidebar.classList.add('is-open');
  sidebarOverlay.classList.add('is-visible');
  menuToggle.setAttribute('aria-expanded', 'true');
}

function closeSidebar() {
  sidebar.classList.remove('is-open');
  sidebarOverlay.classList.remove('is-visible');
  menuToggle.setAttribute('aria-expanded', 'false');
}

menuToggle.addEventListener('click', () => {
  if (sidebar.classList.contains('is-open')) closeSidebar();
  else openSidebar();
});

sidebarOverlay.addEventListener('click', closeSidebar);

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    document.getElementById('title').focus();
  }
  if (e.key === 'Escape' && sidebar.classList.contains('is-open')) {
    closeSidebar();
  }
});

(async function init() {
  setGreeting();
  await loadCategories();
  await fetchTasks();
})();
