const test = require("node:test");
const assert = require("node:assert/strict");
const { encodeUrl, decodeUrl } = require("./url-logic");

test("encodes and decodes query components", () => {
  const encoded = encodeUrl("a b&c=中文", "component");
  assert.equal(encoded, "a%20b%26c%3D%E4%B8%AD%E6%96%87");
  assert.equal(decodeUrl(encoded, false), "a b&c=中文");
});

test("keeps reserved URI characters and form plus signs", () => {
  assert.equal(encodeUrl("https://example.com/a b", "uri"), "https://example.com/a%20b");
  assert.equal(encodeUrl("a b", "form"), "a+b");
  assert.equal(decodeUrl("a+b", true), "a b");
});

test("rejects broken percent-encoding", () => {
  assert.throws(() => decodeUrl("%E4%B8", false), { code: "INVALID" });
});
