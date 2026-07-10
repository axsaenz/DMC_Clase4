const TASKS_URL = '/api/tasks';
const CATEGORIES_URL = '/api/categories';

const form = document.getElementById('task-form');
const list = document.getElementById('task-list');
const categorySelect = document.getElementById('category_id');
const statPending = document.getElementById('stat-pending');
const statDone = document.getElementById('stat-done');
const greeting = document.getElementById('greeting');
const searchInput = document.getElementById('search');
const submitBtn = document.getElementById('submit-btn');

let categories = [];
let tasks = [];
let currentFilter = 'all';
let searchQuery = '';
const expandedTasks = new Set();

function setGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) greeting.textContent = 'Buenos días. Aquí está tu resumen ejecutivo.';
  else if (hour < 18) greeting.textContent = 'Enfócate en lo que importa esta tarde.';
  else greeting.textContent = 'Revisa tus logros al final del día.';
}

async function loadCategories() {
  const res = await fetch(CATEGORIES_URL);
  categories = await res.json();
  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join('');
}

async function fetchTasks() {
  const res = await fetch(TASKS_URL);
  tasks = await res.json();
  render();
}

function render() {
  const filtered = filterTasks(tasks);
  renderStats(tasks);
  renderTasks(filtered);
}

function filterTasks(tasks) {
  return tasks.filter((t) => {
    const matchesSearch =
      !searchQuery ||
      t.title.toLowerCase().includes(searchQuery) ||
      (t.description && t.description.toLowerCase().includes(searchQuery));

    if (!matchesSearch) return false;

    switch (currentFilter) {
      case 'pending':
        return !t.completed;
      case 'completed':
        return t.completed;
      case 'high':
        return t.priority === 'high' && !t.completed;
      case 'planned':
        return !!t.due_date;
      default:
        return true;
    }
  });
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = pending;
  statDone.textContent = done;
}

function renderTasks(tasks) {
  list.innerHTML = '';

  if (tasks.length === 0) {
    list.innerHTML = `
      <div class="empty-state glass-input rounded-2xl p-8 text-center">
        <p class="text-secondary">No hay tareas para mostrar.</p>
      </div>
    `;
    return;
  }

  for (const task of tasks) {
    const item = renderTaskItem(task);
    if (expandedTasks.has(task.id)) {
      const subtasks = item.querySelector('[data-subtasks]');
      const icon = item.querySelector('[data-action="expand"] .material-symbols-outlined');
      subtasks.classList.remove('hidden');
      if (icon) icon.textContent = 'expand_less';
    }
    list.appendChild(item);
  }
}

function renderTaskItem(task) {
  const li = document.createElement('div');
  li.className = `task-row priority-${task.priority} ${task.completed ? 'completed' : ''}`;
  li.dataset.id = task.id;

  const category = task.category_name
    ? `<span class="badge" style="background:${task.category_color}20;color:${task.category_color}">${escapeHtml(task.category_name)}</span>`
    : '';

  const priorityLabel = {
    high: { text: 'Alta', color: '#ba1a1a', bg: '#ffdad6' },
    medium: { text: 'Media', color: '#0058bc', bg: '#d8e2ff' },
    low: { text: 'Baja', color: '#5d5e63', bg: '#e0dfe4' },
  }[task.priority];

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  li.innerHTML = `
    <div class="flex items-start gap-4 flex-1 min-w-0">
      <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-action="toggle" data-id="${task.id}">
        <span class="material-symbols-outlined check-icon">check</span>
      </div>
      <div class="task-content">
        <div class="task-title-row">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <span class="badge" style="background:${priorityLabel.bg};color:${priorityLabel.color}">${priorityLabel.text}</span>
          ${category}
        </div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
        <div class="task-meta">${formatDueDate(task.due_date)}</div>
        ${progressPct !== null ? `
          <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <div class="task-meta">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
        ` : ''}
        <div class="subtasks hidden" data-subtasks="${task.id}">
          <ul class="subtask-list" data-task-id="${task.id}">
            ${task.subtasks.map(renderSubtaskItem).join('')}
          </ul>
          <form class="subtask-form" data-task-id="${task.id}">
            <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" />
            <button type="submit" aria-label="Agregar subtarea"><span class="material-symbols-outlined text-[16px]">add</span></button>
          </form>
        </div>
      </div>
    </div>
    <div class="flex items-center gap-4 flex-shrink-0">
      <div class="task-actions">
        <button class="action-btn" data-action="expand" data-id="${task.id}" aria-label="Subtareas">
          <span class="material-symbols-outlined">expand_more</span>
        </button>
        <button class="action-btn delete" data-action="delete" data-id="${task.id}" aria-label="Eliminar">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? 'completed' : ''}">
      <input type="checkbox" ${subtask.completed ? 'checked' : ''} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button class="action-btn delete" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea">
        <span class="material-symbols-outlined text-[16px]">close</span>
      </button>
    </li>
  `;
}

function formatDueDate(dueDate) {
  if (!dueDate) return 'Sin fecha de vencimiento';

  const date = new Date(dueDate + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((date - today) / (1000 * 60 * 60 * 24));

  const formatted = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

  if (diff === 0) return `Vence hoy · ${formatted}`;
  if (diff === 1) return `Vence mañana · ${formatted}`;
  if (diff === -1) return `Venció ayer · ${formatted}`;
  if (diff < 0) return `Venció ${Math.abs(diff)} días atrás · ${formatted}`;
  return `Vence en ${diff} días · ${formatted}`;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = document.getElementById('title').value;
  const description = document.getElementById('description').value;
  const priority = document.getElementById('priority').value;
  const due_date = document.getElementById('due_date').value || null;
  const category_id = categorySelect.value || null;

  submitBtn.disabled = true;
  const originalContent = submitBtn.innerHTML;
  submitBtn.innerHTML = `<span class="material-symbols-outlined text-[20px]">hourglass_empty</span> Agregando...`;

  try {
    await fetch(TASKS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, priority, due_date, category_id }),
    });

    form.reset();
    await fetchTasks();
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalContent;
  }
});

list.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const { action, id, taskId, subtaskId } = target.dataset;

  if (action === 'toggle') {
    const task = tasks.find((t) => t.id === Number(id));
    await fetch(`${TASKS_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !task.completed }),
    });
    await fetchTasks();
  }

  if (action === 'delete') {
    await fetch(`${TASKS_URL}/${id}`, { method: 'DELETE' });
    await fetchTasks();
  }

  if (action === 'expand') {
    const row = target.closest('.task-row');
    const subtasks = row.querySelector('[data-subtasks]');
    const id = Number(row.dataset.id);
    const isHidden = subtasks.classList.toggle('hidden');
    target.querySelector('.material-symbols-outlined').textContent =
      isHidden ? 'expand_more' : 'expand_less';
    if (isHidden) expandedTasks.delete(id);
    else expandedTasks.add(id);
  }

  if (action === 'toggle-subtask') {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: target.checked }),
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

  expandedTasks.add(Number(taskId));

  await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });

  await fetchTasks();
});

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  render();
});

document.querySelectorAll('.sidebar-item[data-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sidebar-item[data-filter]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    render();
  });
});

(async function init() {
  setGreeting();
  await loadCategories();
  await fetchTasks();
})();
