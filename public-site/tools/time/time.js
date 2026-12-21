(function () {
  const input = document.getElementById("time-input");
  const zone = document.getElementById("time-zone");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const resultEl = document.getElementById("time-result");
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  function t() {
    return window.ToolsPage.t().time;
  }

  function fillZones() {
    const zones = window.TimeToolLogic.listTimeZones();
    const preferred = [localZone, "UTC", "Asia/Shanghai", "America/New_York"];
    const ordered = [...new Set([...preferred, ...zones])];
    zone.innerHTML = ordered.map((name) => `<option value="${name}">${name}</option>`).join("");
    zone.value = localZone;
  }

  function render(info) {
    const copy = t();
    const rows = [
      [copy.epochSeconds, String(info.epochSeconds)],
      [copy.epochMillis, String(info.epochMillis)],
      [copy.iso, info.isoUtc],
      [copy.utc, info.utc],
      [copy.local, info.local],
      [copy.zoned, info.zoned],
      [copy.weekday, info.weekday],
    ];
    resultEl.innerHTML = rows.map(([label, value]) => `<dt>${label}</dt><dd class="mono">${value}</dd>`).join("");
    emptyEl.hidden = true;
    errorEl.hidden = true;
    resultEl.hidden = false;
  }

  function convert() {
    try {
      render(window.TimeToolLogic.describeInstant(input.value, zone.value));
    } catch (error) {
      emptyEl.hidden = true;
      resultEl.hidden = true;
      errorEl.hidden = false;
      errorEl.textContent = error?.code === "EMPTY" ? t().errorEmpty : t().errorInvalid;
    }
  }

  fillZones();
  document.getElementById("convert-btn").addEventListener("click", convert);
  document.getElementById("now-btn").addEventListener("click", () => {
    input.value = String(Date.now());
    convert();
  });
  document.getElementById("clear-btn").addEventListener("click", () => {
    input.value = "";
    emptyEl.hidden = false;
    errorEl.hidden = true;
    resultEl.hidden = true;
  });
  document.addEventListener("tools:lang", () => {
    if (!resultEl.hidden && input.value) convert();
  });
})();
