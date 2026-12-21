(function () {
  const input = document.getElementById("hash-input");
  const hashBtn = document.getElementById("hash-btn");
  const fileInput = document.getElementById("hash-file");
  const clearBtn = document.getElementById("clear-btn");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const bodyEl = document.getElementById("result-body");
  const metaEl = document.getElementById("hash-meta");
  const listEl = document.getElementById("hash-list");

  let lastResult = null;
  let lastMeta = "";

  function t() {
    return window.ToolsPage.t().hash;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function render() {
    if (!lastResult) return;
    metaEl.textContent = lastMeta;
    listEl.innerHTML = window.HashToolLogic.ALGORITHMS.map((algo) => {
      const digest = lastResult[algo.id];
      return `<dt>${escapeHtml(algo.label)}</dt><dd class="mono hash-value"><span>${escapeHtml(
        digest
      )}</span> <button type="button" class="copy-inline" data-copy="${escapeHtml(digest)}">${escapeHtml(
        t().copy
      )}</button></dd>`;
    }).join("");
  }

  function showError() {
    lastResult = null;
    emptyEl.hidden = true;
    bodyEl.hidden = true;
    errorEl.hidden = false;
    errorEl.textContent = t().error;
  }

  async function hashBytes(bytes, meta) {
    try {
      lastResult = await window.HashToolLogic.hashAll(bytes);
      lastMeta = meta;
      emptyEl.hidden = true;
      errorEl.hidden = true;
      bodyEl.hidden = false;
      render();
    } catch {
      showError();
    }
  }

  async function hashText() {
    const bytes = window.HashToolLogic.textBytes(input.value);
    await hashBytes(bytes, `${t().utf8}: ${bytes.length} ${t().bytes}`);
  }

  async function hashFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    input.value = `[${file.name}] ${bytes.length} bytes`;
    await hashBytes(bytes, `${file.name} · ${bytes.length} ${t().bytes}`);
  }

  hashBtn.addEventListener("click", hashText);
  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files[0]) hashFile(fileInput.files[0]);
  });
  clearBtn.addEventListener("click", () => {
    input.value = "";
    lastResult = null;
    emptyEl.hidden = false;
    errorEl.hidden = true;
    bodyEl.hidden = true;
  });
  listEl.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-copy]");
    if (!button) return;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = t().copied;
      setTimeout(() => {
        button.textContent = t().copy;
      }, 1200);
    } catch {
      button.textContent = t().copyFailed;
    }
  });

  document.addEventListener("tools:lang", () => {
    if (lastResult) render();
    else if (!errorEl.hidden) errorEl.textContent = t().error;
  });
})();
