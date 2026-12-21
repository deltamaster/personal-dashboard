const test = require("node:test");
const assert = require("node:assert/strict");
const { formatJson, minifyJson, runJq } = require("./json-logic");

test("formats and minifies JSON", () => {
  assert.equal(formatJson('{"b":1,"a":[true,null]}'), '{\n  "b": 1,\n  "a": [\n    true,\n    null\n  ]\n}');
  assert.equal(minifyJson('{ "a": 1 }'), '{"a":1}');
});

test("runs common jq filters", () => {
  const src = '{"users":[{"id":1,"name":"Ada"},{"id":2,"name":"Bob"}]}';
  assert.deepEqual(runJq(src, ".users[0].name"), ["Ada"]);
  assert.deepEqual(runJq(src, ".users[].id"), [1, 2]);
  assert.deepEqual(runJq(src, ".users | map(.name)"), [["Ada", "Bob"]]);
  assert.deepEqual(runJq(src, ".users | map(select(.id == 2))"), [[{ id: 2, name: "Bob" }]]);
  assert.deepEqual(runJq("[3,1,2]", "sort | unique"), [[1, 2, 3]]);
  assert.deepEqual(runJq('{"users":[]}', ".nope"), [null]);
});

test("rejects invalid JSON", () => {
  assert.throws(() => formatJson("{"), { code: "INVALID" });
});
