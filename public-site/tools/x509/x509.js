(function () {
  const SAMPLE = `-----BEGIN CERTIFICATE-----
MIIEHTCCAwWgAwIBAgIUJvcG2h7ZEvujSBMqIyF3MJQzVGowDQYJKoZIhvcNAQEL
BQAwczELMAkGA1UEBhMCQ04xETAPBgNVBAgMCFNoYW5naGFpMREwDwYDVQQHDAhT
aGFuZ2hhaTEVMBMGA1UECgwMSGFuc2VuIFRvb2xzMQswCQYDVQQLDAJRQTEaMBgG
A1UEAwwRdG9vbHMuaHVoYW5zZW4uY24wHhcNMjYxMjIxMTAzMTExWhcNMjcxMjIx
MTAzMTExWjBzMQswCQYDVQQGEwJDTjERMA8GA1UECAwIU2hhbmdoYWkxETAPBgNV
BAcMCFNoYW5naGFpMRUwEwYDVQQKDAxIYW5zZW4gVG9vbHMxCzAJBgNVBAsMAlFB
MRowGAYDVQQDDBF0b29scy5odWhhbnNlbi5jbjCCASIwDQYJKoZIhvcNAQEBBQAD
ggEPADCCAQoCggEBALXLzDd1KZyIt1uHLaeyuBQMk8SgaLouDPpsyK5JqpWSbj/V
uNPQiOHwpkOzC0bzgW0HJw4EJ1xdQ6FqoSm2ozWkQNf2URKdtoaHkHrtubGetSP1
bAWWYZnLX8xYEHBja3IxsWvDw6Sw3a8QjkBSjv0J3TzzLSpwpujJTRgg8oq9hpqq
ZnmveF79BKX5hNd4gC9WmLd02LpzIfj/YiFrDQhSsw0RQsBhYB/GaQD5so6IsZDk
JTMGu0wesz85Oe5i+x+da7YvLh9+pzl/yC78z0kh9feTHL0JVsd3/6428WP/LBJm
x1RT+qzFcexSURvXRUeDl7v3XvyIATP82hKSQ4ECAwEAAaOBqDCBpTAdBgNVHQ4E
FgQUVCdbaVBt40MDLUhzdSq8Vrt9MbgwHwYDVR0jBBgwFoAUVCdbaVBt40MDLUhz
dSq8Vrt9MbgwMwYDVR0RBCwwKoIRdG9vbHMuaHVoYW5zZW4uY26CD3d3dy5odWhh
bnNlbi5jbocEfwAAATAMBgNVHRMBAf8EAjAAMAsGA1UdDwQEAwIFoDATBgNVHSUE
DDAKBggrBgEFBQcDATANBgkqhkiG9w0BAQsFAAOCAQEAoxxc8bVgVrEqCFTFhJi0
h2JFC6BZ5IJyCegY3TJskoHO7P8mYRQ9ymfCYZtc8Itmv3yN9uE1qs8dJYHsop2k
A8ZqlgFbBR7bYiE94R/Faxtju+aMCpF9oGH7dZo9kxyIYmyb3K2/O0Q4t+DnMYYG
hCSC/ipShrDbPs2YwFZlIpHPDGM/dG9p4nLsSzDWI64yeg2brgEUuc2K3vF8BmvF
9TJ1MCtVIjEMauD3KRfGUxDIlNFjU/Emqg6ZgTQfb1WhwuieBVyehtMK6B9DYi/W
IuBYYNarh3qrM37K81qCKqndf8WboUZFTzOnYAFkv5Zs0kGEuBhGDXt3WsgOPaIm
Xg==
-----END CERTIFICATE-----`;

  const input = document.getElementById("pem-input");
  const parseBtn = document.getElementById("parse-btn");
  const sampleBtn = document.getElementById("sample-btn");
  const fileInput = document.getElementById("cert-file");
  const dropzone = document.getElementById("dropzone");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const bodyEl = document.getElementById("result-body");
  const tabsEl = document.getElementById("cert-tabs");
  const detailEl = document.getElementById("cert-detail");

  let parsedCerts = [];
  let activeIndex = 0;

  function t() {
    return window.ToolsPage.t().x509;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toISOString().replace(".000Z", "Z");
  }

  function publicKeyText(key) {
    const parts = [key.algorithm];
    if (key.bits) parts.push(`${key.bits}-bit`);
    if (key.curve) parts.push(key.curve);
    if (key.exponent) parts.push(`e=${key.exponent}`);
    return parts.join(" · ");
  }

  function extensionText(ext) {
    if (ext.type === "san") {
      return ext.value.map((item) => `${item.type}:${item.value}`).join(", ");
    }
    if (ext.type === "basicConstraints") {
      return `CA:${ext.value.ca ? "TRUE" : "FALSE"}${
        ext.value.pathLen != null ? `, pathLen=${ext.value.pathLen}` : ""
      }`;
    }
    if (Array.isArray(ext.value)) return ext.value.join(", ");
    return String(ext.value);
  }

  async function renderCert(cert) {
    const copy = t();
    const sha256 = await window.X509Parse.fingerprint(cert.der, "SHA-256");
    const sha1 = await window.X509Parse.fingerprint(cert.der, "SHA-1");
    const statusClass =
      cert.status === "valid" ? "is-valid" : cert.status === "expired" ? "is-expired" : "is-pending";
    const statusText =
      cert.status === "valid"
        ? copy.statusValid
        : cert.status === "expired"
          ? copy.statusExpired
          : copy.statusPending;
    const san = cert.san.length
      ? cert.san.map((item) => `${item.type}:${item.value}`).join(", ")
      : copy.none;

    detailEl.innerHTML = `
      <div class="status-pill ${statusClass}">${escapeHtml(statusText)}</div>
      <dl class="kv">
        <dt>${escapeHtml(copy.subject)}</dt><dd>${escapeHtml(cert.subject.text)}</dd>
        <dt>${escapeHtml(copy.issuer)}</dt><dd>${escapeHtml(cert.issuer.text)}</dd>
        <dt>${escapeHtml(copy.version)}</dt><dd>v${escapeHtml(cert.version)}</dd>
        <dt>${escapeHtml(copy.serial)}</dt><dd class="mono">${escapeHtml(cert.serial)}</dd>
        <dt>${escapeHtml(copy.notBefore)}</dt><dd>${escapeHtml(formatTime(cert.notBefore))}</dd>
        <dt>${escapeHtml(copy.notAfter)}</dt><dd>${escapeHtml(formatTime(cert.notAfter))}</dd>
        <dt>${escapeHtml(copy.sigAlg)}</dt><dd>${escapeHtml(cert.signatureAlgorithm)}</dd>
        <dt>${escapeHtml(copy.pubKey)}</dt><dd>${escapeHtml(publicKeyText(cert.publicKey))}</dd>
        <dt>${escapeHtml(copy.san)}</dt><dd>${escapeHtml(san)}</dd>
        <dt>${escapeHtml(copy.fingerprint256)}</dt><dd class="mono">${escapeHtml(sha256)}</dd>
        <dt>${escapeHtml(copy.fingerprint1)}</dt><dd class="mono">${escapeHtml(sha1)}</dd>
      </dl>
      <h3>${escapeHtml(copy.extensions)}</h3>
      <ul class="ext-list">
        ${cert.extensions
          .map(
            (ext) => `<li><strong>${escapeHtml(ext.name)}</strong>${
              ext.critical ? ` · ${escapeHtml(copy.critical)}` : ""
            }<div class="mono">${escapeHtml(extensionText(ext))}</div></li>`
          )
          .join("")}
      </ul>
    `;
  }

  function renderTabs() {
    const copy = t();
    tabsEl.innerHTML = "";
    if (parsedCerts.length < 2) return;
    parsedCerts.forEach((_, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${copy.chain} ${index + 1}`;
      btn.classList.toggle("is-active", index === activeIndex);
      btn.addEventListener("click", () => {
        activeIndex = index;
        renderTabs();
        renderCert(parsedCerts[activeIndex]);
      });
      tabsEl.appendChild(btn);
    });
  }

  async function showResults(certs) {
    parsedCerts = certs;
    activeIndex = 0;
    emptyEl.hidden = true;
    errorEl.hidden = true;
    bodyEl.hidden = false;
    renderTabs();
    await renderCert(parsedCerts[0]);
  }

  function errorText(error) {
    const copy = t();
    if (error?.code === "EMPTY") return copy.errorEmpty;
    if (error?.code === "NOT_CERT" || error?.code === "NO_PEM") return copy.errorNotCert;
    if (error?.code === "INVALID_DER" || error?.code === "UNRECOGNIZED") return copy.errorInvalid;
    return copy.error;
  }

  function showError(error) {
    parsedCerts = [];
    emptyEl.hidden = true;
    bodyEl.hidden = true;
    errorEl.hidden = false;
    errorEl.textContent = typeof error === "string" ? error : errorText(error);
  }

  async function parseCurrent() {
    try {
      const certs = window.X509Parse.parseCertificates(input.value);
      await showResults(certs);
    } catch (error) {
      showError(error);
    }
  }

  async function readFile(file) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    try {
      const certs = window.X509Parse.parseCertificates(bytes);
      const asText = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      if (/-----BEGIN /.test(asText)) input.value = asText;
      else input.value = `[${file.name}] ${bytes.length} bytes DER`;
      await showResults(certs);
    } catch (error) {
      showError(error);
    }
  }

  parseBtn.addEventListener("click", parseCurrent);
  sampleBtn.addEventListener("click", () => {
    input.value = SAMPLE;
    parseCurrent();
  });
  document.getElementById("cert-open").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files[0]) readFile(fileInput.files[0]);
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
    if (file) readFile(file);
  });

  document.addEventListener("tools:lang", () => {
    if (parsedCerts.length) {
      renderTabs();
      renderCert(parsedCerts[activeIndex]);
    } else if (!errorEl.hidden) {
      errorEl.textContent = t().errorNotCert;
    }
  });
})();
