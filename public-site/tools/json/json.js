(function () {
  const SAMPLE = '{\n  "users": [\n    { "id": 1, "name": "Ada" },\n    { "id": 2, "name": "Bob" }\n  ]\n}';
  const input = document.getElementById("json-input");
  const filter = document.getElementById("jq-filter");
  const output = document.getElementById("json-output");
  const emptyEl = document.getElementById("result-empty");
  const errorEl = document.getElementById("result-error");
  const okEl = document.getElementById("result-ok");
  const bodyEl = document.getElementById("result-body");
  const copyBtn = document.getElementById("copy-btn");
  let lastAction = "";
  let lastError = null;

  function t() {
    return window.ToolsPage.t().json;
  }

  function showOutput(text) {
    emptyEl.hidden = true;
    errorEl.hidden = true;
    okEl.hidden = true;
    bodyEl.hidden = false;
    output.value = text;
  }

  function showError(error) {
    emptyEl.hidden = true;
    bodyEl.hidden = true;
    okEl.hidden = true;
    errorEl.hidden = false;
    const copy = t();
    if (error?.code === "EMPTY") errorEl.textContent = copy.errorEmpty;
    else if (error?.code === "INVALID_FILTER" || error?.code === "EMPTY_FILTER") errorEl.textContent = copy.errorFilter;
    else errorEl.textContent = copy.errorInvalid;
    lastError = error;
  }

  function run(action) {
    lastAction = action;
    lastError = null;
    try {
      if (action === "format") showOutput(window.JsonToolLogic.formatJson(input.value));
      else if (action === "minify") showOutput(window.JsonToolLogic.minifyJson(input.value));
      else if (action === "validate") {
        window.JsonToolLogic.parseJson(input.value);
        emptyEl.hidden = true;
        bodyEl.hidden = true;
        errorEl.hidden = true;
        okEl.hidden = false;
        okEl.textContent = t().valid;
      } else {
        const values = window.JsonToolLogic.runJq(input.value, filter.value);
        showOutput(window.JsonToolLogic.formatJqResult(values));
      }
    } catch (error) {
      showError(error);
    }
  }

  document.getElementById("format-btn").addEventListener("click", () => run("format"));
  document.getElementById("minify-btn").addEventListener("click", () => run("minify"));
  document.getElementById("validate-btn").addEventListener("click", () => run("validate"));
  document.getElementById("jq-btn").addEventListener("click", () => run("jq"));
  document.getElementById("sample-btn").addEventListener("click", () => {
    input.value = SAMPLE;
    filter.value = ".users | map(.name)";
    run("jq");
  });
  document.getElementById("clear-btn").addEventListener("click", () => {
    input.value = "";
    output.value = "";
    lastAction = "";
    lastError = null;
    emptyEl.hidden = false;
    errorEl.hidden = true;
    okEl.hidden = true;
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
    copyBtn.textContent = t().copy;
    if (lastError) showError(lastError);
    else if (lastAction) run(lastAction);
  });
})();
