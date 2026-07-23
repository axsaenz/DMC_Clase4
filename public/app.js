const TASKS_URL = '/api/tasks';
const CATEGORIES_URL = '/api/categories';

const PARTIAL_SUCCESS_MESSAGE =
  'Cambio guardado, pero no se pudo actualizar la lista. Recarga la página.';

const form = document.getElementById('task-form');
const list = document.getElementById('task-list');
const categorySelect = document.getElementById('category_id');
const statPending = document.getElementById('stat-pending');
const statDone = document.getElementById('stat-done');
const searchInput = document.getElementById('search');
const subtitle = document.getElementById('dash-subtitle');
const statusEl = document.getElementById('status');
const categoryStatus = document.getElementById('category-status');

const filterButtons = document.querySelectorAll('[data-filter]');
const submitButton = form.querySelector('button[type="submit"]');
const submitButtonDefaultText = submitButton.innerHTML;

let categories = [];
let allTasks = [];
let currentFilter = 'all';
let searchQuery = '';

const ICONS = {
  plus: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`,
};

async function loadCategories() {
  try {
    const res = await fetch(CATEGORIES_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('invalid shape');
    const valid = data.filter(
      (c) => c && c.id != null && typeof c.name === 'string'
    );
    categories = valid;
    if (valid.length < data.length) {
      setCategoryStatus('Algunas categorías no válidas se omitieron.', 'error');
    } else {
      setCategoryStatus('');
    }
  } catch (err) {
    categories = [];
    setCategoryStatus('No se pudieron cargar las categorías. Se usa “Sin categoría”.', 'error');
  }

  categorySelect.innerHTML =
    '<option value="">Sin categoría</option>' +
    categories
      .map((c) => `<option value="${escapeHtml(String(c.id))}">${escapeHtml(c.name)}</option>`)
      .join('');
}

async function fetchTasks() {
  try {
    const res = await fetch(TASKS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('invalid shape');
    const valid = data.map(normalizeTask).filter(Boolean);
    allTasks = valid;
    renderStats(allTasks);
    applyFilterAndRender();
    if (valid.length < data.length) {
      setStatus('Algunas tareas no válidas se omitieron.', 'error');
    } else {
      clearStatus();
    }
    return true;
  } catch (err) {
    renderStats(allTasks);
    applyFilterAndRender();
    setStatus('No se pudieron cargar las tareas.', 'error');
    return false;
  }
}

function renderStats(tasks) {
  const pending = tasks.filter((t) => !t.completed).length;
  const done = tasks.length - pending;
  statPending.textContent = String(pending);
  statDone.textContent = String(done);
}

function applyFilterAndRender() {
  let visible = allTasks;

  if (currentFilter === 'important') {
    visible = visible.filter((t) => t.priority === 'high');
  } else if (currentFilter === 'planned') {
    visible = visible.filter((t) => !!t.due_date);
  } else if (currentFilter === 'completed') {
    visible = visible.filter((t) => t.completed);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    visible = visible.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category_name || '').toLowerCase().includes(q)
    );
  }

  renderTasks(visible);
}

function renderTasks(tasks) {
  list.innerHTML = '';

  if (tasks.length === 0) {
    const message = allTasks.length === 0
      ? 'No hay tareas todavía. ¡Agrega una!'
      : 'No hay tareas que coincidan con tu búsqueda o filtro.';
    const li = document.createElement('li');
    li.className = 'empty-state';
    li.textContent = message;
    list.appendChild(li);
    return;
  }

  for (const task of tasks) {
    list.appendChild(renderTaskItem(task));
  }
}

function renderTaskItem(task) {
  const priority = normalizePriority(task.priority);

  const li = document.createElement('li');
  li.className = `task-item priority-${priority} ${!!task.completed ? 'completed' : ''}`;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'task-check';
  checkbox.checked = !!task.completed;
  checkbox.dataset.action = 'toggle';
  checkbox.dataset.id = task.id;
  checkbox.setAttribute(
    'aria-label',
    `${task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}: ${task.title}`
  );
  li.appendChild(checkbox);

  const content = document.createElement('div');
  content.className = 'task-content';

  const titleRow = document.createElement('div');
  titleRow.className = 'task-title-row';

  const title = document.createElement('span');
  title.className = 'task-title';
  title.textContent = task.title;
  titleRow.appendChild(title);

  if (priority === 'high') {
    const urgent = document.createElement('span');
    urgent.className = 'badge badge-urgent';
    urgent.textContent = 'Urgente';
    titleRow.appendChild(urgent);
  }

  if (task.category_name) {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = task.category_name;
    badge.style.backgroundColor = task.category_color || '#6b7280';
    titleRow.appendChild(badge);
  }

  content.appendChild(titleRow);

  if (task.description) {
    const desc = document.createElement('div');
    desc.className = 'task-description';
    desc.textContent = task.description;
    content.appendChild(desc);
  }

  const meta = document.createElement('div');
  meta.className = 'task-meta';

  const priorityLabel = document.createElement('span');
  priorityLabel.textContent = `Prioridad: ${priorityLabelText(priority)}`;
  meta.appendChild(priorityLabel);

  if (task.due_date) {
    const due = document.createElement('span');
    due.textContent = `Vence: ${task.due_date}`;
    meta.appendChild(due);
  }

  content.appendChild(meta);

  if (task.subtasks_total > 0) {
    const progressPct = Math.round((task.subtasks_done / task.subtasks_total) * 100);

    const barWrap = document.createElement('div');
    barWrap.className = 'progress-bar';
    const barFill = document.createElement('div');
    barFill.className = 'progress-fill';
    barFill.style.width = `${progressPct}%`;
    barWrap.appendChild(barFill);

    const progressLabel = document.createElement('div');
    progressLabel.className = 'progress-label';
    progressLabel.textContent = `${task.subtasks_done}/${task.subtasks_total} subtareas`;

    content.appendChild(barWrap);
    content.appendChild(progressLabel);
  }

  const subList = document.createElement('ul');
  subList.className = 'subtask-list';
  subList.dataset.taskId = task.id;
  for (const sub of task.subtasks || []) {
    subList.appendChild(renderSubtaskItem(sub));
  }
  content.appendChild(subList);

  const subtaskForm = document.createElement('form');
  subtaskForm.className = 'subtask-form';
  subtaskForm.dataset.taskId = task.id;

  const subInput = document.createElement('input');
  subInput.type = 'text';
  subInput.className = 'subtask-input';
  subInput.placeholder = 'Agregar subtarea...';
  subInput.dataset.role = 'subtask-input';
  subInput.setAttribute('aria-label', 'Nueva subtarea');

  const subButton = document.createElement('button');
  subButton.type = 'submit';
  subButton.className = 'btn-subtask';
  subButton.setAttribute('aria-label', 'Agregar subtarea');
  subButton.innerHTML = ICONS.plus;

  subtaskForm.appendChild(subInput);
  subtaskForm.appendChild(subButton);
  content.appendChild(subtaskForm);

  li.appendChild(content);

  const aside = document.createElement('div');
  aside.className = 'task-aside';

  if (task.due_date) {
    const dateBlock = document.createElement('div');
    dateBlock.className = 'task-date';
    const dateMain = document.createElement('span');
    dateMain.className = 'task-date-main';
    dateMain.textContent = formatDateShort(task.due_date);
    const dateSub = document.createElement('span');
    dateSub.className = 'task-date-sub';
    dateSub.textContent = task.due_date;
    dateBlock.appendChild(dateMain);
    dateBlock.appendChild(dateSub);
    aside.appendChild(dateBlock);
  }

  const actions = document.createElement('div');
  actions.className = 'task-actions';
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'icon-btn delete';
  delBtn.dataset.action = 'delete';
  delBtn.dataset.id = task.id;
  delBtn.setAttribute('aria-label', 'Eliminar tarea');
  delBtn.innerHTML = ICONS.trash;
  actions.appendChild(delBtn);
  aside.appendChild(actions);

  li.appendChild(aside);

  return li;
}

function renderSubtaskItem(subtask) {
  const li = document.createElement('li');
  li.className = `subtask-item ${!!subtask.completed ? 'completed' : ''}`;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'subtask-check';
  checkbox.checked = !!subtask.completed;
  checkbox.dataset.action = 'toggle-subtask';
  checkbox.dataset.taskId = subtask.task_id;
  checkbox.dataset.subtaskId = subtask.id;
  checkbox.setAttribute('aria-label', 'Completar subtarea');

  const span = document.createElement('span');
  span.textContent = subtask.title;

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'icon-btn delete subtask-delete';
  delBtn.dataset.action = 'delete-subtask';
  delBtn.dataset.taskId = subtask.task_id;
  delBtn.dataset.subtaskId = subtask.id;
  delBtn.setAttribute('aria-label', 'Eliminar subtarea');
  delBtn.innerHTML = ICONS.trash;

  li.appendChild(checkbox);
  li.appendChild(span);
  li.appendChild(delBtn);

  return li;
}

function normalizePriority(priority) {
  if (priority === 'low' || priority === 'medium' || priority === 'high') {
    return priority;
  }
  return 'medium';
}

function priorityLabelText(priority) {
  const normalized = normalizePriority(priority);
  if (normalized === 'high') return 'Alta';
  if (normalized === 'low') return 'Baja';
  return 'Media';
}

function normalizeSubtask(sub) {
  if (!sub || typeof sub !== 'object' || sub.id == null || sub.task_id == null || typeof sub.title !== 'string') {
    return null;
  }
  return {
    ...sub,
    title: String(sub.title),
    completed: !!sub.completed,
    task_id: sub.task_id,
  };
}

function normalizeTask(task) {
  if (!task || typeof task !== 'object' || task.id == null || typeof task.title !== 'string') {
    return null;
  }
  const subtasks = Array.isArray(task.subtasks)
    ? task.subtasks.map(normalizeSubtask).filter(Boolean)
    : [];
  return {
    ...task,
    title: String(task.title),
    description: typeof task.description === 'string' ? task.description : '',
    priority: normalizePriority(task.priority),
    completed: !!task.completed,
    due_date: task.due_date || null,
    category_id: task.category_id || null,
    category_name: typeof task.category_name === 'string' ? task.category_name : null,
    category_color: typeof task.category_color === 'string' ? task.category_color : null,
    subtasks_total: subtasks.length,
    subtasks_done: subtasks.filter((s) => s.completed).length,
    subtasks,
  };
}

function formatDateShort(dateString) {
  try {
    const [y, m, d] = dateString.split('-').map(Number);
    if (!y || !m || !d) return dateString;
    const date = new Date(y, m - 1, d);
    if (isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return dateString;
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

let statusTimeout;

function setStatus(message, type = '') {
  clearTimeout(statusTimeout);
  statusEl.textContent = message;
  statusEl.className = 'status-region' + (type ? ' ' + type : '');
  if (type === 'success' && message) {
    statusTimeout = setTimeout(() => {
      statusEl.textContent = '';
      statusEl.className = 'status-region';
    }, 3000);
  }
}

function clearStatus() {
  clearTimeout(statusTimeout);
  statusEl.textContent = '';
  statusEl.className = 'status-region';
}

function setCategoryStatus(message, type = '') {
  categoryStatus.textContent = message;
  categoryStatus.className = 'field-status' + (type ? ' ' + type : '');
}

function setFilter(filter) {
  currentFilter = filter;
  filterButtons.forEach((btn) => {
    const isActive = btn.dataset.filter === filter;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
  applyFilterAndRender();
}

function setGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    subtitle.textContent = 'Buenos días. Aquí está tu resumen ejecutivo.';
  } else if (hour < 18) {
    subtitle.textContent = 'Enfócate en lo que importa esta tarde.';
  } else {
    subtitle.textContent = 'Revisa tus logros al final del día.';
  }
}

filterButtons.forEach((btn) => {
  btn.addEventListener('click', () => setFilter(btn.dataset.filter));
});

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value.trim();
  applyFilterAndRender();
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (form.dataset.pending === 'true') return;
  form.dataset.pending = 'true';

  const title = document.getElementById('title').value;
  const description = document.getElementById('description').value;
  const priority = document.getElementById('priority').value;
  const due_date = document.getElementById('due_date').value || null;
  const category_id = categorySelect.value || null;

  submitButton.disabled = true;
  submitButton.classList.add('is-loading');
  submitButton.textContent = 'Agregando...';

  try {
    const res = await fetch(TASKS_URL, {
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
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    form.reset();
    const refreshed = await fetchTasks();
    if (refreshed) {
      setStatus('Tarea agregada.', 'success');
    } else {
      setStatus(PARTIAL_SUCCESS_MESSAGE, 'error');
    }
  } catch (err) {
    setStatus('No se pudo crear la tarea. Inténtalo de nuevo.', 'error');
  } finally {
    form.dataset.pending = 'false';
    submitButton.disabled = false;
    submitButton.classList.remove('is-loading');
    submitButton.innerHTML = submitButtonDefaultText;
  }
});

list.addEventListener('click', async (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger || trigger.disabled) return;

  const { action, id, taskId, subtaskId } = trigger.dataset;

  if (action === 'toggle') {
    const previous = !trigger.checked;
    trigger.disabled = true;
    let putOk = false;
    try {
      const res = await fetch(`${TASKS_URL}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: trigger.checked }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      putOk = true;
      const refreshed = await fetchTasks();
      if (refreshed) {
        clearStatus();
      } else {
        setStatus(PARTIAL_SUCCESS_MESSAGE, 'error');
      }
    } catch (err) {
      if (!putOk) trigger.checked = previous;
      setStatus('No se pudo actualizar la tarea.', 'error');
    } finally {
      trigger.disabled = false;
    }
  }

  if (action === 'delete') {
    trigger.disabled = true;
    try {
      const res = await fetch(`${TASKS_URL}/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const refreshed = await fetchTasks();
      if (refreshed) {
        clearStatus();
      } else {
        setStatus(PARTIAL_SUCCESS_MESSAGE, 'error');
      }
    } catch (err) {
      setStatus('No se pudo eliminar la tarea.', 'error');
    } finally {
      trigger.disabled = false;
    }
  }

  if (action === 'toggle-subtask') {
    const previous = !trigger.checked;
    trigger.disabled = true;
    let putOk = false;
    try {
      const res = await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: trigger.checked }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      putOk = true;
      const refreshed = await fetchTasks();
      if (refreshed) {
        clearStatus();
      } else {
        setStatus(PARTIAL_SUCCESS_MESSAGE, 'error');
      }
    } catch (err) {
      if (!putOk) trigger.checked = previous;
      setStatus('No se pudo actualizar la subtarea.', 'error');
    } finally {
      trigger.disabled = false;
    }
  }

  if (action === 'delete-subtask') {
    trigger.disabled = true;
    try {
      const res = await fetch(`${TASKS_URL}/${taskId}/subtasks/${subtaskId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const refreshed = await fetchTasks();
      if (refreshed) {
        clearStatus();
      } else {
        setStatus(PARTIAL_SUCCESS_MESSAGE, 'error');
      }
    } catch (err) {
      setStatus('No se pudo eliminar la subtarea.', 'error');
    } finally {
      trigger.disabled = false;
    }
  }
});

list.addEventListener('submit', async (e) => {
  if (!e.target.classList.contains('subtask-form')) return;
  e.preventDefault();
  if (e.target.dataset.pending === 'true') return;
  e.target.dataset.pending = 'true';

  const taskId = e.target.dataset.taskId;
  const input = e.target.querySelector('[data-role="subtask-input"]');
  const submitBtn = e.target.querySelector('button[type="submit"]');
  const title = input.value.trim();

  if (!title) {
    e.target.dataset.pending = 'false';
    return;
  }

  const previousValue = input.value;
  input.value = '';
  if (submitBtn) submitBtn.disabled = true;

  try {
    const res = await fetch(`${TASKS_URL}/${taskId}/subtasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const refreshed = await fetchTasks();
    if (refreshed) {
      clearStatus();
    } else {
      setStatus(PARTIAL_SUCCESS_MESSAGE, 'error');
    }
  } catch (err) {
    input.value = previousValue;
    setStatus('No se pudo agregar la subtarea.', 'error');
  } finally {
    e.target.dataset.pending = 'false';
    if (submitBtn) submitBtn.disabled = false;
  }
});

(async function init() {
  setGreeting();
  await loadCategories();
  await fetchTasks();
})();
