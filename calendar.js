"use strict";

const calendarMonthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat("ru-RU", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2024, index, 1))));
const calendarDayName = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

function calendarMonthStart(year, month) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
}

function bindDayCalendar(root, onSelect) {
  let cursor;

  function draw(panel) {
    const first = `${cursor.slice(0, 7)}-01`;
    const [year, month] = first.split("-").map(Number);
    panel.querySelector("#calendar-month").value = month;
    panel.querySelector("#calendar-year").value = year;
    panel.querySelector("[data-calendar-step='-1']").disabled = year === 0 && month === 1;
    panel.querySelector("[data-calendar-step='1']").disabled = year === 9999 && month === 12;

    const currentDay = today();
    const selected = panel.previousElementSibling.dataset.calendarToggle;
    const start = dateObject(first);
    const offset = (start.getUTCDay() + 6) % 7;
    start.setUTCMonth(start.getUTCMonth() + 1, 0);
    const cells = Array.from({ length: start.getUTCDate() }, (_, index) => {
      const day = shiftDay(first, index);
      return `<button type="button" class="calendar-day" data-calendar-pick="${day}" tabindex="${day === cursor ? 0 : -1}"
        aria-label="${calendarDayName.format(dateObject(day))}" aria-pressed="${day === selected}"
        ${day === currentDay ? 'aria-current="date"' : ""}>${index + 1}</button>`;
    });
    panel.querySelector(".calendar-days").innerHTML = '<span aria-hidden="true"></span>'.repeat(offset) + cells.join("");
  }

  function focusDay(panel) {
    panel.querySelector('.calendar-day[tabindex="0"]').focus({ preventScroll: true });
  }

  function close(panel, restoreFocus = false) {
    panel.hidden = true;
    const trigger = panel.previousElementSibling;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function open(trigger) {
    const panel = trigger.nextElementSibling;
    cursor = trigger.dataset.calendarToggle;
    const monthOptions = calendarMonthNames.map((name, index) => `<option value="${index + 1}">${name}</option>`).join("");
    panel.innerHTML = `<div class="calendar-controls">
      <button type="button" class="icon-button" data-calendar-step="-1" aria-label="Предыдущий месяц">${icon("left")}</button>
      <select id="calendar-month" aria-label="Месяц">${monthOptions}</select>
      <input id="calendar-year" type="number" aria-label="Год" min="0" max="9999" step="1" inputmode="numeric">
      <button type="button" class="icon-button" data-calendar-step="1" aria-label="Следующий месяц">${icon("right")}</button>
    </div>
    <div class="calendar-week" aria-hidden="true">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => `<span>${day}</span>`).join("")}</div>
    <div class="calendar-days"></div>`;
    draw(panel);
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    focusDay(panel);
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-calendar-toggle]");
    if (trigger && root.contains(trigger)) {
      const panel = trigger.nextElementSibling;
      if (panel.hidden) open(trigger);
      else close(panel, true);
      return;
    }

    const panel = root.querySelector(".day-calendar:not([hidden])");
    if (!panel) return;
    if (!panel.parentElement.contains(event.target)) {
      close(panel);
      return;
    }
    const pick = event.target.closest("[data-calendar-pick]");
    if (pick) {
      onSelect(pick.dataset.calendarPick);
      return;
    }
    const step = event.target.closest("[data-calendar-step]");
    if (!step) return;
    const date = dateObject(`${cursor.slice(0, 7)}-01`);
    date.setUTCMonth(date.getUTCMonth() + Number(step.dataset.calendarStep));
    cursor = date.toISOString().slice(0, 10);
    draw(panel);
    if (step.disabled) focusDay(panel);
  });

  function selectMonth(panel) {
    const yearField = panel.querySelector("#calendar-year");
    const year = yearField.valueAsNumber;
    if (!Number.isInteger(year) || year < 0 || year > 9999) {
      yearField.value = Number(cursor.slice(0, 4));
      panel.querySelector("#calendar-month").value = Number(cursor.slice(5, 7));
      return;
    }
    const month = panel.querySelector("#calendar-month").value;
    const first = calendarMonthStart(year, month);
    if (cursor.startsWith(first.slice(0, 7))) return;
    cursor = first;
    draw(panel);
  }

  root.addEventListener("change", (event) => {
    if (event.target.matches("#calendar-month, #calendar-year")) selectMonth(event.target.closest(".day-calendar"));
  });

  root.addEventListener("keydown", (event) => {
    const panel = event.target.closest(".day-picker-wrap")?.querySelector(".day-calendar:not([hidden])");
    if (!panel) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close(panel, true);
      return;
    }
    if (event.target.id === "calendar-year" && event.key === "Enter") {
      event.preventDefault();
      selectMonth(panel);
      focusDay(panel);
      return;
    }
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!offset || !event.target.matches(".calendar-day")) return;
    event.preventDefault();
    cursor = shiftDay(cursor, offset);
    draw(panel);
    focusDay(panel);
  });

  root.addEventListener("focusout", (event) => {
    const wrapper = event.target.closest(".day-picker-wrap");
    if (wrapper && event.relatedTarget && !wrapper.contains(event.relatedTarget)) {
      close(wrapper.querySelector(".day-calendar"));
    }
  });
}
