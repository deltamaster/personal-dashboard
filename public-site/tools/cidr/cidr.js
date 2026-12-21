(function () {
  const addressEl = document.getElementById("cidr-address");
  const prefixEl = document.getElementById("cidr-prefix");
  const errorEl = document.getElementById("cidr-error");
  const bodyEl = document.getElementById("subnet-body");
  let rows = [];

  function t() {
    return window.ToolsPage.t().cidr;
  }

  function showError(error) {
    errorEl.hidden = false;
    errorEl.textContent = error?.code === "EMPTY" ? t().errorEmpty : t().errorInvalid;
  }

  function render() {
    const copy = t();
    bodyEl.innerHTML = rows
      .map((row, index) => {
        const canDivide = row.prefix < 32;
        const canJoin = window.CidrToolLogic.canJoin(row, rows[index + 1]);
        return `<tr>
          <td class="mono">${row.cidr}</td>
          <td class="mono">${row.mask}</td>
          <td class="mono">${row.range}</td>
          <td class="mono">${row.usable}</td>
          <td>${row.hosts}</td>
          <td>${canDivide ? `<button type="button" data-divide="${index}">${copy.divide}</button>` : "—"}</td>
          <td>${canJoin ? `<button type="button" data-join="${index}">${copy.join}</button>` : ""}</td>
        </tr>`;
      })
      .join("");
  }

  function update() {
    try {
      const prefix = Number(prefixEl.value);
      rows = [window.CidrToolLogic.subnetRow(`${addressEl.value.trim()}/${prefix}`)];
      addressEl.value = rows[0].cidr.split("/")[0];
      errorEl.hidden = true;
      render();
    } catch (error) {
      showError(error);
    }
  }

  document.getElementById("update-btn").addEventListener("click", update);
  document.getElementById("reset-btn").addEventListener("click", () => {
    addressEl.value = "192.168.0.0";
    prefixEl.value = "16";
    update();
  });
  bodyEl.addEventListener("click", (event) => {
    const divide = event.target.closest("[data-divide]");
    const join = event.target.closest("[data-join]");
    try {
      if (divide) rows = window.CidrToolLogic.divideAt(rows, Number(divide.dataset.divide));
      if (join) rows = window.CidrToolLogic.joinAt(rows, Number(join.dataset.join));
      errorEl.hidden = true;
      render();
    } catch (error) {
      showError(error);
    }
  });
  document.addEventListener("tools:lang", render);
  update();
})();
