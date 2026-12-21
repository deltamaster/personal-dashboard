const test = require("node:test");
const assert = require("node:assert/strict");
const { buildMatrix } = require("./qr-logic");

test("builds a QR matrix with finder patterns", () => {
  const built = buildMatrix("https://www.huhansen.cn/tools/");
  assert.equal(built.size, 21 + 4 * (built.version - 1));
  assert.equal(built.matrix[0][0], 1);
  assert.equal(built.matrix[0][6], 1);
  assert.equal(built.matrix[3][3], 1);
  assert.equal(built.matrix[1][1], 0);
});
