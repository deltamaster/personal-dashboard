(function () {
  const addressEl = document.getElementById("cidr-address");
  const prefixEl = document.getElementById("cidr-prefix");
  const errorEl = document.getElementById("cidr-error");
  const bodyEl = document.getElementById("subnet-body");
  const cardsEl = document.getElementById("subnet-cards");
  let rows = [];
  let lastError = null;

  function t() {
    return window.ToolsPage.t().cidr;
  }

  function showError(error) {
    lastError = error;
    errorEl.hidden = false;
    errorEl.textContent = error?.code === "EMPTY" ? t().errorEmpty : t().errorInvalid;
  }

  function wrapBreaks(value) {
    return String(value).replace(
      /(\d+\.\d+\.\d+\.\d+(?:\/\d+)?)/g,
      '<span class="ip">$1</span>'
    );
  }

  function cardHtml(row, index, copy) {
    const canDivide = row.prefix < 32;
    return `<article class="subnet-card">
      <p class="mono subnet-card-title">${wrapBreaks(row.cidr)}</p>
      <dl>
        <dt>${copy.colMask}</dt><dd class="mono">${wrapBreaks(row.mask)}</dd>
        <dt>${copy.colRange}</dt><dd class="mono">${wrapBreaks(row.range)}</dd>
        <dt>${copy.colUsable}</dt><dd class="mono">${wrapBreaks(row.usable)}</dd>
        <dt>${copy.colHosts}</dt><dd>${row.hosts}</dd>
      </dl>
      ${canDivide ? `<button type="button" data-divide="${index}">${copy.divide}</button>` : ""}
    </article>`;
  }

  function render() {
    const copy = t();
    let skipJoin = false;
    bodyEl.innerHTML = rows
      .map((row, index) => {
        const canDivide = row.prefix < 32;
        const canJoin = window.CidrToolLogic.canJoin(row, rows[index + 1]);
        let joinCell = "";
        if (skipJoin) {
          skipJoin = false;
        } else if (canJoin) {
          joinCell = `<td class="join-cell" rowspan="2"><button type="button" data-join="${index}">${copy.join}</button></td>`;
          skipJoin = true;
        } else {
          joinCell = `<td class="join-cell"></td>`;
        }
        return `<tr>
          <td class="mono">${wrapBreaks(row.cidr)}</td>
          <td class="mono">${wrapBreaks(row.mask)}</td>
          <td class="mono">${wrapBreaks(row.range)}</td>
          <td class="mono">${wrapBreaks(row.usable)}</td>
          <td>${row.hosts}</td>
          <td>${canDivide ? `<button type="button" data-divide="${index}">${copy.divide}</button>` : "—"}</td>
          ${joinCell}
        </tr>`;
      })
      .join("");
    cardsEl.innerHTML = rows
      .map((row, index) => {
        const card = cardHtml(row, index, copy);
        if (!window.CidrToolLogic.canJoin(row, rows[index + 1])) return card;
        return `${card}<div class="subnet-join"><button type="button" data-join="${index}">${copy.join}</button></div>`;
      })
      .join("");
  }

  function update() {
    try {
      const prefix = Number(prefixEl.value);
      rows = [window.CidrToolLogic.subnetRow(`${addressEl.value.trim()}/${prefix}`)];
      addressEl.value = rows[0].cidr.split("/")[0];
      lastError = null;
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
  function onAction(event) {
    const divide = event.target.closest("[data-divide]");
    const join = event.target.closest("[data-join]");
    try {
      if (divide) rows = window.CidrToolLogic.divideAt(rows, Number(divide.dataset.divide));
      if (join) rows = window.CidrToolLogic.joinAt(rows, Number(join.dataset.join));
      lastError = null;
      errorEl.hidden = true;
      render();
    } catch (error) {
      showError(error);
    }
  }
  bodyEl.addEventListener("click", onAction);
  cardsEl.addEventListener("click", onAction);
  [addressEl, prefixEl].forEach((el) => {
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter") update();
    });
  });
  document.addEventListener("tools:lang", () => {
    if (lastError) showError(lastError);
    render();
  });
  update();
})();
