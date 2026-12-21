(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Base64ToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function bytesToBinary(bytes) {
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return binary;
  }

  function binaryToBytes(binary) {
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodeBytes(bytes, urlSafe) {
    let encoded = btoa(bytesToBinary(bytes));
    if (urlSafe) encoded = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    return encoded;
  }

  function encodeText(text, urlSafe) {
    return encodeBytes(new TextEncoder().encode(String(text ?? "")), urlSafe);
  }

  function normalizeBase64(raw, urlSafe) {
    let text = String(raw || "").trim().replace(/\s+/g, "");
    if (!text) fail("EMPTY", "Base64 input is empty");
    if (urlSafe || /[-_]/.test(text)) {
      text = text.replace(/-/g, "+").replace(/_/g, "/");
    }
    const remainder = text.length % 4;
    if (remainder) text += "=".repeat(4 - remainder);
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text)) fail("INVALID", "Input is not Base64");
    return text;
  }

  function decodeToBytes(raw, urlSafe) {
    const normalized = normalizeBase64(raw, urlSafe);
    let binary;
    try {
      binary = atob(normalized);
    } catch {
      fail("INVALID", "Input could not be decoded as Base64");
    }
    return binaryToBytes(binary);
  }

  function decodeToText(raw, urlSafe) {
    const bytes = decodeToBytes(raw, urlSafe);
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  return {
    encodeBytes,
    encodeText,
    decodeToBytes,
    decodeToText,
    bytesToHex,
  };
});
