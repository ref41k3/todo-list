"use strict";

const STORAGE_KEY = "todo-list.tasks.v1";
const EMPTY_STATES = {
  all: ["Задач пока нет", "Добавьте первую задачу в поле выше."],
  active: ["Активных задач нет", "Откройте «Все», чтобы посмотреть список."],
  completed: ["Выполненных задач пока нет", "Отметьте задачу, и она появится здесь."],
};

const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const inputFeedback = document.querySelector("#input-feedback");
const storageFeedback = document.querySelector("#storage-feedback");
const filters = document.querySelector("#filters");
const filterButtons = [...filters.querySelectorAll("button")];
const taskList = document.querySelector("#task-list");
const taskTemplate = document.querySelector("#task-template");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyText = document.querySelector("#empty-text");
const completedCount = document.querySelector("#completed-count");
const remainingCount = document.querySelector("#remaining-count");
const progressRing = document.querySelector("#progress-ring");
const progressPercent = document.querySelector("#progress-percent");

let tasks = loadTasks();
let activeFilter = "all";

function showStorageMessage(message) {
  storageFeedback.textContent = message;
  storageFeedback.hidden = !message;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new TypeError("Expected a task array");

    return parsed.filter((task) =>
      typeof task?.title === "string" &&
      task.title.trim() !== "" &&
      typeof task.completed === "boolean"
    );
  } catch {
    showStorageMessage("Не удалось загрузить сохранённые задачи из браузера.");
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    showStorageMessage("");
  } catch {
    showStorageMessage("Браузер не сохранил изменения. После перезагрузки они могут потеряться.");
  }
}

function updateProgress() {
  const completed = tasks.filter((task) => task.completed).length;
  const percentage = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  completedCount.textContent = completed;
  remainingCount.textContent = tasks.length - completed;
  progressRing.style.setProperty("--progress", `${percentage}%`);
  progressPercent.textContent = `${percentage}%`;
}

function render(addedTask) {
  const visibleTasks = activeFilter === "all"
    ? tasks
    : tasks.filter((task) => task.completed === (activeFilter === "completed"));

  const rows = visibleTasks.map((task, index) => {
    const row = taskTemplate.content.firstElementChild.cloneNode(true);
    const checkbox = row.querySelector(".task__checkbox");
    const deleteButton = row.querySelector(".task__delete");

    row.querySelector(".task__name").textContent = task.title;
    row.classList.toggle("task--new", task === addedTask);
    checkbox.checked = task.completed;
    deleteButton.setAttribute("aria-label", `Удалить задачу «${task.title}»`);

    checkbox.addEventListener("change", () => {
      task.completed = checkbox.checked;
      saveAndRenderRowAction(index, ".task__checkbox");
    });

    deleteButton.addEventListener("click", () => {
      tasks = tasks.filter((item) => item !== task);
      saveAndRenderRowAction(index, ".task__delete");
    });

    return row;
  });

  taskList.replaceChildren(...rows);
  taskList.hidden = rows.length === 0;
  emptyState.hidden = rows.length > 0;
  const [title, description] = EMPTY_STATES[tasks.length ? activeFilter : "all"];
  emptyTitle.textContent = title;
  emptyText.textContent = description;

  filterButtons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter));
  });
  updateProgress();
}

function saveAndRenderRowAction(index, controlSelector) {
  saveTasks();
  render();

  // Keep keyboard focus near the row after the list changes.
  const nearestRow = taskList.children[Math.min(index, taskList.children.length - 1)];
  const nextControl = nearestRow?.querySelector(controlSelector)
    ?? filterButtons.find((button) => button.dataset.filter === activeFilter);
  nextControl.focus();
}

function clearInputError() {
  taskInput.removeAttribute("aria-invalid");
  inputFeedback.textContent = "";
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();

  if (!title) {
    taskInput.setAttribute("aria-invalid", "true");
    inputFeedback.textContent = "Введите название задачи.";
    taskInput.focus();
    return;
  }

  const task = { title, completed: false };
  tasks.unshift(task);
  if (activeFilter === "completed") activeFilter = "all";

  taskForm.reset();
  clearInputError();
  saveTasks();
  render(task);
  taskInput.focus();
});

taskInput.addEventListener("input", clearInputError);

filters.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-filter]");
  if (!button || button.dataset.filter === activeFilter) return;

  activeFilter = button.dataset.filter;
  render();
});

const today = document.querySelector("#today");
const date = new Date();
const [year, month, day] = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
today.dateTime = [year, month, day].map((part) => String(part).padStart(2, "0")).join("-");
today.textContent = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long",
  day: "numeric",
  month: "long",
}).format(date);

render();
