const TASKS_URL = '/api/tasks';
const CATEGORIES_URL = '/api/categories';

const form = document.getElementById('task-form');
const list = document.getElementById('task-list');
const categorySelect = document.getElementById('category_id');
const statPending = document.getElementById('stat-pending');
const statDone = document.getElementById('stat-done');
const searchInput = document.getElementById('search');
const filterNav = document.getElementById('filter-nav');
const filterToggle = document.getElementById('filter-toggle');
const sidebar = document.getElementById('sidebar');

const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.innerHTML;

const mobileMedia = window.matchMedia('(max-width: 768px)');

let categories = [];
let allTasks = [];
let currentFilter = 'all';
let searchQuery = '';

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
  allTasks = await res.json();
  render();
}

function render() {
  renderStats(allTasks);
  renderTasks(getFilteredTasks());
}

function getFilteredTasks() {
  let tasks = allTasks;

  switch (currentFilter) {
    case 'important':
      tasks = tasks.filter((t) => t.priority === 'high');
      break;
    case 'planned':
      tasks = tasks.filter((t) => !!t.due_date);
      break;
    case 'today': {
      const today = localDateString(new Date());
      tasks = tasks.filter((t) => t.due_date === today);
      break;
    }
    case 'completed':
      tasks = tasks.filter((t) => t.completed);
      break;
    case 'all':
    default:
      break;
  }

  const q = searchQuery.trim().toLowerCase();
  if (q) {
    tasks = tasks.filter((t) => {
      const inTitle = (t.title || '').toLowerCase().includes(q);
      const inDescription = (t.description || '').toLowerCase().includes(q);
      const inCategory = (t.category_name || '').toLowerCase().includes(q);
      return inTitle || inDescription || inCategory;
    });
  }

  return tasks;
}

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function renderTasks(tasks) {
  list.innerHTML = '';

  if (tasks.length === 0) {
    const hasFilter = currentFilter !== 'all' || searchQuery.trim();
    list.innerHTML = hasFilter
      ? `
        <li class="empty-state">
          <span class="empty-state-title">No hay tareas que coincidan.</span>
          Prueba a cambiar el filtro o la búsqueda.
        </li>
      `
      : `
        <li class="empty-state">
          <span class="empty-state-title">No hay tareas todavía.</span>
          ¡Agrega una y empieza a organizar tu día!
        </li>
      `;
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function priorityLabel(priority) {
  switch (priority) {
    case 'high':
      return 'Alta';
    case 'medium':
      return 'Media';
    case 'low':
      return 'Baja';
    default:
      return priority;
  }
}

function formatDueDate(dueDate) {
  if (!dueDate) return null;

  const today = localDateString(new Date());
  const tomorrow = localDateString(new Date(Date.now() + 86400000));

  let label = dueDate;
  if (dueDate === today) {
    label = 'Hoy';
  } else if (dueDate === tomorrow) {
    label = 'Mañana';
  }

  const isOverdue = dueDate < today;
  return { label, isOverdue };
}

function renderTaskItem(task) {
  const li = document.createElement('li');
  li.className = `task-item priority-${task.priority} ${task.completed ? 'completed' : ''}`;

  const due = formatDueDate(task.due_date);
  const categoryBadge = task.category_name
    ? `<span class="badge" style="background:${escapeHtml(task.category_color)};color:#fff">${escapeHtml(task.category_name)}</span>`
    : '';

  const priorityBadge = `<span class="badge badge-priority badge-priority-${task.priority}">${escapeHtml(priorityLabel(task.priority))}</span>`;

  const progressPct =
    task.subtasks_total > 0
      ? Math.round((task.subtasks_done / task.subtasks_total) * 100)
      : null;

  li.innerHTML = `
    <input type="checkbox" ${task.completed ? 'checked' : ''} data-action="toggle" data-id="${task.id}" aria-label="${task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}" />
    <div class="task-content">
      <div class="task-title-row">
        <span class="task-title">${escapeHtml(task.title)}</span>
        <div class="task-badges">
          ${priorityBadge}
          ${categoryBadge}
        </div>
      </div>
      ${task.description ? `<p class="task-description">${escapeHtml(task.description)}</p>` : ''}
      ${due ? `
        <div class="task-meta">
          <span class="task-due ${due.isOverdue ? 'task-due-overdue' : ''}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            ${escapeHtml(due.label)}
          </span>
        </div>
      ` : ''}
      ${progressPct !== null ? `
        <div class="progress-bar"><div class="progress-fill" style="width:${progressPct}%"></div></div>
        <div class="progress-label">${task.subtasks_done}/${task.subtasks_total} subtareas</div>
      ` : ''}
      <ul class="subtask-list" data-task-id="${task.id}">
        ${task.subtasks.map(renderSubtaskItem).join('')}
      </ul>
      <form class="subtask-form" data-task-id="${task.id}">
        <input type="text" placeholder="Agregar subtarea..." data-role="subtask-input" aria-label="Nueva subtarea" />
        <button type="submit" aria-label="Agregar subtarea">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
        </button>
      </form>
    </div>
    <div class="task-actions">
      <button class="delete" data-action="delete" data-id="${task.id}" aria-label="Eliminar tarea">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      </button>
    </div>
  `;

  return li;
}

function renderSubtaskItem(subtask) {
  return `
    <li class="subtask-item ${subtask.completed ? 'completed' : ''}">
      <input type="checkbox" ${subtask.completed ? 'checked' : ''} data-action="toggle-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="${subtask.completed ? 'Marcar subtarea como pendiente' : 'Marcar subtarea como completada'}" />
      <span>${escapeHtml(subtask.title)}</span>
      <button data-action="delete-subtask" data-task-id="${subtask.task_id}" data-subtask-id="${subtask.id}" aria-label="Eliminar subtarea">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </li>
  `;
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

  submitButton.disabled = true;
  submitButton.classList.add('is-loading');
  submitButton.textContent = 'Agregando...';

  try {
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

    form.reset();
    await fetchTasks();
  } finally {
    submitButton.disabled = false;
    submitButton.classList.remove('is-loading');
    submitButton.innerHTML = submitButtonDefaultText;
  }
});

list.addEventListener('click', async (e) => {
  const actionTarget = e.target.closest('[data-action]');
  if (!actionTarget) return;

  const { action, id, taskId, subtaskId } = actionTarget.dataset;

  if (action === 'toggle') {
    await fetch(`${TASKS_URL}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: actionTarget.checked }),
    });
    await fetchTasks();
  }

  if (action === 'delete') {
    await fetch(`${TASKS_URL}/${id}`, { method: 'DELETE' });
    await fetchTasks();
  }

  if (action === 'toggle-subtask') {
    await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: actionTarget.checked }),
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

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderTasks(getFilteredTasks());
});

function syncSidebarA11y() {
  const isMobile = mobileMedia.matches;
  const isOpen = sidebar.classList.contains('open');

  if (!isMobile) {
    sidebar.removeAttribute('inert');
    sidebar.setAttribute('aria-hidden', 'false');
    filterToggle.setAttribute('aria-expanded', 'false');
  } else if (isOpen) {
    sidebar.removeAttribute('inert');
    sidebar.setAttribute('aria-hidden', 'false');
    filterToggle.setAttribute('aria-expanded', 'true');
  } else {
    sidebar.setAttribute('inert', '');
    sidebar.setAttribute('aria-hidden', 'true');
    filterToggle.setAttribute('aria-expanded', 'false');
  }
}

function openSidebar() {
  sidebar.classList.add('open');
  syncSidebarA11y();
  const firstBtn = filterNav.querySelector('.filter-btn');
  if (firstBtn) firstBtn.focus();
}

function closeSidebar(returnFocus = false) {
  const focusInside = document.activeElement && sidebar.contains(document.activeElement);
  sidebar.classList.remove('open');
  syncSidebarA11y();
  if (returnFocus && focusInside && filterToggle) {
    filterToggle.focus();
  }
}

function toggleSidebar() {
  if (sidebar.classList.contains('open')) {
    closeSidebar(true);
  } else {
    openSidebar();
  }
}

filterNav.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;

  currentFilter = btn.dataset.filter;

  for (const b of filterNav.querySelectorAll('.filter-btn')) {
    const active = b.dataset.filter === currentFilter;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  }

  renderTasks(getFilteredTasks());

  if (mobileMedia.matches) {
    closeSidebar(true);
  }
});

filterToggle.addEventListener('click', () => {
  toggleSidebar();
});

document.addEventListener('click', (e) => {
  if (
    mobileMedia.matches &&
    sidebar.classList.contains('open') &&
    !sidebar.contains(e.target) &&
    !filterToggle.contains(e.target)
  ) {
    closeSidebar(false);
  }
});

mobileMedia.addEventListener('change', syncSidebarA11y);

document.addEventListener('keydown', (e) => {
  const isMod = e.metaKey || e.ctrlKey;
  if (isMod && (e.key === 'n' || e.key === 'N')) {
    const active = document.activeElement;
    const editable =
      active &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.tagName === 'SELECT' ||
        active.isContentEditable);

    if (!editable) {
      e.preventDefault();
      const titleInput = document.getElementById('title');
      titleInput.focus();
      titleInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  if (e.key === 'Escape') {
    if (mobileMedia.matches && sidebar.classList.contains('open')) {
      closeSidebar(true);
    }
  }
});

(async function init() {
  syncSidebarA11y();
  await loadCategories();
  await fetchTasks();
})();
