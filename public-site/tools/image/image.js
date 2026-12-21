(function () {
  const logic = window.ImageToolLogic;
  const fileInput = document.getElementById("image-file");
  const dropzone = document.getElementById("dropzone");
  const emptyEl = document.getElementById("image-empty");
  const errorEl = document.getElementById("image-error");
  const stageWrap = document.getElementById("stage-wrap");
  const canvas = document.getElementById("stage");
  const cropBox = document.getElementById("crop-box");
  const rotateBtn = document.getElementById("rotate-btn");
  const resetBtn = document.getElementById("reset-btn");
  const exportBtn = document.getElementById("export-btn");
  const aspectEl = document.getElementById("aspect");
  const maxWEl = document.getElementById("max-w");
  const maxHEl = document.getElementById("max-h");
  const formatEl = document.getElementById("format");
  const qualityEl = document.getElementById("quality");
  const qualityValue = document.getElementById("quality-value");
  const statOriginal = document.getElementById("stat-original");
  const statCrop = document.getElementById("stat-crop");
  const statOutput = document.getElementById("stat-output");
  const previewWrap = document.getElementById("preview-wrap");
  const preview = document.getElementById("preview");

  const ctx = canvas.getContext("2d");
  let sourceCanvas = null;
  let fileMeta = { name: "image", size: 0, type: "" };
  let crop = { x: 0, y: 0, width: 1, height: 1 };
  let drag = null;
  let previewUrl = "";
  let lastExport = null;

  function t() {
    return window.ToolsPage.t().image;
  }

  function bounds() {
    return { width: sourceCanvas.width, height: sourceCanvas.height };
  }

  function currentAspect() {
    return aspectEl.value === "free" ? 0 : Number(aspectEl.value);
  }

  function displayScale() {
    if (!sourceCanvas) return 1;
    return canvas.clientWidth / sourceCanvas.width;
  }

  function draw() {
    if (!sourceCanvas) return;
    const maxWidth = Math.min(stageWrap.clientWidth || 900, 900);
    const scale = Math.min(1, maxWidth / sourceCanvas.width);
    canvas.width = sourceCanvas.width;
    canvas.height = sourceCanvas.height;
    canvas.style.width = `${Math.round(sourceCanvas.width * scale)}px`;
    canvas.style.height = `${Math.round(sourceCanvas.height * scale)}px`;
    ctx.drawImage(sourceCanvas, 0, 0);
    placeCropBox();
    updateStats();
  }

  function placeCropBox() {
    const scale = displayScale();
    cropBox.style.left = `${crop.x * scale}px`;
    cropBox.style.top = `${crop.y * scale}px`;
    cropBox.style.width = `${crop.width * scale}px`;
    cropBox.style.height = `${crop.height * scale}px`;
  }

  function updateStats() {
    if (!sourceCanvas) {
      statOriginal.textContent = "—";
      statCrop.textContent = "—";
      statOutput.textContent = "—";
      return;
    }
    const out = logic.outputSize(crop, maxWEl.value, maxHEl.value);
    statOriginal.textContent = `${sourceCanvas.width}×${sourceCanvas.height} · ${logic.formatBytes(fileMeta.size)}`;
    statCrop.textContent = `${Math.round(crop.width)}×${Math.round(crop.height)} @ ${Math.round(crop.x)},${Math.round(crop.y)}`;
    const sameExport =
      lastExport &&
      lastExport.width === out.width &&
      lastExport.height === out.height &&
      lastExport.format === formatEl.value &&
      lastExport.quality === qualityEl.value &&
      lastExport.crop === `${crop.x},${crop.y},${crop.width},${crop.height}`;
    statOutput.textContent = sameExport
      ? `${out.width}×${out.height} · ${logic.formatBytes(lastExport.size)} · ${formatEl.value.toUpperCase()}`
      : `${out.width}×${out.height} · ${formatEl.value.toUpperCase()}`;
  }

  function setCrop(next) {
    crop = logic.clampRect(next, bounds());
    const aspect = currentAspect();
    if (aspect) crop = logic.applyAspect(crop, aspect, bounds());
    placeCropBox();
    updateStats();
  }

  function resetCrop() {
    if (!sourceCanvas) return;
    setCrop({ x: 0, y: 0, width: sourceCanvas.width, height: sourceCanvas.height });
  }

  async function loadFile(file) {
    errorEl.hidden = true;
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      sourceCanvas = document.createElement("canvas");
      sourceCanvas.width = bitmap.width;
      sourceCanvas.height = bitmap.height;
      sourceCanvas.getContext("2d").drawImage(bitmap, 0, 0);
      bitmap.close();
      fileMeta = { name: file.name || "image", size: file.size, type: file.type };
      emptyEl.hidden = true;
      stageWrap.hidden = false;
      rotateBtn.disabled = false;
      resetBtn.disabled = false;
      exportBtn.disabled = false;
      resetCrop();
      draw();
    } catch {
      errorEl.hidden = false;
      errorEl.textContent = t().error;
    }
  }

  function rotateSource() {
    if (!sourceCanvas) return;
    const next = document.createElement("canvas");
    next.width = sourceCanvas.height;
    next.height = sourceCanvas.width;
    const nctx = next.getContext("2d");
    nctx.translate(next.width, 0);
    nctx.rotate(Math.PI / 2);
    nctx.drawImage(sourceCanvas, 0, 0);
    sourceCanvas = next;
    resetCrop();
    draw();
  }

  function pointerPos(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = displayScale();
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale,
    };
  }

  cropBox.addEventListener("pointerdown", (event) => {
    if (!sourceCanvas) return;
    const handle = event.target.dataset.handle || "move";
    cropBox.setPointerCapture(event.pointerId);
    drag = { handle, start: pointerPos(event), crop: { ...crop } };
  });

  cropBox.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const pos = pointerPos(event);
    const dx = pos.x - drag.start.x;
    const dy = pos.y - drag.start.y;
    const next = { ...drag.crop };
    if (drag.handle === "move") {
      next.x += dx;
      next.y += dy;
    } else {
      if (drag.handle.includes("w")) {
        next.x += dx;
        next.width -= dx;
      }
      if (drag.handle.includes("e")) next.width += dx;
      if (drag.handle.includes("n")) {
        next.y += dy;
        next.height -= dy;
      }
      if (drag.handle.includes("s")) next.height += dy;
    }
    if (next.width < 8) {
      if (drag.handle.includes("w")) next.x -= 8 - next.width;
      next.width = 8;
    }
    if (next.height < 8) {
      if (drag.handle.includes("n")) next.y -= 8 - next.height;
      next.height = 8;
    }
    setCrop(next);
  });

  function endDrag() {
    drag = null;
  }
  cropBox.addEventListener("pointerup", endDrag);
  cropBox.addEventListener("pointercancel", endDrag);

  async function exportImage() {
    if (!sourceCanvas) return;
    exportBtn.disabled = true;
    const out = logic.outputSize(crop, maxWEl.value, maxHEl.value);
    const outCanvas = document.createElement("canvas");
    outCanvas.width = out.width;
    outCanvas.height = out.height;
    const octx = outCanvas.getContext("2d");
    if (formatEl.value === "jpeg") {
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, out.width, out.height);
    }
    octx.drawImage(
      sourceCanvas,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      out.width,
      out.height
    );
    const mime = logic.mimeForFormat(formatEl.value);
    const quality = formatEl.value === "png" ? undefined : Number(qualityEl.value);
    const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, mime, quality));
    if (!blob) {
      exportBtn.disabled = false;
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    preview.src = previewUrl;
    previewWrap.hidden = false;
    lastExport = {
      width: out.width,
      height: out.height,
      size: blob.size,
      format: formatEl.value,
      quality: qualityEl.value,
      crop: `${crop.x},${crop.y},${crop.width},${crop.height}`,
    };
    updateStats();
    const link = document.createElement("a");
    const base = fileMeta.name.replace(/\.[^.]+$/, "") || "image";
    link.href = previewUrl;
    link.download = `${base}-edited.${logic.extensionForFormat(formatEl.value)}`;
    link.click();
    exportBtn.disabled = false;
  }

  document.getElementById("image-open").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files[0]) loadFile(fileInput.files[0]);
  });
  rotateBtn.addEventListener("click", rotateSource);
  resetBtn.addEventListener("click", () => {
    resetCrop();
    draw();
  });
  exportBtn.addEventListener("click", exportImage);
  aspectEl.addEventListener("change", () => {
    if (sourceCanvas) setCrop(crop);
  });
  [maxWEl, maxHEl, formatEl].forEach((el) => el.addEventListener("input", updateStats));
  qualityEl.addEventListener("input", () => {
    qualityValue.textContent = Number(qualityEl.value).toFixed(2);
    updateStats();
  });
  window.addEventListener("resize", () => {
    if (sourceCanvas) draw();
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.add("is-over");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.remove("is-over");
    });
  });
  dropzone.addEventListener("drop", (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (file) loadFile(file);
  });
})();
