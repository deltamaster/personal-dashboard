(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JwtToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function normalizeToken(raw) {
    let text = String(raw || "").trim();
    if (!text) fail("EMPTY", "JWT is empty");
    text = text.replace(/^Bearer\s+/i, "").trim();
    text = text.replace(/^["']|["']$/g, "");
    return text.replace(/\s+/g, "");
  }

  function padBase64(value) {
    const remainder = value.length % 4;
    if (remainder === 0) return value;
    return value + "=".repeat(4 - remainder);
  }

  function decodeBase64Url(segment) {
    const normalized = padBase64(String(segment).replace(/-/g, "+").replace(/_/g, "/"));
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
      fail("INVALID", "JWT segment is not Base64URL");
    }
    let binary;
    try {
      binary = atob(normalized);
    } catch {
      fail("INVALID", "JWT segment could not be decoded");
    }
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function decodeJsonSegment(segment, label) {
    const bytes = decodeBase64Url(segment);
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    try {
      return JSON.parse(text);
    } catch {
      fail("INVALID", `${label} is not JSON`);
    }
  }

  function claimTime(payload, key) {
    const value = payload?.[key];
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const date = new Date(value * 1000);
    if (Number.isNaN(date.getTime())) return null;
    return { seconds: value, iso: date.toISOString().replace(".000Z", "Z") };
  }

  function tokenStatus(payload, nowMs) {
    const now = nowMs == null ? Date.now() : nowMs;
    const exp = typeof payload?.exp === "number" ? payload.exp * 1000 : null;
    const nbf = typeof payload?.nbf === "number" ? payload.nbf * 1000 : null;
    if (nbf != null && now < nbf) return "pending";
    if (exp != null && now >= exp) return "expired";
    if (exp != null || nbf != null) return "valid";
    return "unknown";
  }

  function decodeJwt(raw, nowMs) {
    const token = normalizeToken(raw);
    const parts = token.split(".");
    if (parts.length < 2 || parts.length > 3) fail("INVALID", "JWT must have 2 or 3 segments");
    if (!parts[0] || !parts[1]) fail("INVALID", "JWT header or payload is empty");
    const header = decodeJsonSegment(parts[0], "Header");
    const payload = decodeJsonSegment(parts[1], "Payload");
    if (!header || typeof header !== "object" || Array.isArray(header)) {
      fail("INVALID", "JWT header must be an object");
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      fail("INVALID", "JWT payload must be an object");
    }
    return {
      token,
      header,
      payload,
      signature: parts[2] || "",
      algorithm: header.alg || "",
      type: header.typ || "",
      times: {
        iat: claimTime(payload, "iat"),
        nbf: claimTime(payload, "nbf"),
        exp: claimTime(payload, "exp"),
      },
      status: tokenStatus(payload, nowMs),
    };
  }

  return {
    normalizeToken,
    decodeJwt,
    tokenStatus,
  };
});
