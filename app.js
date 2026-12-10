"use strict";

const application = document.querySelector("#app");
const editor = document.querySelector("#editor");
const announcement = document.querySelector("#announcement");
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
const weekdayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "long", timeZone: "UTC" });
const shortDayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const navItems = [
  ["day", "today", "Сегодня", "Сегодня"],
  ["all", "list", "Все задачи", "Все"],
  ["upcoming", "calendar", "Предстоящие", "Дальше"],
  ["priority", "matrix", "Приоритеты", "Приоритеты"],
];

const { model, readOnly, notice } = loadWorkspace();
const state = { view: "day", day: today(), group: "", showDone: true, showMatrixDone: false };
let storageNotice = notice;
let storageBlocked = readOnly;
let modal;
let dragged;

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function formatDay(day) {
  return dateFormat.format(dateObject(day));
}

function announce(message) {
  announcement.textContent = message;
}

function getGroup(id) {
  return model.groups.find((group) => group.id === id);
}

function getTask(id) {
  return model.tasks.find((task) => task.id === id);
}

function compareTasks(a, b) {
  return (a.date || "9999").localeCompare(b.date || "9999")
    || (a.time || "99:99").localeCompare(b.time || "99:99");
}

function badge(task) {
  const group = getGroup(task.group);
  return group ? `<span class="group-label"><i style="--dot:${COLORS[group.color]?.value ?? COLORS.slate.value}"></i>${escapeText(group.title)}</span>` : "";
}

function priorityIcon(task) {
  const priority = PRIORITIES[task.priority];
  return priority ? `<span class="row-priority tone-${priority.tone}" title="${priority.label}">
    ${icon(priority.icon)}<span class="sr-only">${priority.label}</span></span>` : "";
}

function action(label, symbol, type, id = "", extra = "") {
  return `<button type="button" class="icon-button ${extra}" data-action="${type}" data-id="${escapeText(id)}"
    aria-label="${escapeText(label)}" title="${escapeText(label)}">${icon(symbol)}</button>`;
}

function addButton() {
  return `<button type="button" class="primary-button add-button" data-action="create">${icon("plus")}<span>Новая задача</span></button>`;
}

function navigation(mobile = false) {
  return `<nav class="${mobile ? "mobile-nav" : "navigation"}" aria-label="Разделы задачника">
    ${navItems.map(([id, symbol, label, compact]) => `<button type="button" data-action="nav" data-id="${id}"
      ${state.view === id ? 'aria-current="page"' : ""} ${mobile ? `aria-label="${label}"` : ""}>
      ${icon(symbol)}<span>${mobile ? compact : label}</span></button>`).join("")}
    ${mobile ? `<button type="button" data-action="groups" aria-label="Группы" ${state.view === "group" ? 'aria-current="page"' : ""}>${icon("folder")}<span>Группы</span></button>` : ""}
  </nav>`;
}

function groupNavigation() {
  return `<section class="groups" aria-label="Группы">
    <header><h2>Группы</h2>${action("Создать группу", "plus", "new-group")}</header>
    ${model.groups.length ? model.groups.map((group) => `<div class="group-line">
      <button type="button" class="group-button" data-action="group" data-id="${escapeText(group.id)}"
        ${state.view === "group" && state.group === group.id ? 'aria-current="page"' : ""}>
        <i style="--dot:${COLORS[group.color]?.value ?? COLORS.slate.value}"></i>
        <span>${escapeText(group.title)}</span><small>${model.tasks.filter((task) => task.group === group.id && !task.done).length}</small>
      </button>
      ${action(`Настроить группу «${group.title}»`, "edit", "edit-group", group.id, "group-edit")}
    </div>`).join("") : '<p class="empty small">Групп пока нет.</p>'}
    <button type="button" class="group-button ungrouped" data-action="group" data-id=""
      ${state.view === "group" && !state.group ? 'aria-current="page"' : ""}>
      <i></i><span>Без группы</span><small>${model.tasks.filter((task) => !task.group && !task.done).length}</small>
    </button>
  </section>`;
}

function render() {
  const day = state.view === "day" ? summarizeDay(state.day, today()) : null;
  application.innerHTML = `<div class="workspace">
    <div class="workspace-header"><header class="app-bar"><div class="bar-inner">
      <span class="brand"><i aria-hidden="true"></i>Вереск</span>${navigation()}${addButton()}
    </div></header>${navigation(true)}</div>
    <div class="workspace-body"><aside class="side-context">
      ${day ? dayContext(day) : ""}${groupNavigation()}
    </aside>
    <main id="content" class="content" tabindex="-1">
      ${storageNotice ? `<p class="storage-notice" role="status">${storageNotice}</p>` : ""}
      ${workspaceContent(day)}
    </main></div>
  </div>`;
}

function summarizeDay(day, currentDay) {
  const isToday = day === currentDay;
  const tasks = model.tasks.filter((task) => {
    if (task.date === day) return true;
    if (!isToday) return false;
    return task.done ? task.completedOn === day : task.date < day;
  }).sort(compareTasks);
  const done = tasks.filter((task) => task.done).length;
  const scope = isToday ? "С учётом просроченных и задач без даты" : "";
  return { tasks, done, remaining: tasks.length - done, isToday, scope };
}

function dayContext({ done, remaining, scope }) {
  return `<section class="day-context" aria-label="Итог дня">
    <h2>Итог дня</h2><dl><div><dt>Выполнено</dt><dd>${done}</dd></div><div><dt>Осталось</dt><dd>${remaining}</dd></div></dl>
    ${scope ? `<p class="day-scope">${scope}</p>` : ""}
  </section>`;
}

function titleForView() {
  switch (state.view) {
    case "day": return state.day === today() ? "Сегодня" : formatDay(state.day);
    case "all": return "Все задачи";
    case "upcoming": return "Предстоящие";
    case "priority": return "Приоритеты";
    case "group": return getGroup(state.group)?.title ?? "Без группы";
  }
}

function workspaceContent(day) {
  const currentDay = today();
  const selectedTasks = day?.tasks ?? model.tasks.filter((task) => {
    if (state.view === "upcoming") return task.date > currentDay;
    if (state.view === "group") return task.group === state.group;
    return true;
  }).sort(compareTasks);
  const primaryId = state.view === "day" ? model.mainByDay[state.day] : undefined;
  const primaryTask = selectedTasks.find((task) => task.id === primaryId);
  const active = selectedTasks.filter((task) => !task.done && task.id !== primaryId);
  const done = selectedTasks.filter((task) => task.done && task.id !== primaryId);
  const planned = day?.isToday ? active.filter((task) => task.date === state.day) : active;
  const overdue = day?.isToday ? active.filter((task) => task.date && task.date < state.day) : [];
  const undated = day?.isToday ? active.filter((task) => !task.date) : [];

  const heading = `<header class="page-heading"><div><h1>${escapeText(titleForView())}</h1>
    ${day ? `<p>${weekdayFormat.format(dateObject(state.day))}${day.isToday ? `, ${formatDay(state.day)}` : ""}</p>` : ""}
    </div>${state.view === "day" ? `<div class="day-tools">${dayControls()}</div>`
      : state.view === "group" && state.group ? action("Настроить группу", "edit", "edit-group", state.group) : ""}</header>`;

  if (state.view === "priority") return heading + matrix();
  const quickForm = `<form class="quick-form" data-form="quick" novalidate>
    ${icon("plus")}<label class="sr-only" for="quick-title">Быстро добавить задачу</label>
    <input id="quick-title" name="title" placeholder="Добавить задачу" required autocomplete="off" aria-describedby="quick-error">
    ${quickOptions(taskDefaults())}
    <button class="quick-submit" type="submit" aria-label="Добавить задачу">Добавить</button>
    <p class="quick-error" id="quick-error" role="status" hidden></p>
  </form>`;
  const feature = primaryTask ? mainTask(primaryTask) : "";
  const dayCount = day ? `<p class="day-count">${day.done} выполнено · ${day.remaining} осталось
    ${day.scope ? `<span class="day-scope">${day.scope}</span>` : ""}</p>` : "";

  return heading + dayCount + feature + quickForm
    + (overdue.length ? listSection("Просрочено", overdue, "overdue") : "")
    + `<div class="tasks-area">${activeSections(planned, Boolean(primaryTask), Boolean(overdue.length || undated.length))}
      ${undated.length ? listSection("Без даты", undated, "day") : ""}
      ${completedSection(done)}</div>`;
}

function quickOptions(defaults) {
  return `<div class="quick-options">
    <label class="quick-group" for="quick-group">${icon("folder")}<span class="sr-only">Группа новой задачи</span>
      <select id="quick-group" name="group">${option("", "Без группы", defaults.group)}
        ${model.groups.map((group) => option(group.id, group.title, defaults.group)).join("")}
      </select>
    </label>
    <details class="quick-schedule">
      <summary>${icon("calendar")}<span class="schedule-label">Дата и время</span>${icon("down", "schedule-chevron")}</summary>
      <div class="quick-schedule-fields">
        <label for="quick-date">Дата<input id="quick-date" type="date" name="date" value="${escapeText(defaults.date)}"></label>
        <label for="quick-time">Время<input id="quick-time" type="time" name="time" ${defaults.date ? "" : "disabled"}></label>
        <p class="quick-schedule-hint" ${defaults.date ? "hidden" : ""}>Сначала выберите дату.</p>
      </div>
    </details>
  </div>`;
}

function updateQuickSchedule(form) {
  const { date, time } = form.elements;
  time.disabled = !date.value;
  if (!date.value) time.value = "";
  form.querySelector(".quick-schedule-hint").hidden = Boolean(date.value);
  form.querySelector(".schedule-label").textContent = time.value
    ? `${formatDay(date.value)} · ${time.value}`
    : date.value && date.value !== (state.view === "day" ? state.day : "") ? formatDay(date.value) : "Дата и время";
}

function activeSections(tasks, hasMain, hasCarryover) {
  if (!tasks.length) {
    if (hasCarryover) return "";
    return `<p class="empty">${hasMain ? "Других активных задач на этот день нет." : "Активных задач здесь пока нет."}</p>`;
  }
  if (state.view !== "upcoming") {
    const heading = state.view === "day" ? "По плану" : "Активные";
    return listSection(heading, tasks, state.view === "day" ? "day" : "");
  }
  const dates = [...new Set(tasks.map((task) => task.date))];
  return dates.map((day) => listSection(formatDay(day), tasks.filter((task) => task.date === day), "day")).join("");
}

function dayControls() {
  return `<div class="day-controls" role="group" aria-label="Выбор дня">
    ${action("Предыдущий день", "left", "prev-day")}
    <div class="day-picker-wrap">
      <button type="button" class="day-picker" data-calendar-toggle="${state.day}" aria-label="Выбрать дату"
        aria-expanded="false" aria-controls="day-calendar">
        ${icon("calendar")}${shortDayFormat.format(dateObject(state.day))}
      </button>
      <div id="day-calendar" class="day-calendar" role="region" aria-label="Календарь" hidden></div>
    </div>
    ${action("Следующий день", "right", "next-day")}
    ${state.day !== today() ? '<button type="button" class="return-today" data-action="nav" data-id="day">Сегодня</button>' : ""}
  </div>`;
}

function taskCheck(task) {
  return `<label class="task-check"><input type="checkbox" data-task-check="${escapeText(task.id)}"
    aria-label="${escapeText(task.title)}" ${task.done ? "checked" : ""}><span>${icon("check")}</span></label>`;
}

function mainTask(task) {
  const detail = `<div class="main-meta">${badge(task)}${task.time ? `<span>${icon("clock")}${escapeText(task.time)}</span>` : ""}</div>`;
  return `<section class="main-task ${task.done ? "main-task--done" : ""}" aria-label="Главная задача дня">
    <div class="main-copy"><p class="main-kicker">${icon(task.done ? "check" : "flag")}
      ${task.done ? "Главная задача выполнена" : "Главная задача дня"}</p>
      <button type="button" class="main-title" data-action="edit-task" data-id="${escapeText(task.id)}">${escapeText(task.title)}</button>
      ${detail}</div>
    <div class="main-actions">${taskCheck(task)}
      ${action("Редактировать главную задачу", "edit", "edit-task", task.id)}</div>
  </section>`;
}

function listSection(title, tasks, kind) {
  return `<section class="list-section ${kind === "overdue" ? "overdue" : ""}" aria-label="${escapeText(title)}">
    <header class="list-heading"><h2>${escapeText(title)}</h2><span>${tasks.length}</span></header>
    <ul class="task-list" role="list">${tasks.map((task) => taskRow(task, kind)).join("")}</ul>
  </section>`;
}

function completedSection(tasks) {
  const heading = `<button type="button" class="done-toggle" data-action="done" aria-expanded="${state.showDone}"
    aria-controls="done-list">${icon("down")}<span>Выполненные</span><small>${tasks.length}</small></button>`;
  if (!tasks.length) return "";
  return `<section class="done-section" aria-label="Выполненные задачи">${heading}
    <ul class="task-list" id="done-list" role="list" ${state.showDone ? "" : "hidden"}>
      ${tasks.map((task) => taskRow(task, state.view === "day" && task.date === state.day ? "day" : "")).join("")}</ul></section>`;
}

function taskRow(task, kind) {
  const isMatrix = kind === "matrix";
  const late = !task.done && task.date && task.date < today();
  const when = task.date && kind !== "day"
    ? `<span class="date-long">${formatDay(task.date)}</span><span class="date-short" aria-hidden="true">${task.date.slice(8)}.${task.date.slice(5, 7)}</span>${task.time ? `<span class="date-separator"> · </span><span class="time-part">${escapeText(task.time)}</span>` : ""}`
    : escapeText(task.time || (isMatrix || kind === "day" ? "" : "Без даты"));
  return `<li class="task-row ${task.done ? "is-done" : ""} ${late ? "is-late" : ""}"
    data-item="${escapeText(task.id)}" ${isMatrix ? 'draggable="true"' : ""}>
    ${isMatrix ? `<span class="drag-handle" title="Перетащить в другую категорию">${icon("grip")}</span>` : ""}
    ${taskCheck(task)}
    <div class="task-label"><button type="button" class="task-title" data-action="edit-task" data-id="${escapeText(task.id)}">
      ${escapeText(task.title)}</button>${badge(task)}</div>
    <span class="task-when">${when}</span>
    ${isMatrix ? "" : `<span class="task-mark">${priorityIcon(task)}</span>`}
    ${action(`Редактировать «${task.title}»`, "edit", "edit-task", task.id, "row-edit")}
  </li>`;
}

function matrix() {
  const visible = model.tasks.filter((task) => state.showMatrixDone || !task.done).sort(compareTasks);
  const buckets = Object.entries(PRIORITIES).map(([id, meta]) => {
    const tasks = visible.filter((task) => task.priority === id);
    return `<section class="bucket tone-${meta.tone}" data-drop="${id}" aria-label="${meta.label}">
      <header class="bucket-heading"><span class="bucket-mark">${icon(meta.icon)}</span>
        <div><h2>${meta.label}</h2><p>${meta.detail}</p></div><span class="bucket-count">${tasks.length}</span></header>
      <ul class="task-list" role="list">${tasks.map((task) => taskRow(task, "matrix")).join("")}</ul>
      ${tasks.length ? "" : '<p class="empty small">Здесь пока нет задач.</p>'}
    </section>`;
  }).join("");
  const unassigned = visible.filter((task) => !task.priority);
  return `<div class="matrix-tools">
      <p class="matrix-help"><span>Перетащите задачу или откройте её, чтобы выбрать категорию.</span><span>Откройте задачу, чтобы выбрать категорию.</span></p>
      <label class="matrix-toggle"><input data-matrix-done type="checkbox" ${state.showMatrixDone ? "checked" : ""}>Показать выполненные</label>
    </div>
    <div class="matrix-grid">${buckets}</div>
    <section class="matrix-backlog" data-drop="" aria-label="Без приоритета">
      <header class="list-heading"><h2>Без приоритета</h2><span>${unassigned.length}</span></header>
      <ul class="task-list" role="list">${unassigned.map((task) => taskRow(task, "matrix")).join("")}</ul>
      ${unassigned.length ? "" : '<p class="empty small">Здесь пока нет задач.</p>'}
    </section>`;
}

function taskDefaults() {
  return { id: "", title: "", group: state.view === "group" ? state.group : "",
    date: state.view === "day" ? state.day : "", time: "", priority: "", done: false };
}

function option(value, label, current) {
  return `<option value="${escapeText(value)}"${value === current ? " selected" : ""}>${escapeText(label)}</option>`;
}

function showDialog(kind, item) {
  modal = { kind, id: item?.id };
  editor.dataset.kind = kind;
  if (kind === "task") renderTaskEditor(item ?? taskDefaults());
  if (kind === "group") renderGroupEditor(item ?? { id: "", title: "", color: "blue" });
  if (kind === "groups") {
    editor.innerHTML = `${dialogHeading("Группы")}<div class="editor-body mobile-groups">${groupNavigation()}</div>`;
  }
  if (kind === "delete-group") {
    editor.innerHTML = `${dialogHeading("Удалить группу")}
      <form class="editor-form" data-form="delete-group"><div class="editor-body">
      <p>Задачи из группы «${escapeText(item.title)}» перейдут в список без группы.</p></div>
      <footer class="editor-footer"><button type="button" class="secondary-button" data-action="edit-group" data-id="${escapeText(item.id)}">Вернуться</button>
      <button class="danger-button" type="submit">Удалить группу</button></footer></form>`;
  }
  if (!editor.open) editor.showModal();
  const next = editor.querySelector("[autofocus]");
  if (next) next.focus({ preventScroll: true });
}

function dialogHeading(title) {
  return `<header class="editor-heading"><h2 id="editor-heading">${title}</h2>
    ${action("Закрыть", "close", "close")}</header>`;
}

function renderTaskEditor(task) {
  const isNew = !task.id;
  const primary = Boolean(task.date && model.mainByDay[task.date] === task.id);
  editor.innerHTML = `${dialogHeading(isNew ? "Новая задача" : "Редактировать задачу")}
    <form class="editor-form" data-form="task" novalidate>
      <div class="editor-body">
        <label>Название<input name="title" placeholder="Что нужно сделать?" value="${escapeText(task.title)}" required autofocus aria-describedby="editor-error"></label>
        <p id="editor-error" class="form-error" role="status" hidden></p>
        <div class="form-pair">
          <label>Дата<input type="date" name="date" value="${escapeText(task.date)}"></label>
          <label>Время<input type="time" name="time" value="${escapeText(task.time)}" ${task.date ? "" : "disabled"}></label>
        </div>
        <label>Группа<select name="group" aria-label="Группа">${option("", "Без группы", task.group)}
          ${model.groups.map((group) => option(group.id, group.title, task.group)).join("")}
        </select></label>
        <label>Приоритет<select name="priority" aria-label="Приоритет">${option("", "Без приоритета", task.priority)}
          ${Object.entries(PRIORITIES).map(([id, priority]) => option(id, priority.label, task.priority)).join("")}
        </select></label>
        <label class="main-option"><input name="primary" type="checkbox" aria-label="Главная задача дня" aria-describedby="primary-hint" ${primary ? "checked" : ""}>
          <span>Главная задача дня<small id="primary-hint"></small></span></label>
      </div>
      <footer class="editor-footer">
        ${isNew ? "" : action("Удалить задачу", "trash", "delete-task", task.id, "danger-icon")}
        <button type="button" class="secondary-button" data-action="close">Отмена</button>
        <button type="submit" class="primary-button">${isNew ? "Создать" : "Сохранить"}</button>
      </footer>
    </form>`;
  updateTaskForm();
}

function updateTaskForm() {
  const form = editor.querySelector('[data-form="task"]');
  if (!form) return;
  const { date, time, primary } = form.elements;
  time.disabled = !date.value;
  if (!date.value) time.value = "";
  const assigned = date.value ? model.mainByDay[date.value] : "";
  const other = assigned && assigned !== modal?.id ? getTask(assigned) : undefined;
  const message = !date.value ? "Выберите дату, чтобы назначить главную задачу."
    : other ? `Заменит задачу «${other.title}».` : "У дня может быть одна главная задача.";
  primary.disabled = !date.value;
  if (!date.value) primary.checked = false;
  editor.querySelector("#primary-hint").textContent = message;
}

function renderGroupEditor(group) {
  editor.innerHTML = `${dialogHeading(group.id ? "Настроить группу" : "Новая группа")}
    <form class="editor-form" data-form="group" novalidate>
      <div class="editor-body">
        <label>Название<input name="title" value="${escapeText(group.title)}" placeholder="Название группы" required autofocus aria-describedby="editor-error"></label>
        <p id="editor-error" class="form-error" role="status" hidden></p>
        <fieldset><legend>Цвет группы</legend><div class="color-options">
          ${Object.entries(COLORS).map(([id, color]) => `<label class="color-option">
            <input type="radio" name="color" value="${id}" aria-label="${color.label}" ${id === group.color ? "checked" : ""}>
            <span style="--swatch:${color.value}" title="${color.label}"></span></label>`).join("")}
        </div></fieldset>
      </div>
      <footer class="editor-footer">
        ${group.id ? action("Удалить группу", "trash", "confirm-delete-group", group.id, "danger-icon") : ""}
        <button type="button" class="secondary-button" data-action="close">Отмена</button>
        <button type="submit" class="primary-button">${group.id ? "Сохранить" : "Создать"}</button>
      </footer>
    </form>`;
}

function clearPrimary(id) {
  for (const [day, taskId] of Object.entries(model.mainByDay)) {
    if (taskId === id) delete model.mainByDay[day];
  }
}

function setTaskFromForm(form) {
  const fields = new FormData(form);
  const title = String(fields.get("title")).trim();
  if (!title) return showFormError(form, "Введите название задачи.");

  const { id } = modal;
  const schedule = scheduleFromForm(form);
  const group = fields.get("group");
  const priority = fields.get("priority");
  commit(() => {
    const old = getTask(id);
    if (id && !old) return { message: "Задача уже удалена." };
    const task = {
      id: old?.id ?? newId(), title, group: getGroup(group)?.id ?? "", ...schedule,
      priority: Object.hasOwn(PRIORITIES, priority) ? priority : "", done: old?.done ?? false,
    };
    if (old) Object.assign(old, task);
    else model.tasks.unshift(task);

    clearPrimary(task.id);
    if (task.date && fields.has("primary")) model.mainByDay[task.date] = task.id;
    return { message: old ? "Изменения сохранены." : "Задача создана.", taskId: task.id };
  });
}

function setGroupFromForm(form) {
  const fields = new FormData(form);
  const title = String(fields.get("title")).trim();
  if (!title) return showFormError(form, "Введите название группы.");
  const group = { title, color: String(fields.get("color")) };
  const { id } = modal;
  commit(() => {
    const existing = getGroup(id);
    if (id && !existing) return { message: "Группа уже удалена." };
    if (existing) Object.assign(existing, group);
    else model.groups.push({ id: newId(), ...group });
    return { message: existing ? "Группа обновлена." : "Группа создана." };
  });
}

function scheduleFromForm(form) {
  const { date, time } = form.elements;
  return isDay(date.value)
    ? { date: date.value, time: validTime(time.value) ? time.value : "" }
    : { date: "", time: "" };
}

function showFormError(form, message) {
  const feedback = form.querySelector(".form-error, .quick-error");
  feedback.textContent = message;
  feedback.hidden = false;
  form.elements.title.setAttribute("aria-invalid", "true");
  form.elements.title.focus();
}

function refresh(message, taskId) {
  const wasOpen = editor.open;
  if (wasOpen) editor.close();
  render();
  if (message) announce(message);
  if (taskId || wasOpen) {
    const target = taskId && application.querySelector(`[data-action="edit-task"][data-id="${CSS.escape(taskId)}"]`);
    const fallback = application.querySelector(".add-button");
    (target || fallback)?.focus({ preventScroll: true });
  }
}

function syncWorkspace() {
  if (storageBlocked || storageNotice) return;
  try {
    const saved = localStorage.getItem(WORKSPACE_KEY);
    if (saved !== null) Object.assign(model, readWorkspace(saved));
  } catch {
    storageBlocked = true;
    storageNotice = "Не удалось прочитать данные браузера. Изменения доступны в этой вкладке.";
  }
  if (state.group && !getGroup(state.group)) state.group = "";
}

function commit(change, afterRender) {
  const apply = () => {
    // Load the newest tasks before writing so two tabs can update different tasks safely.
    syncWorkspace();
    const { message, taskId } = change();
    if (!storageBlocked) storageNotice = saveWorkspace(model);
    refresh(message, taskId);
    afterRender?.();
  };
  if (!navigator.locks?.request) {
    apply();
    return;
  }
  let started = false;
  navigator.locks.request(WORKSPACE_KEY, () => {
    started = true;
    apply();
  }).catch((error) => {
    if (!started) apply();
    else throw error;
  });
}

window.addEventListener("storage", (event) => {
  if (event.key !== WORKSPACE_KEY || !event.newValue || storageNotice || editor.open
    || dragged || document.activeElement?.closest(".quick-form")) return;
  syncWorkspace();
  render();
});

function navigate(view, group = "", day) {
  if (editor.open) editor.close();
  state.view = view;
  state.group = group;
  if (view === "day") state.day = day && isDay(day) ? day : today();
  render();
  application.querySelector("#content").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

document.addEventListener("submit", (event) => {
  const form = event.target;
  const type = form.dataset.form;
  if (!type) return;
  event.preventDefault();
  if (type === "quick") {
    const title = form.elements.title.value.trim();
    if (!title) return showFormError(form, "Введите название задачи.");
    const schedule = scheduleFromForm(form);
    const group = form.elements.group.value;
    commit(() => {
      model.tasks.unshift({ ...taskDefaults(), id: newId(), title, ...schedule, group: getGroup(group)?.id ?? "" });
      return { message: "Задача создана." };
    }, () => application.querySelector("#quick-title")?.focus());
  }
  if (type === "task") setTaskFromForm(form);
  if (type === "group") setGroupFromForm(form);
  if (type === "delete-group") {
    const { id } = modal;
    commit(() => {
      model.groups = model.groups.filter((group) => group.id !== id);
      for (const task of model.tasks) if (task.group === id) task.group = "";
      if (state.group === id) state.group = "";
      return { message: "Группа удалена. Задачи перенесены в список без группы." };
    });
  }
});

document.addEventListener("input", (event) => {
  const field = event.target;
  if (field.name === "date" && field.closest("#editor")) updateTaskForm();
  if (field.form?.dataset.form === "quick" && ["date", "time"].includes(field.name)) updateQuickSchedule(field.form);
  if (field.name === "title" && field.hasAttribute("aria-invalid")) {
    field.removeAttribute("aria-invalid");
    field.form.querySelector(".form-error, .quick-error").hidden = true;
  }
});

document.addEventListener("click", (event) => {
  const schedule = application.querySelector(".quick-schedule[open]");
  if (schedule && !schedule.contains(event.target)) schedule.open = false;
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action: operation, id } = button.dataset;
  switch (operation) {
    case "nav": navigate(id); break;
    case "group": navigate("group", id); break;
    case "groups": showDialog("groups"); break;
    case "prev-day": navigate("day", "", shiftDay(state.day, -1)); break;
    case "next-day": navigate("day", "", shiftDay(state.day, 1)); break;
    case "create": showDialog("task"); break;
    case "edit-task": showDialog("task", getTask(id)); break;
    case "close": editor.close(); break;
    case "done":
      state.showDone = !state.showDone;
      render();
      application.querySelector(".done-toggle").focus({ preventScroll: true });
      break;
    case "new-group": showDialog("group"); break;
    case "edit-group": showDialog("group", getGroup(id)); break;
    case "confirm-delete-group": showDialog("delete-group", getGroup(id)); break;
    case "delete-task":
      commit(() => {
        model.tasks = model.tasks.filter((task) => task.id !== id);
        clearPrimary(id);
        return { message: "Задача удалена." };
      });
      break;
  }
});

application.addEventListener("keydown", (event) => {
  const schedule = event.target.closest(".quick-schedule[open]");
  if (event.key !== "Escape" || !schedule) return;
  schedule.open = false;
  schedule.querySelector("summary").focus();
});

application.addEventListener("change", (event) => {
  if (event.target.hasAttribute("data-matrix-done")) {
    state.showMatrixDone = event.target.checked;
    render();
    application.querySelector("[data-matrix-done]").focus({ preventScroll: true });
    return;
  }
  const id = event.target.dataset.taskCheck;
  if (!id) return;
  const done = event.target.checked;
  commit(() => {
    const task = getTask(id);
    if (!task) return { message: "Задача уже удалена." };
    task.done = done;
    task.completedOn = done ? today() : "";
    if (!done) return { message: "Задача возвращена в активные." };
    return { message: model.mainByDay[task.date] === id ? "Главная задача выполнена." : "Задача выполнена." };
  }, () => {
    const check = application.querySelector(`[data-task-check="${CSS.escape(id)}"]`);
    const fallback = application.querySelector("[data-matrix-done], .done-toggle") ?? application.querySelector(".add-button");
    (check && !check.closest("[hidden]") ? check : fallback)?.focus({ preventScroll: true });
  });
});

application.addEventListener("dragstart", (event) => {
  const row = event.target.closest('[data-item][draggable="true"]');
  if (!row) return;
  dragged = row.dataset.item;
  event.dataTransfer.setData("text/plain", dragged);
  event.dataTransfer.effectAllowed = "move";
  row.classList.add("dragging");
});

application.addEventListener("dragover", (event) => {
  const target = event.target.closest("[data-drop]");
  if (!dragged || !target) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  for (const area of application.querySelectorAll("[data-drop]")) area.classList.toggle("drop-target", area === target);
});

application.addEventListener("drop", (event) => {
  const target = event.target.closest("[data-drop]");
  if (!dragged || !target) return;
  event.preventDefault();
  const id = dragged;
  const priority = target.dataset.drop;
  dragged = null;
  commit(() => {
    const task = getTask(id);
    if (!task) return { message: "Задача уже удалена." };
    task.priority = priority;
    return { message: "Приоритет обновлён.", taskId: id };
  });
});

application.addEventListener("dragend", () => {
  dragged = null;
  for (const item of application.querySelectorAll(".drop-target, .dragging")) item.classList.remove("drop-target", "dragging");
});

bindDayCalendar(application, (day) => {
  navigate("day", "", day);
  application.querySelector("[data-calendar-toggle]").focus({ preventScroll: true });
});
render();
