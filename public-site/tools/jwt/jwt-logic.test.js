const test = require("node:test");
const assert = require("node:assert/strict");
const { decodeJwt } = require("./jwt-logic");

const SAMPLE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE4OTk5OTk5OTl9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

test("decodes a sample JWT and reports expiry", () => {
  const decoded = decodeJwt(`Bearer ${SAMPLE}`, Date.parse("2026-12-21T00:00:00Z"));
  assert.equal(decoded.header.alg, "HS256");
  assert.equal(decoded.payload.name, "John Doe");
  assert.equal(decoded.status, "valid");
  assert.equal(decoded.times.exp.iso, "2030-03-17T17:46:39Z");
});

test("marks an expired token", () => {
  const decoded = decodeJwt(SAMPLE, Date.parse("2031-01-01T00:00:00Z"));
  assert.equal(decoded.status, "expired");
});

test("rejects malformed tokens", () => {
  assert.throws(() => decodeJwt("not-a-jwt"), { code: "INVALID" });
  assert.throws(() => decodeJwt("   "), { code: "EMPTY" });
});
