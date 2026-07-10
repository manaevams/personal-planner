"use strict";

const STORAGE_KEY = "myPlannerTasks";
const VALID_CATEGORIES = ["Учёба", "Работа", "Личное", "Другое"];
const VALID_PRIORITIES = ["low", "medium", "high"];
const VALID_STATUSES = ["new", "in-progress", "done"];

const taskList = document.querySelector("#task-list");
const taskForm = document.querySelector("#task-form");
const taskModal = document.querySelector("#task-modal");
const confirmModal = document.querySelector("#confirm-modal");
const addTaskButton = document.querySelector("#add-task-button");
const clearAllButton = document.querySelector("#clear-all-button");
const titleInput = document.querySelector("#task-title");
const descriptionInput = document.querySelector("#task-description");
const categoryInput = document.querySelector("#task-category");
const priorityInput = document.querySelector("#task-priority");
const statusInput = document.querySelector("#task-status");
const dueDateInput = document.querySelector("#task-due-date");
const taskIdInput = document.querySelector("#task-id");
const titleError = document.querySelector("#title-error");
const taskModalTitle = document.querySelector("#task-modal-title");
const confirmMessage = document.querySelector("#confirm-message");
const confirmActionButton = document.querySelector("#confirm-action-button");
const searchInput = document.querySelector("#search-input");
const statusFilter = document.querySelector("#status-filter");
const priorityFilter = document.querySelector("#priority-filter");
const categoryFilter = document.querySelector("#category-filter");
const sortSelect = document.querySelector("#sort-select");
const totalCount = document.querySelector("#total-count");
const doneCount = document.querySelector("#done-count");
const progressCount = document.querySelector("#progress-count");
const overdueCount = document.querySelector("#overdue-count");
const toastContainer = document.querySelector("#toast-container");

let tasks = loadTasks();
let lastTrigger = null;
let pendingConfirmation = null;

function loadTasks() {
  try {
    const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(savedTasks) ? savedTasks.filter(isValidTask) : [];
  } catch {
    return [];
  }
}

function isValidTask(task) {
  return Boolean(
    task &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.description === "string" &&
      VALID_CATEGORIES.includes(task.category) &&
      VALID_PRIORITIES.includes(task.priority) &&
      VALID_STATUSES.includes(task.status) &&
      typeof task.dueDate === "string" &&
      typeof task.createdAt === "string" &&
      (typeof task.completedAt === "string" || task.completedAt === null)
  );
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function createTask(data) {
  const now = new Date().toISOString();
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ...data,
    createdAt: now,
    completedAt: data.status === "done" ? now : null,
  };
}

function validateTaskForm() {
  const title = titleInput.value.trim();
  const description = descriptionInput.value.slice(0, 500);

  if (!title) {
    titleError.textContent = "Введите название задачи";
    titleInput.setAttribute("aria-invalid", "true");
    titleInput.focus();
    return null;
  }

  titleError.textContent = "";
  titleInput.removeAttribute("aria-invalid");
  return {
    title: title.slice(0, 100),
    description,
    category: categoryInput.value,
    priority: priorityInput.value,
    status: statusInput.value,
    dueDate: dueDateInput.value,
  };
}

function renderTasks() {
  taskList.replaceChildren();
  clearAllButton.disabled = tasks.length === 0;
  renderStats();

  if (tasks.length === 0) {
    taskList.append(createEmptyState());
    return;
  }

  const visibleTasks = getFilteredAndSortedTasks();
  if (visibleTasks.length === 0) {
    taskList.append(createNoResultsState());
    return;
  }
  visibleTasks.forEach((task) => taskList.append(createTaskCard(task)));
}

function getFilteredAndSortedTasks() {
  const searchTerm = searchInput.value.trim().toLocaleLowerCase("ru-RU");
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = task.title.toLocaleLowerCase("ru-RU").includes(searchTerm);
    const matchesStatus = statusFilter.value === "all" || task.status === statusFilter.value;
    const matchesPriority = priorityFilter.value === "all" || task.priority === priorityFilter.value;
    const matchesCategory = categoryFilter.value === "all" || task.category === categoryFilter.value;
    return matchesSearch && matchesStatus && matchesPriority && matchesCategory;
  });

  return [...visibleTasks].sort((first, second) => {
    if (sortSelect.value === "newest") return new Date(second.createdAt) - new Date(first.createdAt);
    if (sortSelect.value === "priority") return priorityOrder[first.priority] - priorityOrder[second.priority];
    if (sortSelect.value === "alphabetical") return first.title.localeCompare(second.title, "ru");

    if (!first.dueDate && !second.dueDate) return 0;
    if (!first.dueDate) return 1;
    if (!second.dueDate) return -1;
    return new Date(first.dueDate) - new Date(second.dueDate);
  });
}

function renderStats() {
  totalCount.textContent = String(tasks.length);
  doneCount.textContent = String(tasks.filter((task) => task.status === "done").length);
  progressCount.textContent = String(tasks.filter((task) => task.status === "in-progress").length);
  overdueCount.textContent = String(tasks.filter(isOverdue).length);
}

function isOverdue(task) {
  return Boolean(task.dueDate && task.status !== "done" && new Date(task.dueDate) < new Date());
}

function createEmptyState() {
  const emptyState = document.createElement("div");
  emptyState.className = "empty-state";
  emptyState.id = "empty-state";
  emptyState.innerHTML = `
    <div class="empty-state__icon" aria-hidden="true">✓</div>
    <h3>Задач пока нет</h3>
    <p>Добавьте первую задачу, чтобы начать планирование</p>
  `;
  return emptyState;
}

function createNoResultsState() {
  const emptyState = document.createElement("div");
  emptyState.className = "empty-state";
  emptyState.innerHTML = `
    <div class="empty-state__icon" aria-hidden="true">⌕</div>
    <h3>Подходящих задач не найдено</h3>
    <p>Измените условия поиска или фильтрации</p>
  `;
  const resetButton = document.createElement("button");
  resetButton.className = "button button--secondary";
  resetButton.type = "button";
  resetButton.dataset.action = "reset-filters";
  resetButton.textContent = "Сбросить фильтры";
  emptyState.append(resetButton);
  return emptyState;
}

function createTaskCard(task) {
  const article = document.createElement("article");
  const isDone = task.status === "done";
  article.className = `task-card${isDone ? " task-card--done" : ""}`;
  article.dataset.taskId = task.id;

  const topLine = document.createElement("div");
  topLine.className = "task-card__top";
  const checkboxLabel = document.createElement("label");
  checkboxLabel.className = "check-control";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = isDone;
  checkbox.dataset.action = "toggle-done";
  checkbox.setAttribute("aria-label", "Отметить задачу выполненной");
  const taskTitle = document.createElement("h3");
  taskTitle.className = "task-card__title";
  taskTitle.textContent = task.title;
  checkboxLabel.append(checkbox, taskTitle);
  topLine.append(checkboxLabel);
  article.append(topLine);

  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-card__description";
    description.textContent = task.description;
    article.append(description);
  }

  const meta = document.createElement("div");
  meta.className = "task-card__meta";
  meta.append(
    createBadge("task-card__badge task-card__badge--category", task.category),
    createBadge(`task-card__badge task-card__badge--${task.priority}`, getPriorityLabel(task.priority))
  );
  article.append(meta);

  const footer = document.createElement("div");
  footer.className = "task-card__footer";
  const statusLabel = document.createElement("label");
  statusLabel.className = "task-card__status";
  statusLabel.textContent = "Статус";
  const statusSelect = document.createElement("select");
  statusSelect.dataset.action = "change-status";
  statusSelect.setAttribute("aria-label", "Статус задачи");
  [
    ["new", "Новая"],
    ["in-progress", "В процессе"],
    ["done", "Готово"],
  ].forEach(([value, text]) => {
    const option = new Option(text, value, false, value === task.status);
    statusSelect.add(option);
  });
  statusLabel.append(statusSelect);
  footer.append(statusLabel);

  const deadline = document.createElement("span");
  deadline.className = `task-card__deadline${isOverdue(task) ? " task-card__deadline--overdue" : ""}`;
  deadline.textContent = task.dueDate ? `Срок: ${formatDate(task.dueDate)}` : "Без срока";
  footer.append(deadline);
  if (isOverdue(task)) footer.append(createBadge("task-card__badge task-card__badge--overdue", "Просрочено"));
  article.append(footer);

  const actions = document.createElement("div");
  actions.className = "task-card__actions";
  actions.append(
    createActionButton("Редактировать", "edit-task", "button button--secondary"),
    createActionButton("Удалить", "delete-task", "button button--danger")
  );
  article.append(actions);
  return article;
}

function createBadge(className, text) {
  const badge = document.createElement("span");
  badge.className = className;
  badge.textContent = text;
  return badge;
}

function createActionButton(text, action, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.dataset.action = action;
  button.textContent = text;
  return button;
}

function getPriorityLabel(priority) {
  return { low: "Низкий", medium: "Средний", high: "Высокий" }[priority];
}

function formatDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Без срока";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function openTaskModal(task = null, trigger = null) {
  lastTrigger = trigger || document.activeElement;
  taskForm.reset();
  titleError.textContent = "";
  titleInput.removeAttribute("aria-invalid");
  taskIdInput.value = task?.id || "";
  taskModalTitle.textContent = task ? "Редактирование задачи" : "Новая задача";

  if (task) {
    titleInput.value = task.title;
    descriptionInput.value = task.description;
    categoryInput.value = task.category;
    priorityInput.value = task.priority;
    statusInput.value = task.status;
    dueDateInput.value = task.dueDate;
  } else {
    categoryInput.value = "Учёба";
    priorityInput.value = "medium";
    statusInput.value = "new";
  }

  showModal(taskModal);
  titleInput.focus();
}

function closeTaskModal() {
  hideModal(taskModal);
  taskForm.reset();
  titleError.textContent = "";
  titleInput.removeAttribute("aria-invalid");
  restoreFocus();
}

function openConfirmation(message, action, trigger) {
  lastTrigger = trigger || document.activeElement;
  pendingConfirmation = action;
  confirmMessage.textContent = message;
  showModal(confirmModal);
  confirmActionButton.focus();
}

function closeConfirmation() {
  pendingConfirmation = null;
  hideModal(confirmModal);
  restoreFocus();
}

function showModal(modal) {
  modal.hidden = false;
  modal.setAttribute("aria-hidden", "false");
}

function hideModal(modal) {
  modal.hidden = true;
  modal.setAttribute("aria-hidden", "true");
}

function restoreFocus() {
  if (lastTrigger instanceof HTMLElement) lastTrigger.focus();
  lastTrigger = null;
}

function updateTask(id, data) {
  tasks = tasks.map((task) => {
    if (task.id !== id) return task;
    const statusChangedToDone = task.status !== "done" && data.status === "done";
    return {
      ...task,
      ...data,
      completedAt: data.status === "done" ? (statusChangedToDone ? new Date().toISOString() : task.completedAt || new Date().toISOString()) : null,
    };
  });
  saveTasks();
  renderTasks();
}

function changeTaskStatus(id, status) {
  const task = tasks.find((item) => item.id === id);
  if (!task || !VALID_STATUSES.includes(status)) return;
  updateTask(id, { ...task, status });
}

function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  saveTasks();
  renderTasks();
}

function resetFilters() {
  searchInput.value = "";
  statusFilter.value = "all";
  priorityFilter.value = "all";
  categoryFilter.value = "all";
  sortSelect.value = "due-date";
  renderTasks();
}

function showToast(message) {
  toastContainer.replaceChildren();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  toastContainer.append(toast);
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => toast.remove(), 3000);
}

addTaskButton.addEventListener("click", () => openTaskModal(null, addTaskButton));

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = validateTaskForm();
  if (!data) return;

  if (taskIdInput.value) {
    updateTask(taskIdInput.value, data);
    showToast("Задача обновлена");
  } else {
    tasks.push(createTask(data));
    saveTasks();
    renderTasks();
    showToast("Задача добавлена");
  }
  closeTaskModal();
});

titleInput.addEventListener("input", () => {
  if (titleInput.value.trim()) {
    titleError.textContent = "";
    titleInput.removeAttribute("aria-invalid");
  }
});

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "reset-filters") {
    resetFilters();
    return;
  }
  const card = button.closest("[data-task-id]");
  const task = tasks.find((item) => item.id === card?.dataset.taskId);
  if (!task) return;

  if (button.dataset.action === "edit-task") openTaskModal(task, button);
  if (button.dataset.action === "delete-task") {
    openConfirmation(`Удалить задачу «${task.title}»?`, () => {
      deleteTask(task.id);
      showToast("Задача удалена");
    }, button);
  }
});

taskList.addEventListener("change", (event) => {
  const control = event.target.closest("[data-action]");
  const card = control?.closest("[data-task-id]");
  if (!control || !card) return;
  if (control.dataset.action === "change-status") {
    changeTaskStatus(card.dataset.taskId, control.value);
    showToast("Статус задачи обновлён");
  }
  if (control.dataset.action === "toggle-done") {
    changeTaskStatus(card.dataset.taskId, control.checked ? "done" : "in-progress");
    showToast("Статус задачи обновлён");
  }
});

clearAllButton.addEventListener("click", () => {
  openConfirmation("Удалить все задачи без возможности восстановления?", () => {
    tasks = [];
    saveTasks();
    renderTasks();
    showToast("Все задачи удалены");
  }, clearAllButton);
});

confirmActionButton.addEventListener("click", () => {
  const action = pendingConfirmation;
  closeConfirmation();
  if (action) action();
});

searchInput.addEventListener("input", renderTasks);
[statusFilter, priorityFilter, categoryFilter, sortSelect].forEach((control) => control.addEventListener("change", renderTasks));

document.querySelectorAll("[data-close-task-modal]").forEach((button) => button.addEventListener("click", closeTaskModal));
document.querySelectorAll("[data-close-confirm-modal]").forEach((button) => button.addEventListener("click", closeConfirmation));
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!taskModal.hidden) closeTaskModal();
  if (!confirmModal.hidden) closeConfirmation();
});

renderTasks();
