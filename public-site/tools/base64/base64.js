(function () {
  const input = document.getElementById("base64-input");
  const output = document.getElementById("base64-output");
  const urlSafe = document.getElementById("url-safe");
  const encodeBtn = document.getElementById("encode-btn");
  const decodeBtn = document.getElementById("decode-btn");
  const fileInput = document.getElementById("base64-file");
  const clearBtn = document.getElementById("clear-btn");
  const copyBtn = document.getElementById("copy-btn");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const bodyEl = document.getElementById("result-body");
  const metaEl = document.getElementById("base64-meta");

  let lastMeta = "";

  function t() {
    return window.ToolsPage.t().base64;
  }

  function showResult(text, meta) {
    emptyEl.hidden = true;
    errorEl.hidden = true;
    bodyEl.hidden = false;
    output.value = text;
    lastMeta = meta || "";
    metaEl.textContent = lastMeta;
  }

  function showError(error) {
    emptyEl.hidden = true;
    bodyEl.hidden = true;
    errorEl.hidden = false;
    const copy = t();
    if (error?.code === "EMPTY") errorEl.textContent = copy.errorEmpty;
    else errorEl.textContent = copy.errorInvalid;
  }

  function encodeCurrent() {
    try {
      if (!input.value) {
        const error = new Error("empty");
        error.code = "EMPTY";
        throw error;
      }
      const encoded = window.Base64ToolLogic.encodeText(input.value, urlSafe.checked);
      showResult(encoded, `${t().bytes}: ${new TextEncoder().encode(input.value).length}`);
    } catch (error) {
      showError(error);
    }
  }

  function decodeCurrent() {
    try {
      const bytes = window.Base64ToolLogic.decodeToBytes(input.value, urlSafe.checked);
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const looksBinary = bytes.some((byte) => byte === 0 || (byte < 9 && byte !== 0));
      if (looksBinary) {
        showResult(window.Base64ToolLogic.bytesToHex(bytes), `${t().binary}: ${bytes.length} · ${t().hex}`);
      } else {
        showResult(text, `${t().bytes}: ${bytes.length}`);
      }
    } catch (error) {
      showError(error);
    }
  }

  async function encodeFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const encoded = window.Base64ToolLogic.encodeBytes(bytes, urlSafe.checked);
    input.value = `[${file.name}] ${bytes.length} bytes`;
    showResult(encoded, `${file.name} · ${bytes.length} ${t().bytes}`);
  }

  encodeBtn.addEventListener("click", encodeCurrent);
  decodeBtn.addEventListener("click", decodeCurrent);
  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files[0]) encodeFile(fileInput.files[0]);
  });
  clearBtn.addEventListener("click", () => {
    input.value = "";
    output.value = "";
    emptyEl.hidden = false;
    errorEl.hidden = true;
    bodyEl.hidden = true;
  });
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      copyBtn.textContent = t().copied;
      setTimeout(() => {
        copyBtn.textContent = t().copy;
      }, 1200);
    } catch {
      copyBtn.textContent = t().copyFailed;
    }
  });

  document.addEventListener("tools:lang", () => {
    if (!errorEl.hidden) errorEl.textContent = t().errorInvalid;
    copyBtn.textContent = t().copy;
  });
})();
