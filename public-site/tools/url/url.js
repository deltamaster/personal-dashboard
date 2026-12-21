(function () {
  const input = document.getElementById("url-input");
  const output = document.getElementById("url-output");
  const mode = document.getElementById("url-mode");
  const plusSpace = document.getElementById("plus-space");
  const encodeBtn = document.getElementById("encode-btn");
  const decodeBtn = document.getElementById("decode-btn");
  const clearBtn = document.getElementById("clear-btn");
  const copyBtn = document.getElementById("copy-btn");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const bodyEl = document.getElementById("result-body");

  function t() {
    return window.ToolsPage.t().url;
  }

  function showResult(text) {
    emptyEl.hidden = true;
    errorEl.hidden = true;
    bodyEl.hidden = false;
    output.value = text;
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
      showResult(window.UrlToolLogic.encodeUrl(input.value, mode.value));
    } catch (error) {
      showError(error);
    }
  }

  function decodeCurrent() {
    try {
      showResult(window.UrlToolLogic.decodeUrl(input.value, plusSpace.checked));
    } catch (error) {
      showError(error);
    }
  }

  encodeBtn.addEventListener("click", encodeCurrent);
  decodeBtn.addEventListener("click", decodeCurrent);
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
