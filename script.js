const STORAGE_KEY = 'tasks';
const DEFAULT_PRIORITY = 'medium';

let tasks = [];
let currentFilter = 'all';
let currentSort = 'date-added';
let searchQuery = '';
let currentCategory = 'all';
let currentView = 'tasks';

const priorityOrder = {
    high: 0,
    medium: 1,
    low: 2
};


function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

let enteringTaskId = null;
let editingTaskId = null;
let notingTaskId = null;

const elements = {
    html: document.documentElement,
    themeBtn: document.getElementById('theme-btn'),
    taskInput: document.getElementById('task-input'),
    catSelect: document.getElementById('cat-select'),
    priSelect: document.getElementById('pri-select'),
    dateInput: document.getElementById('date-input'),
    pageTitle: document.getElementById('page-title'),
    tasks: document.getElementById('tasks'),
    statTotal: document.getElementById('stat-total'),
    statActive: document.getElementById('stat-active'),
    statDone: document.getElementById('stat-done'),
    statDueSoon: document.getElementById('stat-due-soon'),
    statOverdue: document.getElementById('stat-overdue'),
    confirmOverlay: document.getElementById('confirm-overlay'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    confirmActionBtn: document.getElementById('confirm-action-btn'),
    sidebar: document.getElementById('sidebar'),
    editPanel: document.getElementById('edit-panel'),
    editPanelTitle: document.getElementById('edit-panel-title'),
    editPanelCategory: document.getElementById('edit-panel-category'),
    editPanelPriority: document.getElementById('edit-panel-priority'),
    editPanelDate: document.getElementById('edit-panel-date'),
    notePanel: document.getElementById('note-panel'),
    notePanelText: document.getElementById('note-panel-text')
};

function applyTheme(theme) {
    elements.html.dataset.theme = theme;
    elements.themeBtn.innerHTML = theme === 'dark' ? '&#9728;' : '&#9681;';
    elements.themeBtn.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    localStorage.setItem('theme', theme);
}

function toggleTheme() {
    const currentTheme = elements.html.dataset.theme || 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
}

function toggleSidebar() {
    elements.sidebar.classList.toggle('open');
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    applyTheme(savedTheme);
}


function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        console.error('Tasks could not be saved:', error);
    }
    updateStats();
}

function loadTasks() {
    try {
        const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        tasks = Array.isArray(savedTasks) ? savedTasks : [];
    } catch (error) {
        tasks = [];
    }
}

function getDaysDiff(date) {
    if (!date) return null;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dueDate = new Date(date);
    dueDate.setHours(0, 0, 0, 0);

    return Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
}

function isToday(timestamp) {
    const date = new Date(timestamp);
    const today = new Date();

    return date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();
}

function updateStats() {
    const done = tasks.filter(task => task.done).length;

    const dueSoon = tasks.filter(task => {
        const daysDiff = getDaysDiff(task.date);
        return !task.done && daysDiff !== null && daysDiff >= 0 && daysDiff <= 3;
    }).length;

    const overdue = tasks.filter(task => {
        const daysDiff = getDaysDiff(task.date);
        return !task.done && daysDiff !== null && daysDiff < 0;
    }).length;

    elements.statTotal.textContent = tasks.length;
    elements.statActive.textContent = tasks.length - done;
    elements.statDone.textContent = done;
    elements.statDueSoon.textContent = dueSoon;
    elements.statOverdue.textContent = overdue;
}

function createTaskHtml(task) {
    const priorityColors = { high: 'var(--danger)', medium: 'var(--warn)', low: 'var(--success)' };
    const priorityColor = priorityColors[task.priority] || 'var(--text3)';


    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dueDate = task.date ? new Date(task.date) : null;

    if (dueDate) {
        dueDate.setHours(0, 0, 0, 0);
    }

    const daysDiff = dueDate ? Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24)) : null;

    const isDueSoon = daysDiff !== null && daysDiff <= 3 && daysDiff > 1 && !task.done;
    const isDueTomorrow = daysDiff === 1 && !task.done;
    const isDueToday = daysDiff === 0 && !task.done;
    const isOverdue = daysDiff !== null && daysDiff < 0 && !task.done;

    let dueWarning = '';

    if (isDueSoon) {
        dueWarning = ` &#9888; (${daysDiff} days left)`;
    } else if (isDueTomorrow) {
        dueWarning = ` &#9888; (1 day left)`;
    } else if (isDueToday) {
        dueWarning = ` &#9888; (due today)`;
    } else if (isOverdue) {
        const overdueDays = Math.abs(daysDiff);
        dueWarning = ` &#9888; (${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} overdue)`;
    }

    return `
        <div class="task-card ${task.done ? 'done-card' : ''} ${task.id === enteringTaskId ? 'entering' : ''}" data-id="${task.id}">
            <div class="task-left">
                <div class="check ${task.done ? 'checked' : ''}" onclick="toggleDone('${task.id}')"></div>
                <div class="task-info">
                    <div class="task-top">
                       <span class="task-text ${task.done ? 'done' : ''}">${escapeHtml(task.text)}</span>

                        <span class="badge pri-${task.priority}" style="color:${priorityColor}">${task.priority}</span>
                        ${task.category ? `<span class="cat-badge">${task.category}</span>` : ''}
                    </div>
                     ${task.date ? `<span class="task-date ${isOverdue || isDueTomorrow || isDueToday ? 'overdue' : isDueSoon ? 'due-soon' : ''}">Due: ${task.date}${dueWarning}</span>` : ''}
                </div>
            </div>
            <div class="task-actions">
                <button class="star-btn icon-btn ${task.important ? 'important' : ''}" onclick="toggleImportant('${task.id}')" aria-label="Toggle important" title="Important">
    <svg class="action-icon star-outline" aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" focusable="false">
        <path d="M10 2.77l1.88 3.82c.15.3.43.51.76.56l4.21.61-3.05 2.97c-.24.23-.35.57-.29.9l.72 4.19-3.77-1.98a1 1 0 00-.93 0l-3.77 1.98.72-4.19a1 1 0 00-.29-.9L3.15 7.76l4.21-.61c.33-.05.61-.26.76-.56L10 2.77zm0-1.12a1 1 0 00-.9.56L7.23 6.03l-4.21.61a1 1 0 00-.55 1.7l3.05 2.97-.72 4.19a1 1 0 001.45 1.05L10 14.57l3.75 1.98a1 1 0 001.45-1.05l-.72-4.19 3.05-2.97a1 1 0 00-.55-1.7l-4.21-.61-1.88-3.82a1 1 0 00-.9-.56z" fill="currentColor"></path>
    </svg>

    <svg class="action-icon star-filled" aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" focusable="false">
        <path d="M10.9 2.22a1 1 0 00-1.8 0L7.23 6.03l-4.21.61a1 1 0 00-.55 1.7l3.05 2.97-.72 4.19a1 1 0 001.45 1.05L10 14.57l3.75 1.98a1 1 0 001.45-1.05l-.72-4.19 3.05-2.97a1 1 0 00-.55-1.7l-4.21-.61L10.9 2.22z" fill="currentColor"></path>
    </svg>
</button>


                <button class="note-btn icon-btn ${task.note ? 'has-note' : ''}" onclick="openNotePanel('${task.id}')" aria-label="Edit note" title="Note">
    <svg class="action-icon" aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" focusable="false">
        <path d="M5.5 3A2.5 2.5 0 003 5.5v9A2.5 2.5 0 005.5 17h6.09c.53 0 1.04-.21 1.42-.59l3.4-3.4c.38-.38.59-.89.59-1.42V5.5A2.5 2.5 0 0014.5 3h-9zM4 5.5C4 4.67 4.67 4 5.5 4h9c.83 0 1.5.67 1.5 1.5V11h-2.5A2.5 2.5 0 0011 13.5V16H5.5A1.5 1.5 0 014 14.5v-9zM12 15.29V13.5c0-.83.67-1.5 1.5-1.5h1.79L12 15.29z" fill="currentColor"></path>
    </svg>
</button>
                <button class="edit-btn icon-btn" onclick="startEditTask('${task.id}')">&#9998;</button>
                <button class="del-btn icon-btn" onclick="deleteTask('${task.id}')">&#10005</button>
                
            </div>
        </div>`;
}

function renderTasks() {
    const visibleTasks = getVisibleTasks();

    if (visibleTasks.length === 0) {
        elements.tasks.innerHTML = createEmptyStateHtml();
        updateStats();
        return;
    }

    elements.tasks.innerHTML = visibleTasks.map(task => createTaskHtml(task)).join('');
    enteringTaskId = null;
    updateStats();
}

function getVisibleTasks() {
    let visibleTasks = [...tasks];

    if (currentView === 'my-day') {
        visibleTasks = visibleTasks.filter(task => task.createdAt && isToday(task.createdAt));
    } else if (currentView === 'important') {
        visibleTasks = visibleTasks.filter(task => task.important);
    } else if (currentView === 'planned') {
        visibleTasks = visibleTasks.filter(task => task.date);
    }

    if (currentFilter === 'active') {
        visibleTasks = visibleTasks.filter(task => !task.done);
    } else if (currentFilter === 'done') {
        visibleTasks = visibleTasks.filter(task => task.done);
    } else if (currentFilter === 'high') {
        visibleTasks = visibleTasks.filter(task => task.priority === 'high');
    }

    if (currentCategory !== 'all') {
        visibleTasks = visibleTasks.filter(task => task.category === currentCategory);
    }

    if (searchQuery) {
        visibleTasks = visibleTasks.filter(task =>
            (task.text || '').toLowerCase().includes(searchQuery) ||
            (task.category || '').toLowerCase().includes(searchQuery)
        );
    }

    if (currentSort === 'deadline') {
        visibleTasks.sort((a, b) => {
            if (!a.date && !b.date) return 0;
            if (!a.date) return 1;
            if (!b.date) return -1;

            return a.date.localeCompare(b.date);
        });
    } else if (currentSort === 'priority') {
        visibleTasks.sort((a, b) => {
            return priorityOrder[a.priority] - priorityOrder[b.priority];
        });
    } else {
        visibleTasks.sort((a, b) => {
            return b.createdAt - a.createdAt;
        });
    }

    return visibleTasks;
}

function createEmptyStateHtml() {
    let title = 'No tasks yet.';
    let subtitle = 'Add something to get started.';
    let showIcon = true;


    if (searchQuery) {
        title = 'No matching tasks.';
        subtitle = 'Try a different search.';
        showIcon = false;
    } else if (currentView === 'my-day') {
        title = 'No tasks for today.';
        subtitle = 'Tasks you add today will appear here.';
        showIcon = false;
    } else if (currentView === 'important') {
        title = 'No important tasks.';
        subtitle = 'Star a task to see it here.';
        showIcon = false;
    } else if (currentView === 'planned') {
        title = 'No planned tasks.';
        subtitle = 'Tasks with due dates will appear here.';
        showIcon = false;
    } else if (currentFilter === 'active') {
        title = 'No active tasks.';
        subtitle = 'Everything is completed.';
        showIcon = false;
    } else if (currentFilter === 'done') {
        title = 'No completed tasks.';
        subtitle = 'Completed tasks will appear here.';
        showIcon = false;
    } else if (currentFilter === 'high') {
        title = 'No high priority tasks.';
        subtitle = 'High priority tasks will appear here.';
        showIcon = false;
    }

    return `
        <div class = "empty">
            ${showIcon ? '<div class="empty-icon">&#9998;</div>' : ''}
            <div>${title}</div>
            <div>${subtitle}</div>
        </div>
    `;
}


function addTask() {
    const text = elements.taskInput.value.trim();
    if (!text) return;

    if (currentView === 'planned' && !elements.dateInput.value) {
        elements.dateInput.type = 'date';
        elements.dateInput.focus();
        elements.dateInput.showPicker?.();
        return;
    }

    const newTask = {
        id: String(Date.now()),
        text: text,
        done: false,
        category: elements.catSelect.value,
        priority: elements.priSelect.value,
        date: elements.dateInput.value,
        note: '',
        important: currentView === 'important',
        createdAt: Date.now()
    };


    tasks.push(newTask);
    enteringTaskId = newTask.id;
    saveTasks();
    renderTasks();

    elements.taskInput.value = '';
    elements.catSelect.value = '';
    elements.priSelect.value = DEFAULT_PRIORITY;
    elements.dateInput.value = '';
    elements.dateInput.type = 'text';
}

function toggleDone(id) {
    const task = tasks.find(task => task.id === id);
    if (!task) return;

    task.done = !task.done;
    saveTasks();
    renderTasks();
}

function toggleImportant(id) {
    const task = tasks.find(task => task.id === id);
    if (!task) return;

    task.important = !task.important;
    saveTasks();
    renderTasks();
}

function deleteTask(id) {
    const card = document.querySelector(`[data-id="${id}"]`);

    if (card) {
        card.classList.add('removing');

        setTimeout(() => {
            tasks = tasks.filter(task => task.id !== id);
            saveTasks();
            renderTasks();
        }, 350);
        return;
    }
    tasks = tasks.filter(task => task.id !== id);
    saveTasks();
    renderTasks();
}

function clearCompleted() {
    if (!tasks.some(task => task.done)) return;

    openConfirmPopup(
        'Clear completed tasks?',
        'This will remove all completed tasks.',
        'Clear',
        () => {
            tasks = tasks.filter(task => !task.done);
            saveTasks();
            renderTasks();
        }
    );
}

let confirmAction = null;

function clearAllTasks() {
    if (tasks.length === 0) return;

    openConfirmPopup(
        'Clear all tasks?',
        'This will remove every task.',
        'Clear All',
        () => {
            tasks = [];
            saveTasks();
            renderTasks();
        }
    )
}

function openConfirmPopup(title, message, actionText, action) {
    confirmAction = action;

    elements.confirmTitle.textContent = title;
    elements.confirmMessage.textContent = message;
    elements.confirmActionBtn.textContent = actionText;

    elements.confirmOverlay.classList.add('show');
}

function closeConfirmPopup() {
    confirmAction = null;
    elements.confirmOverlay.classList.remove('show');
}

function runConfirmAction() {
    if (confirmAction) {
        confirmAction();
    }

    closeConfirmPopup();
}

function openDateInput(event) {
    const dateInput = event.currentTarget;

    if (dateInput.type === 'text') {
        event.preventDefault();
        dateInput.type = 'date';
        dateInput.focus();
        dateInput.showPicker?.();
    }
}

function setFilter(filter, button) {
    currentFilter = filter;

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
    })
    button.classList.add('active');
    renderTasks();
}

function setSort(sortBy) {
    currentSort = sortBy;
    renderTasks();
}

function setSearch(value) {
    searchQuery = value.toLowerCase().trim();
    renderTasks();
}

function setCategory(category) {
    currentCategory = category;
    renderTasks();
}

function setView(view, button) {
    currentView = view;

    document.querySelectorAll('.sidebar-link').forEach(link => {
        link.classList.remove('active');
    })

    button.classList.add('active');
    updatePageTitle();
    renderTasks();
}

function updatePageTitle() {
    const titles = {
        tasks: 'to<span>-</span>do list<span>.</span>',
        'my-day': 'my day',
        important: 'important',
        planned: 'planned'
    };

    elements.pageTitle.innerHTML = titles[currentView] || 'to<span>-</span>do list<span>.</span>';
}

function startEditTask(id) {
    const task = tasks.find(task => task.id === id);
    if (!task) return;

    elements.sidebar.classList.remove('open');
    elements.notePanel.classList.remove('open');
    editingTaskId = id;

    elements.editPanelTitle.value = task.text;
    elements.editPanelCategory.value = task.category;
    elements.editPanelPriority.value = task.priority;
    elements.editPanelDate.value = task.date;

    elements.editPanel.classList.add('open');
}

function saveEditPanel() {
    if (!editingTaskId) return;

    const task = tasks.find(task => task.id === editingTaskId);
    if (!task) return;

    const newText = elements.editPanelTitle.value.trim();
    if (!newText) return;

    task.text = newText;
    task.category = elements.editPanelCategory.value;
    task.priority = elements.editPanelPriority.value;
    task.date = elements.editPanelDate.value;

    closeEditPanel();
    saveTasks();
    renderTasks();
}

function closeEditPanel() {
    editingTaskId = null;
    elements.editPanel.classList.remove('open');
}

function openNotePanel(id) {
    const task = tasks.find(task => task.id === id);
    if (!task) return;

    elements.sidebar.classList.remove('open');
    elements.editPanel.classList.remove('open');

    notingTaskId = id;
    elements.notePanelText.value = task.note || '';
    elements.notePanel.classList.add('open');
    elements.notePanelText.focus();
}

function saveNotePanel() {
    if (!notingTaskId) return;

    const task = tasks.find(task => task.id === notingTaskId);
    if (!task) return;

    task.note = elements.notePanelText.value.trim();

    closeNotePanel();
    saveTasks();
    renderTasks();
}

function closeNotePanel() {
    notingTaskId = null;
    elements.notePanel.classList.remove('open');
}

document.addEventListener('click', function (event) {
    const clickedInsideSidebar = elements.sidebar.contains(event.target);

    if (!clickedInsideSidebar && elements.sidebar.classList.contains('open')) {
        elements.sidebar.classList.remove('open');
    }
});

elements.confirmActionBtn.addEventListener('click', runConfirmAction);

loadTheme();
loadTasks();
renderTasks();




