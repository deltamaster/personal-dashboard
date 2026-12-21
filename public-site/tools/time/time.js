(function () {
  const STORAGE_KEY = "tools.time.watchedZones";
  const input = document.getElementById("time-input");
  const zone = document.getElementById("time-zone");
  const watchSelect = document.getElementById("watch-zone");
  const watchList = document.getElementById("watch-list");
  const liveBody = document.getElementById("live-body");
  const convertBody = document.getElementById("convert-body");
  const convertWrap = document.getElementById("convert-wrap");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const resultEl = document.getElementById("time-result");
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let watched = [];
  let lastInstant = null;

  function t() {
    return window.ToolsPage.t().time;
  }

  function locale() {
    return window.ToolsPage.getLang() === "zh" ? "zh-CN" : "en-US";
  }

  function fillSelect(select, selected) {
    const zones = window.TimeToolLogic.listTimeZones();
    const preferred = [localZone, "UTC", "Asia/Shanghai", "America/New_York"];
    const ordered = [...new Set([...preferred, ...zones])];
    select.innerHTML = ordered.map((name) => `<option value="${name}">${name}</option>`).join("");
    if (selected && ordered.includes(selected)) select.value = selected;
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

  function tickLive() {
    renderZoneRows(liveBody, new Date());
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
    renderZoneRows(convertBody, info.date);
    emptyEl.hidden = true;
    errorEl.hidden = true;
    resultEl.hidden = false;
    convertWrap.hidden = false;
    lastInstant = info.date;
  }

  function convert() {
    try {
      render(window.TimeToolLogic.describeInstant(input.value, zone.value));
    } catch (error) {
      emptyEl.hidden = true;
      resultEl.hidden = true;
      convertWrap.hidden = true;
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

  fillSelect(zone, localZone);
  fillSelect(watchSelect, localZone);
  loadWatched();
  refreshWatched();
  setInterval(tickLive, 1000);

  document.getElementById("add-zone-btn").addEventListener("click", () => {
    const name = watchSelect.value;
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
  });
  zone.addEventListener("change", () => {
    if (input.value) convert();
  });
  document.addEventListener("tools:lang", () => {
    refreshWatched();
    if (input.value) convert();
  });
})();
