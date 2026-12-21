const test = require("node:test");
const assert = require("node:assert/strict");
const { encodeText, decodeToText, encodeBytes } = require("./base64-logic");

test("round-trips UTF-8 text", () => {
  const encoded = encodeText("你好 Hansen");
  assert.equal(encoded, "5L2g5aW9IEhhbnNlbg==");
  assert.equal(decodeToText(encoded), "你好 Hansen");
});

test("supports URL-safe Base64 without padding", () => {
  const bytes = Uint8Array.from([251, 255, 239]);
  const encoded = encodeBytes(bytes, true);
  assert.equal(encoded.includes("+") || encoded.includes("/") || encoded.includes("="), false);
  assert.equal(decodeToText(encoded, true).length > 0, true);
});

test("rejects invalid Base64", () => {
  assert.throws(() => decodeToText("%%%"), { code: "INVALID" });
});
