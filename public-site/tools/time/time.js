(function () {
  const STORAGE_KEY = "tools.time.watchedZones";
  const input = document.getElementById("time-input");
  const zoneInput = document.getElementById("time-zone");
  const watchInput = document.getElementById("watch-zone");
  const watchList = document.getElementById("watch-list");
  const liveBody = document.getElementById("live-body");
  const convertBody = document.getElementById("convert-body");
  const convertWrap = document.getElementById("convert-wrap");
  const convertCalendar = document.getElementById("convert-calendar");
  const convertHolidayBody = document.getElementById("convert-holiday-body");
  const convertHolidayWrap = document.getElementById("convert-holiday-wrap");
  const todayCalendar = document.getElementById("today-calendar");
  const todayHolidayBody = document.getElementById("today-holiday-body");
  const offsetSeconds = document.getElementById("offset-seconds");
  const offsetDays = document.getElementById("offset-days");
  const offsetBase = document.getElementById("offset-base");
  const offsetError = document.getElementById("offset-error");
  const offsetResult = document.getElementById("offset-result");
  const offsetBody = document.getElementById("offset-body");
  const offsetWrap = document.getElementById("offset-wrap");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const resultEl = document.getElementById("time-result");
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let watched = [];
  let lastInstant = null;
  let zoneChoices = [];

  function t() {
    return window.ToolsPage.t().time;
  }

  function locale() {
    return window.ToolsPage.getLang() === "zh" ? "zh-CN" : "en-US";
  }

  function zoneChoicesList() {
    const zones = window.TimeToolLogic.listTimeZones();
    const preferred = [localZone, "UTC", "Asia/Shanghai", "America/New_York"];
    return [...new Set([...preferred, ...zones])];
  }

  function normalizeQuery(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[_/]+/g, " ");
  }

  function filterZones(query) {
    const needle = normalizeQuery(query);
    if (!needle) return zoneChoices;
    return zoneChoices.filter((name) => normalizeQuery(name).includes(needle));
  }

  function pickerParts(inputEl) {
    const root = inputEl.closest("[data-zone-picker]");
    return {
      root,
      input: inputEl,
      valueEl: root.querySelector("[data-zone-value]"),
      listEl: root.querySelector(".zone-picker-list"),
    };
  }

  function selectedZone(inputEl) {
    return pickerParts(inputEl).valueEl.value;
  }

  function setPickerValue(inputEl, zoneName) {
    const parts = pickerParts(inputEl);
    parts.valueEl.value = zoneName || "";
    parts.input.value = zoneName || "";
  }

  function closePicker(inputEl) {
    const parts = pickerParts(inputEl);
    parts.listEl.hidden = true;
    parts.input.setAttribute("aria-expanded", "false");
  }

  function renderPickerList(inputEl, query) {
    const parts = pickerParts(inputEl);
    const matches = filterZones(query);
    parts.listEl.hidden = false;
    parts.input.setAttribute("aria-expanded", "true");
    if (!matches.length) {
      parts.listEl.innerHTML = `<li class="empty-match">${t().noZoneMatch}</li>`;
      return;
    }
    parts.listEl.innerHTML = matches
      .map((name, index) => `<li role="option" data-zone="${name}" class="${index === 0 ? "is-active" : ""}">${name}</li>`)
      .join("");
  }

  function chooseZone(inputEl, zoneName) {
    if (!zoneChoices.includes(zoneName)) return false;
    setPickerValue(inputEl, zoneName);
    closePicker(inputEl);
    inputEl.dispatchEvent(new Event("change"));
    return true;
  }

  function bindPicker(inputEl) {
    const parts = pickerParts(inputEl);
    function openPicker() {
      inputEl.select();
      renderPickerList(inputEl, "");
    }
    inputEl.addEventListener("focus", openPicker);
    inputEl.addEventListener("mouseup", (event) => {
      event.preventDefault();
      openPicker();
    });
    inputEl.addEventListener("input", () => {
      renderPickerList(inputEl, inputEl.value);
    });
    inputEl.addEventListener("keydown", (event) => {
      const options = [...parts.listEl.querySelectorAll("[data-zone]")];
      const activeIndex = options.findIndex((el) => el.classList.contains("is-active"));
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (parts.listEl.hidden) renderPickerList(inputEl, inputEl.value === selectedZone(inputEl) ? "" : inputEl.value);
        const nextOptions = [...parts.listEl.querySelectorAll("[data-zone]")];
        if (!nextOptions.length) return;
        const delta = event.key === "ArrowDown" ? 1 : -1;
        const start = activeIndex < 0 ? 0 : activeIndex;
        const next = nextOptions[(start + delta + nextOptions.length) % nextOptions.length];
        nextOptions.forEach((el) => el.classList.remove("is-active"));
        next.classList.add("is-active");
        next.scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter") {
        event.preventDefault();
        const active = parts.listEl.querySelector("[data-zone].is-active") || parts.listEl.querySelector("[data-zone]");
        if (active) chooseZone(inputEl, active.dataset.zone);
        else if (zoneChoices.includes(inputEl.value.trim())) chooseZone(inputEl, inputEl.value.trim());
      } else if (event.key === "Escape") {
        setPickerValue(inputEl, selectedZone(inputEl));
        closePicker(inputEl);
        inputEl.blur();
      }
    });
    parts.listEl.addEventListener("mousedown", (event) => {
      const option = event.target.closest("[data-zone]");
      if (!option) return;
      event.preventDefault();
      chooseZone(inputEl, option.dataset.zone);
    });
    inputEl.addEventListener("blur", () => {
      setTimeout(() => {
        const typed = inputEl.value.trim();
        if (zoneChoices.includes(typed)) chooseZone(inputEl, typed);
        else setPickerValue(inputEl, selectedZone(inputEl));
        closePicker(inputEl);
      }, 120);
    });
  }

  function loadWatched() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      watched = window.TimeToolLogic.normalizeZones(
        Array.isArray(saved) ? saved : window.TimeToolLogic.defaultWatchedZones(localZone),
        window.TimeToolLogic.defaultWatchedZones(localZone)
      );
    } catch {
      watched = window.TimeToolLogic.defaultWatchedZones(localZone);
    }
    saveWatched();
  }

  function saveWatched() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(watched));
  }

  function renderWatchList() {
    const copy = t();
    watchList.innerHTML = watched
      .map(
        (name) => `<li>
          <span class="mono">${name}</span>
          <button type="button" data-remove="${name}">${copy.remove}</button>
        </li>`
      )
      .join("");
  }

  function renderZoneRows(target, date) {
    const rows = window.TimeToolLogic.describeInZones(date, watched, locale());
    target.innerHTML = rows
      .map((row) => `<tr><td class="mono">${row.zone}</td><td class="mono">${row.time}</td><td>${row.weekday}</td></tr>`)
      .join("");
  }

  function calendarLang() {
    return window.ToolsPage.getLang() === "zh" ? "zh" : "en";
  }

  function renderHolidayRows(target, holidays) {
    target.innerHTML = holidays
      .map(
        (row) =>
          `<tr class="${row.kind === "holiday" ? "is-holiday" : row.kind === "next" ? "is-next-holiday" : ""}"><td>${row.region}</td><td class="mono">${row.date}</td><td>${row.label}</td></tr>`
      )
      .join("");
  }

  function renderCalendar(target, date) {
    const copy = t();
    const info = window.TimeCalendarLogic.describeCalendar(date, calendarLang(), localZone);
    const rows = [
      [copy.gregorian, info.localDate],
      [copy.lunar, info.lunarText],
      [copy.zodiac, info.zodiac],
      [copy.solarTerm, info.solarTerm],
    ];
    target.innerHTML = rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join("");
    return info;
  }

  function tickLive() {
    const now = new Date();
    renderZoneRows(liveBody, now);
    const info = renderCalendar(todayCalendar, now);
    renderHolidayRows(todayHolidayBody, info.holidays);
  }

  function render(info) {
    const copy = t();
    const rows = [
      [copy.epochSeconds, String(info.epochSeconds)],
      [copy.epochMillis, String(info.epochMillis)],
      [copy.iso, info.isoUtc],
      [copy.utc, info.utc],
      [copy.local, info.local],
    ];
    resultEl.innerHTML = rows.map(([label, value]) => `<dt>${label}</dt><dd class="mono">${value}</dd>`).join("");
    const calendar = renderCalendar(convertCalendar, info.date);
    renderHolidayRows(convertHolidayBody, calendar.holidays);
    renderZoneRows(convertBody, info.date);
    emptyEl.hidden = true;
    errorEl.hidden = true;
    resultEl.hidden = false;
    convertCalendar.hidden = false;
    convertHolidayWrap.hidden = false;
    convertWrap.hidden = false;
    lastInstant = info.date;
  }

  function convert() {
    try {
      render(window.TimeToolLogic.describeInstant(input.value, selectedZone(zoneInput)));
    } catch (error) {
      emptyEl.hidden = true;
      resultEl.hidden = true;
      convertWrap.hidden = true;
      convertCalendar.hidden = true;
      convertHolidayWrap.hidden = true;
      errorEl.hidden = false;
      errorEl.textContent = error?.code === "EMPTY" ? t().errorEmpty : t().errorInvalid;
      lastInstant = null;
    }
  }

  function refreshWatched() {
    renderWatchList();
    tickLive();
    if (lastInstant) renderZoneRows(convertBody, lastInstant);
  }

  zoneChoices = zoneChoicesList();
  setPickerValue(zoneInput, localZone);
  setPickerValue(watchInput, localZone);
  bindPicker(zoneInput);
  bindPicker(watchInput);
  loadWatched();
  refreshWatched();
  setInterval(tickLive, 1000);

  document.getElementById("add-zone-btn").addEventListener("click", () => {
    const name = selectedZone(watchInput);
    if (!name || watched.includes(name)) return;
    watched = window.TimeToolLogic.normalizeZones([...watched, name], watched);
    saveWatched();
    refreshWatched();
  });
  watchList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    watched = watched.filter((name) => name !== button.dataset.remove);
    if (!watched.length) watched = window.TimeToolLogic.defaultWatchedZones(localZone);
    saveWatched();
    refreshWatched();
  });
  document.getElementById("convert-btn").addEventListener("click", convert);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") convert();
  });
  document.getElementById("now-btn").addEventListener("click", () => {
    input.value = String(Date.now());
    convert();
  });
  document.getElementById("clear-btn").addEventListener("click", () => {
    input.value = "";
    lastInstant = null;
    emptyEl.hidden = false;
    errorEl.hidden = true;
    resultEl.hidden = true;
    convertWrap.hidden = true;
    convertCalendar.hidden = true;
    convertHolidayWrap.hidden = true;
  });
  document.getElementById("offset-btn").addEventListener("click", () => {
    const copy = t();
    const seconds = Number(offsetSeconds.value);
    const days = Number(offsetDays.value);
    if (!Number.isFinite(seconds) || !Number.isFinite(days)) {
      offsetError.hidden = false;
      offsetError.textContent = copy.errorOffset;
      offsetResult.hidden = true;
      offsetWrap.hidden = true;
      return;
    }
    if (offsetBase.value === "converted" && !lastInstant) {
      offsetError.hidden = false;
      offsetError.textContent = copy.errorNeedConvert;
      offsetResult.hidden = true;
      offsetWrap.hidden = true;
      return;
    }
    const base = offsetBase.value === "converted" ? lastInstant : new Date();
    const shifted = window.TimeCalendarLogic.shiftInstant(base, seconds, days, localZone);
    const info = window.TimeToolLogic.describeInstant(String(shifted.getTime()), localZone);
    const calendar = window.TimeCalendarLogic.describeCalendar(shifted, calendarLang(), localZone);
    offsetResult.innerHTML = [
      [copy.offsetResult, info.local],
      [copy.epochSeconds, String(info.epochSeconds)],
      [copy.lunar, calendar.lunarText],
      [copy.zodiac, calendar.zodiac],
      [copy.solarTerm, calendar.solarTerm],
    ]
      .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`)
      .join("");
    renderZoneRows(offsetBody, shifted);
    offsetError.hidden = true;
    offsetResult.hidden = false;
    offsetWrap.hidden = false;
  });
  zoneInput.addEventListener("change", () => {
    if (input.value) convert();
  });
  document.addEventListener("tools:lang", () => {
    refreshWatched();
    if (input.value) convert();
    if (!offsetResult.hidden) document.getElementById("offset-btn").click();
  });
})();
