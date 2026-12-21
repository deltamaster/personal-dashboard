(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TimeToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function pad(value, size) {
    return String(value).padStart(size, "0");
  }

  function parseInstant(raw) {
    const text = String(raw ?? "").trim();
    if (!text) fail("EMPTY", "Time input is empty");
    if (/^-?\d+$/.test(text)) {
      const numeric = Number(text);
      const ms = Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric;
      const date = new Date(ms);
      if (Number.isNaN(date.getTime())) fail("INVALID", "Invalid epoch value");
      return date;
    }
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) fail("INVALID", "Could not parse this time");
    return date;
  }

  function zonedParts(date, timeZone) {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "shortOffset",
    });
    const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
    return parts;
  }

  function formatInZone(date, timeZone) {
    const parts = zonedParts(date, timeZone);
    return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second} ${parts.timeZoneName || ""}`.trim();
  }

  function describeInstant(raw, timeZone) {
    const date = parseInstant(raw);
    const zone = timeZone || "UTC";
    return {
      epochSeconds: Math.floor(date.getTime() / 1000),
      epochMillis: date.getTime(),
      isoUtc: date.toISOString(),
      utc: formatInZone(date, "UTC"),
      local: formatInZone(date, Intl.DateTimeFormat().resolvedOptions().timeZone),
      zoned: formatInZone(date, zone),
      timeZone: zone,
      weekday: new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long" }).format(date),
    };
  }

  function listTimeZones() {
    if (typeof Intl.supportedValuesOf === "function") return Intl.supportedValuesOf("timeZone");
    return ["UTC", "Asia/Shanghai", "Asia/Tokyo", "Europe/London", "America/New_York", "America/Los_Angeles"];
  }

  return {
    parseInstant,
    describeInstant,
    formatInZone,
    listTimeZones,
    pad,
  };
});
