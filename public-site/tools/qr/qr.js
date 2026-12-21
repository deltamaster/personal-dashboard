(function () {
  const input = document.getElementById("qr-input");
  const canvas = document.getElementById("qr-canvas");
  const wrap = document.getElementById("qr-wrap");
  const meta = document.getElementById("qr-meta");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const downloadBtn = document.getElementById("download-btn");

  function t() {
    return window.ToolsPage.t().qr;
  }

  function generate() {
    try {
      const built = window.QrToolLogic.drawQr(canvas, input.value, 8);
      emptyEl.hidden = true;
      errorEl.hidden = true;
      wrap.hidden = false;
      downloadBtn.disabled = false;
      meta.textContent = `${t().version} ${built.version} · ${built.size}×${built.size}`;
    } catch (error) {
      wrap.hidden = true;
      emptyEl.hidden = true;
      errorEl.hidden = false;
      downloadBtn.disabled = true;
      if (error?.code === "EMPTY") errorEl.textContent = t().errorEmpty;
      else if (error?.code === "TOO_LONG") errorEl.textContent = t().errorLong;
      else errorEl.textContent = t().error;
    }
  }

  document.getElementById("generate-btn").addEventListener("click", generate);
  document.getElementById("clear-btn").addEventListener("click", () => {
    input.value = "";
    wrap.hidden = true;
    emptyEl.hidden = false;
    errorEl.hidden = true;
    downloadBtn.disabled = true;
  });
  downloadBtn.addEventListener("click", () => {
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "qrcode.png";
    link.click();
  });
})();
