const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, readFileSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { parseCertificates } = require("./x509-parse");

function makeCert() {
  const dir = mkdtempSync(join(tmpdir(), "x509-"));
  const key = join(dir, "key.pem");
  const cert = join(dir, "cert.pem");
  execFileSync("openssl", [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-keyout",
    key,
    "-out",
    cert,
    "-days",
    "2",
    "-nodes",
    "-subj",
    "/C=CN/ST=Shanghai/O=Hansen Tools/CN=tools.huhansen.cn",
    "-addext",
    "subjectAltName=DNS:tools.huhansen.cn,DNS:www.huhansen.cn,IP:127.0.0.1",
    "-addext",
    "basicConstraints=critical,CA:FALSE",
    "-addext",
    "keyUsage=digitalSignature,keyEncipherment",
    "-addext",
    "extendedKeyUsage=serverAuth",
  ]);
  return {
    pem: readFileSync(cert, "utf8"),
    der: execFileSync("openssl", ["x509", "-in", cert, "-outform", "DER"]),
  };
}

test("parses a PEM certificate subject, SAN, and RSA key", () => {
  const { pem } = makeCert();
  const [parsed] = parseCertificates(pem);
  assert.equal(parsed.version, 3);
  assert.match(parsed.subject.text, /CN=tools\.huhansen\.cn/);
  assert.equal(parsed.publicKey.algorithm, "rsaEncryption");
  assert.equal(parsed.publicKey.bits, 2048);
  assert.equal(parsed.publicKey.exponent, 65537);
  assert.deepEqual(
    parsed.san.map((item) => `${item.type}:${item.value}`),
    ["DNS:tools.huhansen.cn", "DNS:www.huhansen.cn", "IP:127.0.0.1"]
  );
  const constraints = parsed.extensions.find((ext) => ext.type === "basicConstraints");
  assert.equal(constraints.value.ca, false);
  const usage = parsed.extensions.find((ext) => ext.type === "keyUsage");
  assert.deepEqual(usage.value, ["digitalSignature", "keyEncipherment"]);
});

test("parses the same certificate from DER bytes", () => {
  const { pem, der } = makeCert();
  const fromPem = parseCertificates(pem)[0];
  const fromDer = parseCertificates(der)[0];
  assert.equal(fromDer.serial, fromPem.serial);
  assert.equal(fromDer.subject.text, fromPem.subject.text);
});

test("parses a chain of PEM certificates", () => {
  const first = makeCert();
  const second = makeCert();
  const parsed = parseCertificates(`${first.pem}\n${second.pem}`);
  assert.equal(parsed.length, 2);
});

test("rejects empty or unrelated input", () => {
  assert.throws(() => parseCertificates(""), (error) => error.code === "EMPTY");
  assert.throws(() => parseCertificates("not a certificate"), (error) => error.code === "NOT_CERT");
});
