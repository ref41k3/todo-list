"use strict";

const WORKSPACE_KEY = "todo-list.veresk.v2";
const LEGACY_KEY = "todo-list.tasks.v1";

const COLORS = {
  blue: { label: "Синий", value: "#4975aa" },
  green: { label: "Зелёный", value: "#517a58" },
  ochre: { label: "Охра", value: "#9b6a36" },
  violet: { label: "Сиреневый", value: "#836596" },
  slate: { label: "Серый", value: "#687580" },
  rose: { label: "Терракотовый", value: "#a36359" },
};
const PRIORITIES = {
  now: { label: "Сделать сейчас", detail: "Важно и срочно", tone: "rust", icon: "bolt" },
  plan: { label: "Запланировать", detail: "Важно и несрочно", tone: "blue", icon: "calendar" },
  delegate: { label: "Делегировать", detail: "Неважно и срочно", tone: "gold", icon: "arrow-up" },
  drop: { label: "Удалить", detail: "Неважно и несрочно", tone: "gray", icon: "minus" },
};

function emptyWorkspace() {
  return { tasks: [], groups: [], mainByDay: {} };
}

function today() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

function dateObject(day) {
  return new Date(`${day}T12:00:00Z`);
}

function isDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = dateObject(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function shiftDay(day, amount) {
  const date = dateObject(day);
  date.setUTCDate(date.getUTCDate() + amount);
  const shifted = date.toISOString().slice(0, 10);
  return isDay(shifted) ? shifted : day;
}

function validTitle(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function validTime(value) {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function uniqueIds(items) {
  const ids = items.map((item) => item?.id);
  return ids.every((id) => typeof id === "string" && id.length > 0) && new Set(ids).size === ids.length;
}

function readWorkspace(raw) {
  const { tasks, groups, mainByDay } = JSON.parse(raw) ?? {};
  if (!Array.isArray(tasks) || !Array.isArray(groups) || !mainByDay
    || typeof mainByDay !== "object" || Array.isArray(mainByDay)
    || !uniqueIds(tasks) || !uniqueIds(groups)) throw new TypeError("Invalid workspace");

  const groupIds = new Set(groups.map((group) => group.id));
  const validGroups = groups.every((group) => validTitle(group.title) && Object.hasOwn(COLORS, group.color));
  const validTasks = tasks.every((task) => (
    validTitle(task.title) && typeof task.done === "boolean"
    && (task.completedOn === undefined || task.completedOn === "" || isDay(task.completedOn))
    && (task.group === "" || groupIds.has(task.group))
    && (task.date === "" || isDay(task.date))
    && (task.time === "" || (task.date !== "" && validTime(task.time)))
    && (task.priority === "" || Object.hasOwn(PRIORITIES, task.priority))
  ));
  if (!validGroups || !validTasks) throw new TypeError("Invalid tasks or groups");

  const taskDates = new Map(tasks.map((task) => [task.id, task.date]));
  const mainEntries = Object.entries(mainByDay).filter(([day, id]) => isDay(day) && taskDates.get(id) === day);
  return { tasks, groups, mainByDay: Object.fromEntries(mainEntries) };
}

function loadWorkspace() {
  const model = emptyWorkspace();
  try {
    const saved = localStorage.getItem(WORKSPACE_KEY);
    if (saved !== null) return { model: readWorkspace(saved), notice: "", readOnly: false };

    const original = localStorage.getItem(LEGACY_KEY);
    if (original === null) return { model, notice: "", readOnly: false };
    const entries = JSON.parse(original);
    if (!Array.isArray(entries)) throw new TypeError("Invalid legacy tasks");
    model.tasks = entries.flatMap((entry, index) => (
      validTitle(entry?.title) && typeof entry.completed === "boolean"
        ? [{ id: `legacy-${index + 1}`, title: entry.title, done: entry.completed, group: "", date: "", time: "", priority: "" }]
        : []
    ));

    return { model, notice: saveWorkspace(model), readOnly: false };
  } catch {
    return {
      model,
      notice: "Не удалось прочитать данные браузера. Изменения доступны в этой вкладке.",
      readOnly: true,
    };
  }
}

function saveWorkspace(model) {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(model));
    return "";
  } catch {
    return "Браузер не сохранил изменения. Они доступны в этой вкладке.";
  }
}

function newId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(2)), (part) => part.toString(36)).join("-");
}
