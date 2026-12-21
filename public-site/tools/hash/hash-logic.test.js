const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { hashAll, textBytes, md5Hex } = require("./hash-logic");

test("matches Node digests for empty input and UTF-8 text", async () => {
  for (const text of ["", "abc", "你好"]) {
    const bytes = textBytes(text);
    const result = await hashAll(bytes);
    assert.equal(result.md5, createHash("md5").update(text, "utf8").digest("hex"));
    assert.equal(result.sha1, createHash("sha1").update(text, "utf8").digest("hex"));
    assert.equal(result.sha256, createHash("sha256").update(text, "utf8").digest("hex"));
    assert.equal(result.sha384, createHash("sha384").update(text, "utf8").digest("hex"));
    assert.equal(result.sha512, createHash("sha512").update(text, "utf8").digest("hex"));
  }
});

test("MD5 handles a long input that crosses a block boundary", () => {
  const text = "a".repeat(1000);
  assert.equal(md5Hex(textBytes(text)), createHash("md5").update(text).digest("hex"));
});
