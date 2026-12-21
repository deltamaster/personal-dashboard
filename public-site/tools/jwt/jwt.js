(function () {
  const SAMPLE =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE4OTk5OTk5OTl9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

  const input = document.getElementById("jwt-input");
  const decodeBtn = document.getElementById("decode-btn");
  const sampleBtn = document.getElementById("sample-btn");
  const clearBtn = document.getElementById("clear-btn");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const bodyEl = document.getElementById("result-body");
  const statusEl = document.getElementById("jwt-status");
  const metaEl = document.getElementById("jwt-meta");
  const headerEl = document.getElementById("jwt-header");
  const payloadEl = document.getElementById("jwt-payload");
  const signatureEl = document.getElementById("jwt-signature");
  const copyHeader = document.getElementById("copy-header");
  const copyPayload = document.getElementById("copy-payload");

  let decoded = null;

  function t() {
    return window.ToolsPage.t().jwt;
  }

  function pretty(value) {
    return JSON.stringify(value, null, 2);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function statusText(status) {
    const copy = t();
    if (status === "valid") return copy.statusValid;
    if (status === "expired") return copy.statusExpired;
    if (status === "pending") return copy.statusPending;
    return copy.statusUnknown;
  }

  function statusClass(status) {
    if (status === "valid") return "is-valid";
    if (status === "expired") return "is-expired";
    if (status === "pending") return "is-pending";
    return "";
  }

  function render() {
    if (!decoded) return;
    const copy = t();
    statusEl.className = `status-pill ${statusClass(decoded.status)}`.trim();
    statusEl.textContent = statusText(decoded.status);
    const rows = [
      [copy.algorithm, decoded.algorithm || copy.none],
      [copy.type, decoded.type || copy.none],
      [copy.issuedAt, decoded.times.iat ? decoded.times.iat.iso : copy.none],
      [copy.notBefore, decoded.times.nbf ? decoded.times.nbf.iso : copy.none],
      [copy.expires, decoded.times.exp ? decoded.times.exp.iso : copy.none],
    ];
    metaEl.innerHTML = rows
      .map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`)
      .join("");
    headerEl.textContent = pretty(decoded.header);
    payloadEl.textContent = pretty(decoded.payload);
    signatureEl.textContent = decoded.signature || copy.none;
  }

  function showError(error) {
    decoded = null;
    emptyEl.hidden = true;
    bodyEl.hidden = true;
    errorEl.hidden = false;
    const copy = t();
    if (error?.code === "EMPTY") errorEl.textContent = copy.errorEmpty;
    else errorEl.textContent = copy.errorInvalid;
  }

  function decodeCurrent() {
    try {
      decoded = window.JwtToolLogic.decodeJwt(input.value);
      emptyEl.hidden = true;
      errorEl.hidden = true;
      bodyEl.hidden = false;
      render();
    } catch (error) {
      showError(error);
    }
  }

  async function copyText(text, button) {
    try {
      await navigator.clipboard.writeText(text);
      const copy = t();
      button.textContent = copy.copied;
      setTimeout(() => {
        button.textContent = copy.copy;
      }, 1200);
    } catch {
      button.textContent = t().copyFailed;
    }
  }

  decodeBtn.addEventListener("click", decodeCurrent);
  sampleBtn.addEventListener("click", () => {
    input.value = SAMPLE;
    decodeCurrent();
  });
  clearBtn.addEventListener("click", () => {
    input.value = "";
    decoded = null;
    emptyEl.hidden = false;
    errorEl.hidden = true;
    bodyEl.hidden = true;
  });
  copyHeader.addEventListener("click", () => copyText(headerEl.textContent, copyHeader));
  copyPayload.addEventListener("click", () => copyText(payloadEl.textContent, copyPayload));
  input.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") decodeCurrent();
  });

  document.addEventListener("tools:lang", () => {
    if (decoded) render();
    else if (!errorEl.hidden) errorEl.textContent = t().errorInvalid;
  });
})();
