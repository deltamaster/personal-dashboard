(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ImageToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function evenSize(width, height) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  function clampRect(rect, bounds) {
    const maxW = Math.max(1, bounds.width);
    const maxH = Math.max(1, bounds.height);
    let width = clamp(rect.width, 1, maxW);
    let height = clamp(rect.height, 1, maxH);
    let x = clamp(rect.x, 0, maxW - width);
    let y = clamp(rect.y, 0, maxH - height);
    return { x, y, width, height };
  }

  function applyAspect(rect, aspect, bounds) {
    if (!aspect || aspect <= 0) return clampRect(rect, bounds);
    let width = rect.width;
    let height = width / aspect;
    if (height > bounds.height) {
      height = bounds.height;
      width = height * aspect;
    }
    if (width > bounds.width) {
      width = bounds.width;
      height = width / aspect;
    }
    return clampRect(
      {
        x: rect.x,
        y: rect.y,
        width,
        height,
      },
      bounds
    );
  }

  function outputSize(crop, maxWidth, maxHeight) {
    let width = crop.width;
    let height = crop.height;
    const limitW = Number(maxWidth) > 0 ? Number(maxWidth) : Infinity;
    const limitH = Number(maxHeight) > 0 ? Number(maxHeight) : Infinity;
    const scale = Math.min(1, limitW / width, limitH / height);
    return evenSize(width * scale, height * scale);
  }

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
    return `${(value / (1024 * 1024)).toFixed(2)} MB`;
  }

  function mimeForFormat(format) {
    if (format === "png") return "image/png";
    if (format === "webp") return "image/webp";
    return "image/jpeg";
  }

  function extensionForFormat(format) {
    if (format === "png") return "png";
    if (format === "webp") return "webp";
    return "jpg";
  }

  return {
    clamp,
    clampRect,
    applyAspect,
    outputSize,
    formatBytes,
    mimeForFormat,
    extensionForFormat,
  };
});
