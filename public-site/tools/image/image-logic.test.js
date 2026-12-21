const test = require("node:test");
const assert = require("node:assert/strict");
const {
  clampRect,
  applyAspect,
  outputSize,
  formatBytes,
  mimeForFormat,
} = require("./image-logic");

test("clampRect keeps the crop inside the image", () => {
  assert.deepEqual(clampRect({ x: -10, y: 90, width: 50, height: 40 }, { width: 100, height: 100 }), {
    x: 0,
    y: 60,
    width: 50,
    height: 40,
  });
});

test("applyAspect fits a 1:1 crop without leaving the image", () => {
  const rect = applyAspect({ x: 10, y: 10, width: 80, height: 40 }, 1, { width: 100, height: 100 });
  assert.equal(rect.width, rect.height);
  assert.ok(rect.x + rect.width <= 100);
  assert.ok(rect.y + rect.height <= 100);
});

test("outputSize scales down to max edges and never upscales", () => {
  assert.deepEqual(outputSize({ width: 2000, height: 1000 }, 800, 800), { width: 800, height: 400 });
  assert.deepEqual(outputSize({ width: 400, height: 200 }, 800, 800), { width: 400, height: 200 });
});

test("formatBytes and mime helpers", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(mimeForFormat("webp"), "image/webp");
});
