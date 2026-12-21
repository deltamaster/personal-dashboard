const test = require("node:test");
const assert = require("node:assert/strict");
const { describeInstant } = require("./time-logic");

test("converts epoch seconds and ISO timestamps", () => {
  const fromEpoch = describeInstant("0", "UTC");
  assert.equal(fromEpoch.isoUtc, "1970-01-01T00:00:00.000Z");
  assert.equal(fromEpoch.epochSeconds, 0);
  const fromIso = describeInstant("2026-12-21T00:00:00Z", "Asia/Shanghai");
  assert.equal(fromIso.epochSeconds, 1797811200);
  assert.match(fromIso.zoned, /^2026-12-21 08:00:00/);
});
