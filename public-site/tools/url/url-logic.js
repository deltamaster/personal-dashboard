(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.UrlToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function encodeUrl(text, mode) {
    const value = String(text ?? "");
    if (mode === "uri") return encodeURI(value);
    if (mode === "form") return encodeURIComponent(value).replace(/%20/g, "+");
    return encodeURIComponent(value);
  }

  function decodeUrl(text, plusAsSpace) {
    let value = String(text ?? "");
    if (!value) fail("EMPTY", "URL input is empty");
    if (plusAsSpace) value = value.replace(/\+/g, " ");
    try {
      return decodeURIComponent(value);
    } catch {
      fail("INVALID", "Input is not valid percent-encoding");
    }
  }

  return {
    encodeUrl,
    decodeUrl,
  };
});
