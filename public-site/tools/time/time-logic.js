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

  function zonedWallTimeToUtc(year, month, day, hour, minute, second, timeZone) {
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
    const readOffset = (ms) => {
      const parts = zonedParts(new Date(ms), timeZone);
      const asUtc = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
        Number(parts.second)
      );
      return asUtc - ms;
    };
    let instant = utcGuess - readOffset(utcGuess);
    instant = utcGuess - readOffset(instant);
    const date = new Date(instant);
    if (Number.isNaN(date.getTime())) fail("INVALID", "Could not parse this time");
    return date;
  }

  function parseInstant(raw, timeZone) {
    const text = String(raw ?? "").trim();
    if (!text) fail("EMPTY", "Time input is empty");
    if (/^-?\d+$/.test(text)) {
      const numeric = Number(text);
      const ms = Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric;
      const date = new Date(ms);
      if (Number.isNaN(date.getTime())) fail("INVALID", "Invalid epoch value");
      return date;
    }
    const wall = text.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/
    );
    if (wall) {
      return zonedWallTimeToUtc(
        Number(wall[1]),
        Number(wall[2]),
        Number(wall[3]),
        Number(wall[4] || 0),
        Number(wall[5] || 0),
        Number(wall[6] || 0),
        timeZone || "UTC"
      );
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

  function weekdayInZone(date, timeZone, locale) {
    return new Intl.DateTimeFormat(locale || "en-US", { timeZone, weekday: "long" }).format(date);
  }

  function describeInstant(raw, timeZone) {
    const zone = timeZone || "UTC";
    const date = parseInstant(raw, zone);
    return {
      epochSeconds: Math.floor(date.getTime() / 1000),
      epochMillis: date.getTime(),
      isoUtc: date.toISOString(),
      utc: formatInZone(date, "UTC"),
      local: formatInZone(date, Intl.DateTimeFormat().resolvedOptions().timeZone),
      zoned: formatInZone(date, zone),
      timeZone: zone,
      weekday: weekdayInZone(date, zone),
      date,
    };
  }

  function describeInZones(date, zones, locale) {
    return (zones || []).map((zone) => ({
      zone,
      time: formatInZone(date, zone),
      weekday: weekdayInZone(date, zone, locale),
    }));
  }

  function normalizeZones(zones, fallback) {
    const allowed = new Set(listTimeZones());
    const out = [];
    for (const zone of zones || []) {
      const name = ZONE_ALIASES[zone] || zone;
      if (!allowed.has(name) || out.includes(name)) continue;
      out.push(name);
    }
    if (out.length) return out;
    return (fallback || []).filter((zone, index, all) => allowed.has(zone) && all.indexOf(zone) === index);
  }

  function defaultWatchedZones(localZone) {
    return normalizeZones([localZone, "UTC", "Asia/Shanghai", "America/New_York"], ["UTC"]);
  }

  const ZONE_ALIASES = {
    "Asia/Calcutta": "Asia/Kolkata",
    "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Asia/Rangoon": "Asia/Yangon",
    "Europe/Kiev": "Europe/Kyiv",
    "Asia/Katmandu": "Asia/Kathmandu",
    "Africa/Asmera": "Africa/Asmara",
    "America/Godthab": "America/Nuuk",
    "Pacific/Ponape": "Pacific/Pohnpei",
    "Pacific/Truk": "Pacific/Chuuk",
  };

  function listTimeZones() {
    const raw =
      typeof Intl.supportedValuesOf === "function"
        ? Intl.supportedValuesOf("timeZone")
        : ["UTC", "Asia/Shanghai", "Asia/Tokyo", "Europe/London", "America/New_York", "America/Los_Angeles"];
    return [...new Set(["UTC", ...raw.map((name) => ZONE_ALIASES[name] || name)])];
  }

  return {
    parseInstant,
    describeInstant,
    describeInZones,
    formatInZone,
    listTimeZones,
    normalizeZones,
    defaultWatchedZones,
    pad,
  };
});
