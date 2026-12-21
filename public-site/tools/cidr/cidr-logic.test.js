const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCidr, splitCidr, mergeCidrs, subnetRow, divideAt, joinAt } = require("./cidr-logic");

test("describes a /24 network", () => {
  const info = parseCidr("192.168.1.10/24");
  assert.equal(info.network, "192.168.1.0");
  assert.equal(info.broadcast, "192.168.1.255");
  assert.equal(info.mask, "255.255.255.0");
  assert.equal(info.firstHost, "192.168.1.1");
  assert.equal(info.lastHost, "192.168.1.254");
  assert.equal(info.hosts, 254);
});

test("splits and merges IPv4 prefixes", () => {
  assert.deepEqual(splitCidr("192.168.0.0/24", 26), [
    "192.168.0.0/26",
    "192.168.0.64/26",
    "192.168.0.128/26",
    "192.168.0.192/26",
  ]);
  assert.deepEqual(mergeCidrs("192.168.0.0/24\n192.168.1.0/24"), ["192.168.0.0/23"]);
});

test("divides and joins adjacent visual-calculator rows", () => {
  const start = [subnetRow("192.168.0.0/16")];
  const divided = divideAt(start, 0);
  assert.deepEqual(
    divided.map((row) => row.cidr),
    ["192.168.0.0/17", "192.168.128.0/17"]
  );
  assert.equal(divided[0].usable, "192.168.0.1 - 192.168.127.254");
  assert.equal(divided[0].hosts, 32766);
  assert.deepEqual(
    joinAt(divided, 0).map((row) => row.cidr),
    ["192.168.0.0/16"]
  );
});
