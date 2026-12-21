const test = require("node:test");
const assert = require("node:assert/strict");
const { describeInstant, describeInZones, defaultWatchedZones, normalizeZones } = require("./time-logic");

test("converts epoch seconds and ISO timestamps", () => {
  const fromEpoch = describeInstant("0", "UTC");
  assert.equal(fromEpoch.isoUtc, "1970-01-01T00:00:00.000Z");
  assert.equal(fromEpoch.epochSeconds, 0);
  const fromIso = describeInstant("2026-12-21T00:00:00Z", "Asia/Shanghai");
  assert.equal(fromIso.epochSeconds, 1797811200);
  assert.match(fromIso.zoned, /^2026-12-21 08:00:00/);
});

test("reads a zone-less wall time in the selected zone", () => {
  const info = describeInstant("2026-12-21 08:00:00", "Asia/Shanghai");
  assert.equal(info.epochSeconds, 1797811200);
  assert.equal(info.isoUtc, "2026-12-21T00:00:00.000Z");
  assert.match(info.zoned, /^2026-12-21 08:00:00/);
});

test("translates one instant into every watched zone", () => {
  const info = describeInstant("2026-12-21T00:00:00Z", "UTC");
  const rows = describeInZones(info.date, ["UTC", "Asia/Shanghai", "America/New_York"]);
  assert.equal(rows[0].time.startsWith("2026-12-21 00:00:00"), true);
  assert.equal(rows[1].time.startsWith("2026-12-21 08:00:00"), true);
  assert.equal(rows[2].time.startsWith("2026-12-20 19:00:00"), true);
});

test("keeps unique valid watched zones", () => {
  assert.deepEqual(normalizeZones(["Asia/Shanghai", "Asia/Shanghai", "Not/AZone", "UTC"], ["UTC"]), [
    "Asia/Shanghai",
    "UTC",
  ]);
  assert.ok(defaultWatchedZones("Asia/Shanghai").includes("Asia/Shanghai"));
});
