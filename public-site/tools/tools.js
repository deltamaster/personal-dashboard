(function () {
  const clockEl = document.getElementById("clock");
  const yearEl = document.getElementById("year");
  const page = document.body.dataset.page || "hub";

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function tick() {
    if (!clockEl) return;
    const now = new Date();
    clockEl.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  function getNested(obj, path) {
    return path.split(".").reduce((current, key) => current?.[key], obj);
  }

  function setMeta(name, content, attr) {
    const selector = attr ? `meta[${attr}="${name}"]` : `meta[name="${name}"]`;
    const el = document.querySelector(selector);
    if (el && content) el.setAttribute("content", content);
  }

  function pageMeta(t) {
    if (page === "x509") {
      return { title: t.meta.x509Title, description: t.meta.x509Description };
    }
    if (page === "image") {
      return { title: t.meta.imageTitle, description: t.meta.imageDescription };
    }
    if (page === "jwt") {
      return { title: t.meta.jwtTitle, description: t.meta.jwtDescription };
    }
    if (page === "base64") {
      return { title: t.meta.base64Title, description: t.meta.base64Description };
    }
    if (page === "hash") {
      return { title: t.meta.hashTitle, description: t.meta.hashDescription };
    }
    if (page === "url") {
      return { title: t.meta.urlTitle, description: t.meta.urlDescription };
    }
    if (page === "json") {
      return { title: t.meta.jsonTitle, description: t.meta.jsonDescription };
    }
    if (page === "time") {
      return { title: t.meta.timeTitle, description: t.meta.timeDescription };
    }
    if (page === "qr") {
      return { title: t.meta.qrTitle, description: t.meta.qrDescription };
    }
    if (page === "cidr") {
      return { title: t.meta.cidrTitle, description: t.meta.cidrDescription };
    }
    return { title: t.meta.hubTitle, description: t.meta.hubDescription };
  }

  function applyI18n(lang) {
    const t = window.TOOLS_I18N?.[lang];
    if (!t) return;
    currentLang = lang;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    const meta = pageMeta(t);
    document.title = meta.title;
    setMeta("description", meta.description);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const value = getNested(t, el.dataset.i18n);
      if (typeof value === "string") el.textContent = value;
    });

    document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.dataset.i18nAttr.split(";").forEach((pair) => {
        const [attr, path] = pair.split(":").map((part) => part.trim());
        const value = getNested(t, path);
        if (attr && typeof value === "string") el.setAttribute(attr, value);
      });
    });

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    document.dispatchEvent(new CustomEvent("tools:lang", { detail: { lang, t } }));
  }

  let currentLang = "zh";

  function getInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("lang");
    if (fromUrl === "en" || fromUrl === "zh") {
      localStorage.setItem("site-lang", fromUrl);
      return fromUrl;
    }
    const stored = localStorage.getItem("site-lang");
    if (stored === "en" || stored === "zh") return stored;
    return "zh";
  }

  function setLang(lang) {
    if (lang !== "zh" && lang !== "en") return;
    localStorage.setItem("site-lang", lang);
    const url = new URL(window.location.href);
    if (lang === "zh") url.searchParams.delete("lang");
    else url.searchParams.set("lang", lang);
    history.replaceState(null, "", url);
    applyI18n(lang);
  }

  window.ToolsPage = {
    getLang() {
      return currentLang;
    },
    t() {
      return window.TOOLS_I18N?.[currentLang] || window.TOOLS_I18N.zh;
    },
  };

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  tick();
  setInterval(tick, 1000);
  applyI18n(getInitialLang());

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLang(btn.dataset.lang));
  });
})();
