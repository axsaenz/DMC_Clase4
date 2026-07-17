const TASKS_URL = '/api/tasks';
const CATEGORIES_URL = '/api/categories';

const form = document.getElementById('task-form');
const list = document.getElementById('task-list');
const categorySelect = document.getElementById('category_id');
const statPending = document.getElementById('stat-pending');
const statDone = document.getElementById('stat-done');
const searchInput = document.getElementById('search');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit');
const editTaskIdInput = document.getElementById('edit-task-id');
const greeting = document.getElementById('greeting');

const filterButtons = document.querySelectorAll('[data-filter]');

let categories = [];
let allTasks = [];
let currentFilter = 'all';
let searchQuery = '';

const submitDefaultText = 'Agregar';
const submitEditText = 'Guardar';

function setGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    greeting.textContent = 'Buenos días. Aquí está tu resumen ejecutivo.';
  } else if (hour < 18) {
    greeting.textContent = 'Concéntrate en lo que importa esta tarde.';
  } else {
    greeting.textContent = 'Revisa tus logros del día.';
  }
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
  renderFilteredTasks();
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function matchesFilter(task, filter) {
  switch (filter) {
    case 'all':
      return true;
    case 'today': {
      const today = new Date().toISOString().split('T')[0];
      return task.due_date === today;
    }
    case 'important':
      return task.priority === 'high';
    case 'planned':
      return !!task.due_date;
    case 'completed':
      return task.completed;
    default:
      return true;
  }
}

function matchesSearch(task, query) {
  if (!query) return true;
  const q = query.toLowerCase();
  const text = [task.title, task.description, task.category_name]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return text.includes(q);
}

function renderFilteredTasks() {
  const tasks = allTasks.filter(
    (t) => matchesFilter(t, currentFilter) && matchesSearch(t, searchQuery)
  );
  renderTasks(tasks);
}

function renderTasks(tasks) {
  list.innerHTML = '';

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    if (searchQuery || currentFilter !== 'all') {
      empty.innerHTML = '<strong>No se encontraron tareas</strong>Prueba con otro filtro o búsqueda.';
    } else {
      empty.innerHTML = '<strong>No hay tareas todavía</strong>¡Agrega una para empezar!';
    }
    list.appendChild(empty);
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function formatDate(dueDate) {
  if (!dueDate) return '';
  const today = new Date().toISOString().split('T')[0];
  if (dueDate === today) return { label: 'Hoy', className: 'is-today' };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (dueDate === tomorrow.toISOString().split('T')[0]) return { label: 'Mañana', className: '' };

  const date = new Date(dueDate + 'T00:00:00');
  const options = { weekday: 'long', day: 'numeric', month: 'short' };
  return { label: date.toLocaleDateString('es-ES', options), className: '' };
}

function renderTaskItem(task) {
  const li = document.createElement('li');
  li.className = `task-item priority-${task.priority} ${task.completed ? 'completed' : ''}`;

  const categoryBadge = task.category_name
    ? `<span class="badge badge-category" style="background:${task.category_color}20;color:${task.category_color}">${escapeHtml(task.category_name)}</span>`
    : '';

  const priorityLabels = { low: 'Baja', medium: 'Media', high: 'Alta' };
  const priorityBadge = `<span class="badge badge-priority-${task.priority}">${escapeHtml(priorityLabels[task.priority] || task.priority)}</span>`;

  const due = formatDate(task.due_date);
  const dueDateHtml = due
    ? `<span class="task-due ${due.className}">${escapeHtml(due.label)}</span>`
    : '';

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  const progressHtml =
    progressPct !== null
      ? `
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
        <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
      `
      : '';

  li.innerHTML = `
    <button class="task-toggle" type="button" data-action="toggle" data-id="${task.id}" aria-label="${task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></polyline></svg>
    </button>
    <div class="task-content">
      <div class="task-main-row">
        <div>
          <div class="task-title-row">
            <span class="task-title">${escapeHtml(task.title)}</span>
            <div class="task-badges">
              ${priorityBadge}
              ${categoryBadge}
            </div>
          </div>
          ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
          <div class="task-meta">
            ${dueDateHtml}
            ${task.due_date ? `<span class="task-due-date">${escapeHtml(task.due_date)}</span>` : ''}
          </div>
          ${progressHtml}
          <ul class="subtask-list" data-task-id="${task.id}">
            ${task.subtasks.map(renderSubtaskItem).join('')}
          </ul>
          <form class="subtask-form" data-task-id="${task.id}">
            <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea" />
            <button type="submit" aria-label="Agregar subtarea">+</button>
          </form>
        </div>
        <div class="task-side">
          <div class="task-actions">
            <button type="button" data-action="edit" data-id="${task.id}" aria-label="Editar tarea">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>
            </button>
            <button type="button" class="delete" data-action="delete" data-id="${task.id}" aria-label="Eliminar tarea">
              <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? 'completed' : ''}">
      <input type="checkbox" ${subtask.completed ? 'checked' : ''} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Subtarea completada" />
      <span>${escapeHtml(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea">×</button>
    </li>
  `;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function setFilter(filter) {
  currentFilter = filter;
  for (const btn of filterButtons) {
    btn.classList.toggle('is-active', btn.dataset.filter === filter);
  }
  renderFilteredTasks();
}

function setEditMode(task) {
  editTaskIdInput.value = task.id;
  document.getElementById('title').value = task.title;
  document.getElementById('description').value = task.description || '';
  document.getElementById('priority').value = task.priority;
  document.getElementById('due_date').value = task.due_date || '';
  categorySelect.value = task.category_id || '';

  submitBtn.textContent = submitEditText;
  cancelEditBtn.classList.remove('hidden');
  document.getElementById('title').focus();
}

function clearEditMode() {
  editTaskIdInput.value = '';
  form.reset();
  submitBtn.textContent = submitDefaultText;
  submitBtn.disabled = false;
  submitBtn.classList.remove('is-loading');
  cancelEditBtn.classList.add('hidden');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const title = document.getElementById('title').value;
  const description = document.getElementById('description').value;
  const priority = document.getElementById('priority').value;
  const due_date = document.getElementById('due_date').value || null;
  const category_id = categorySelect.value || null;
  const editId = editTaskIdInput.value;

  submitBtn.disabled = true;
  submitBtn.classList.add('is-loading');
  submitBtn.textContent = editId ? 'Guardando...' : 'Agregando...';

  try {
    if (editId) {
      await fetch(`${TASKS_URL}/${editId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          priority,
          due_date,
          category_id,
        }),
      });
    } else {
      await fetch(TASKS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          priority,
          due_date,
          category_id,
        }),
      });
    }

    clearEditMode();
    await fetchTasks();
  } finally {
    submitBtn.disabled = false;
    submitBtn.classList.remove('is-loading');
    submitBtn.textContent = editTaskIdInput.value ? submitEditText : submitDefaultText;
  }
});

cancelEditBtn.addEventListener('click', () => {
  clearEditMode();
});

list.addEventListener('click', async (e) => {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;

  const { action, id, taskId, subtaskId } = actionEl.dataset;

  if (action === 'toggle') {
    const taskItem = actionEl.closest('.task-item');
    const wasCompleted = taskItem.classList.contains('completed');
    const newCompleted = !wasCompleted;
    taskItem.classList.toggle('completed', newCompleted);
    await fetch(`${TASKS_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: newCompleted }),
    });
    await fetchTasks();
  }

  if (action === 'delete') {
    await fetch(`${TASKS_URL}/${id}`, { method: 'DELETE' });
    await fetchTasks();
  }

  if (action === 'edit') {
    const task = allTasks.find((t) => String(t.id) === id);
    if (task) setEditMode(task);
  }

  if (action === 'toggle-subtask') {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: actionEl.checked }),
    });
    await fetchTasks();
  }

  if (action === 'delete-subtask') {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: 'DELETE',
    });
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

for (const btn of filterButtons) {
  btn.addEventListener('click', () => setFilter(btn.dataset.filter));
}

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value.trim();
  renderFilteredTasks();
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
    e.preventDefault();
    document.getElementById('title').focus();
  }
});

(async function init() {
  setGreeting();
  await loadCategories();
  await fetchTasks();
})();
