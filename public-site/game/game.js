(function () {
  const t = window.GameStrings.t;
  const logic = window.GameLogic;
  const canvas = document.getElementById("canvas");
  const nodesEl = document.getElementById("nodes");
  const wiresEl = document.getElementById("wires");
  const packetsEl = document.getElementById("packets");
  const paletteList = document.getElementById("palette-list");
  const inspectorBody = document.getElementById("inspector-body");
  const banner = document.getElementById("banner");
  const saveNote = document.getElementById("save-note");
  const connectBtn = document.getElementById("connect-btn");
  const runBtn = document.getElementById("run-btn");
  const resetBtn = document.getElementById("reset-btn");
  const incidentEl = document.getElementById("incident");
  const runStatus = document.getElementById("run-status");
  const runLog = document.getElementById("run-log");
  const resultEl = document.getElementById("result");
  const metricsEl = document.getElementById("metrics");

  const LAYOUT = {
    visitor: { x: 3, y: 40 },
    ddns: { x: 20, y: 18 },
    publicIp: { x: 20, y: 62 },
    ddnsGuard: { x: 20, y: 3, slot: true },
    portMap: { x: 42, y: 40 },
    firewall: { x: 60, y: 18, slot: true },
    https: { x: 60, y: 62, slot: true },
    oldPc: { x: 80, y: 40 },
    backup: { x: 80, y: 76, slot: true },
    ups: { x: 60, y: 80, slot: true },
  };

  const SHORT = {
    visitor: "打开博客",
    ddns: "解析域名",
    publicIp: "家宽地址",
    portMap: "转到内网",
    oldPc: "单点 · 静态站",
    firewall: "收暴露面",
    https: "加密访问",
    backup: "可恢复副本",
    ups: "短暂停电",
    ddnsGuard: "跟上新 IP",
  };

  let storage = null;
  try {
    storage = window.localStorage;
    storage.getItem(logic.SAVE_KEY);
  } catch (err) {
    storage = null;
  }

  const loaded = logic.loadSave(storage);
  let state = loaded.state;
  let persisted = loaded.persisted && logic.writeSave(storage, state);
  let connectMode = false;
  let connectFrom = null;
  let running = false;
  let lastFlags = {};

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });

  saveNote.textContent = persisted ? t("save.ok") : t("save.memory");

  const modelList = document.getElementById("model-list");
  logic.MODEL_ASSUMPTIONS.forEach((line) => {
    const li = document.createElement("li");
    li.textContent = line;
    modelList.appendChild(li);
  });

  function persist() {
    persisted = logic.writeSave(storage, state);
    saveNote.textContent = persisted ? t("save.ok") : t("save.memory");
  }

  function showBanner(text, bad) {
    banner.hidden = !text;
    banner.textContent = text || "";
    banner.style.borderColor = bad ? "var(--magenta)" : "var(--cyan)";
  }

  function nodeCenter(id) {
    const el = nodesEl.querySelector('[data-id="' + id + '"]');
    if (!el) return null;
    return {
      x: el.offsetLeft + el.offsetWidth / 2,
      y: el.offsetTop + el.offsetHeight / 2,
    };
  }

  function renderPalette() {
    paletteList.innerHTML = "";
    logic.PLACEABLE.forEach((id) => {
      const placed = state.placed.includes(id);
      const li = document.createElement("li");
      li.className = "chip" + (placed ? " is-placed" : "");
      li.draggable = !placed;
      li.dataset.id = id;
      li.innerHTML =
        "<strong></strong><p></p><button type='button' class='btn'></button>";
      li.querySelector("strong").textContent = t("comp." + id + ".name");
      li.querySelector("p").textContent = t("comp." + id + ".role");
      const btn = li.querySelector("button");
      btn.textContent = placed ? t("palette.placed") : t("palette.place");
      btn.disabled = placed;
      btn.addEventListener("click", () => place(id));
      li.addEventListener("dragstart", (event) => {
        event.dataTransfer.setData("text/plain", id);
      });
      paletteList.appendChild(li);
    });
  }

  function renderNodes() {
    nodesEl.innerHTML = "";
    const ids = logic.LOCKED.concat(logic.PLACEABLE);
    ids.forEach((id) => {
      const placed = logic.LOCKED.includes(id) || state.placed.includes(id);
      const pos = LAYOUT[id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "node" + (placed ? "" : " slot");
      btn.style.left = pos.x + "%";
      btn.style.top = pos.y + "%";
      btn.dataset.id = id;
      btn.disabled = !placed;
      if (state.selectedId === id) btn.classList.add("is-selected");
      if (lastFlags.compromised && id === "oldPc") btn.classList.add("is-bad");
      if (lastFlags.diskDead && id === "oldPc") btn.classList.add("is-bad");
      if (lastFlags.powerDown && (id === "oldPc" || id === "portMap")) btn.classList.add("is-bad");
      if (lastFlags.dnsBroken && id === "ddns") btn.classList.add("is-bad");
      btn.innerHTML = "<strong></strong><small></small>";
      btn.querySelector("strong").textContent = t("comp." + id + ".name");
      btn.querySelector("small").textContent = placed ? SHORT[id] : t("palette.place");
      if (placed) {
        btn.addEventListener("click", () => onNodeClick(id));
      }
      nodesEl.appendChild(btn);
    });
  }

  function renderWires() {
    wiresEl.innerHTML = "";
    state.connections.forEach((edge) => {
      if (!LAYOUT[edge.from] || !LAYOUT[edge.to]) return;
      if (
        logic.PLACEABLE.includes(edge.from) &&
        !state.placed.includes(edge.from)
      )
        return;
      if (logic.PLACEABLE.includes(edge.to) && !state.placed.includes(edge.to)) return;
      const a = nodeCenter(edge.from);
      const b = nodeCenter(edge.to);
      if (!a || !b) return;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const mid = (a.x + b.x) / 2;
      path.setAttribute("d", "M " + a.x + " " + a.y + " C " + mid + " " + a.y + ", " + mid + " " + b.y + ", " + b.x + " " + b.y);
      path.setAttribute("class", "wire" + (edge.kind === "depend" ? " depend" : ""));
      wiresEl.appendChild(path);
    });
  }

  function renderInspector() {
    const id = state.selectedId;
    if (!id) {
      inspectorBody.innerHTML = "<p class='hint'>" + t("inspector.empty") + "</p>";
      return;
    }
    const links = state.connections
      .filter((edge) => edge.from === id || edge.to === id)
      .map((edge) => t("comp." + edge.from + ".name") + " → " + t("comp." + edge.to + ".name"));
    inspectorBody.innerHTML =
      "<h3></h3><dl><dt>" +
      t("inspector.role") +
      "</dt><dd class='role'></dd><dt>" +
      t("inspector.links") +
      "</dt><dd class='links'></dd><dt>" +
      t("inspector.risk") +
      "</dt><dd class='risk'></dd></dl>";
    inspectorBody.querySelector("h3").textContent = t("comp." + id + ".name");
    inspectorBody.querySelector(".role").textContent = t("comp." + id + ".role");
    inspectorBody.querySelector(".links").textContent = links.length ? links.join("；") : t("inspector.none");
    inspectorBody.querySelector(".risk").textContent = t("comp." + id + ".risk");
    if (logic.PLACEABLE.includes(id) && state.placed.includes(id)) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn";
      remove.textContent = t("inspector.remove");
      remove.addEventListener("click", () => {
        state = logic.removeComponent(state, id);
        persist();
        render();
      });
      inspectorBody.appendChild(remove);
    }
  }

  function render() {
    renderPalette();
    renderNodes();
    renderInspector();
    window.requestAnimationFrame(renderWires);
    connectBtn.classList.toggle("is-on", connectMode);
    connectBtn.textContent = connectMode ? t("canvas.connectOn") : t("canvas.connect");
  }

  function place(id) {
    if (running) return;
    state = logic.placeComponent(state, id);
    persist();
    render();
  }

  function onNodeClick(id) {
    if (connectMode) {
      if (!connectFrom) {
        connectFrom = id;
        state = { ...state, selectedId: id };
        render();
        return;
      }
      const result = logic.tryConnect(state, connectFrom, id, t);
      if (!result.ok) {
        showBanner(t("banner.illegal") + "：" + result.reason, true);
      } else {
        state = result.state;
        persist();
        showBanner(t("banner.legal"), false);
      }
      connectFrom = null;
      connectMode = false;
      render();
      return;
    }
    state = { ...state, selectedId: id };
    persist();
    render();
  }

  canvas.addEventListener("dragover", (event) => {
    event.preventDefault();
    canvas.classList.add("is-drop");
  });
  canvas.addEventListener("dragleave", () => canvas.classList.remove("is-drop"));
  canvas.addEventListener("drop", (event) => {
    event.preventDefault();
    canvas.classList.remove("is-drop");
    const id = event.dataTransfer.getData("text/plain");
    if (logic.PLACEABLE.includes(id)) place(id);
  });

  connectBtn.addEventListener("click", () => {
    connectMode = !connectMode;
    connectFrom = null;
    showBanner(connectMode ? t("canvas.connectOn") : "", false);
    render();
  });

  resetBtn.addEventListener("click", () => {
    if (running) return;
    state = logic.defaultState();
    lastFlags = {};
    persist();
    resultEl.hidden = true;
    metricsEl.hidden = true;
    runLog.innerHTML = "";
    clearPackets();
    runStatus.textContent = t("run.idle");
    showBanner("", false);
    render();
  });

  let packetGen = 0;

  function clearPackets() {
    packetGen += 1;
    packetsEl.innerHTML = "";
  }

  function animatePacket(path, kind) {
    if (!path || path.length < 2) return;
    const gen = packetGen;
    const dot = document.createElement("div");
    dot.className = "packet" + (kind === "fail" ? " fail" : "");
    packetsEl.appendChild(dot);
    const start = performance.now();
    const duration = 700;
    function frame(now) {
      if (gen !== packetGen || !dot.isConnected) return;
      const points = path.map(nodeCenter);
      if (points.some((point) => !point)) {
        requestAnimationFrame(frame);
        return;
      }
      const tnorm = Math.min(1, (now - start) / duration);
      const segs = points.length - 1;
      const scaled = tnorm * segs;
      const i = Math.min(segs - 1, Math.floor(scaled));
      const local = scaled - i;
      const a = points[i];
      const b = points[i + 1];
      if (!a || !b) {
        dot.remove();
        return;
      }
      dot.style.left = a.x + (b.x - a.x) * local - 4 + "px";
      dot.style.top = a.y + (b.y - a.y) * local - 4 + "px";
      if (tnorm < 1) requestAnimationFrame(frame);
      else dot.remove();
    }
    requestAnimationFrame(frame);
  }

  function gradeLabel(grade) {
    if (grade === "pass") return t("result.pass");
    if (grade === "barely") return t("result.barely");
    return t("result.fail");
  }

  function showResult(sim) {
    metricsEl.hidden = false;
    document.getElementById("metric-avail").textContent = Math.round(sim.availability * 100) + "%";
    document.getElementById("metric-ok").textContent = String(sim.ok);
    document.getElementById("metric-fail").textContent = String(sim.fail);
    document.getElementById("metric-sec").textContent = String(sim.security);
    resultEl.hidden = false;
    resultEl.innerHTML =
      "<p class='grade " +
      sim.grade +
      "'></p><h3></h3><p><strong></strong> <span class='cause'></span></p><p><strong></strong> <span class='impact'></span></p><p><strong></strong> <span class='next'></span></p><p><strong></strong> <span class='lesson'></span></p><p class='hint'></p>";
    resultEl.querySelector(".grade").textContent = gradeLabel(sim.grade);
    resultEl.querySelector("h3").textContent = t("result.postmortem") + " · " + sim.postmortem.title;
    const labels = resultEl.querySelectorAll("strong");
    labels[0].textContent = t("result.cause");
    labels[1].textContent = t("result.impact");
    labels[2].textContent = t("result.next");
    labels[3].textContent = t("result.lesson");
    resultEl.querySelector(".cause").textContent = sim.postmortem.cause;
    resultEl.querySelector(".impact").textContent = sim.postmortem.impact;
    resultEl.querySelector(".next").textContent = sim.postmortem.next;
    resultEl.querySelector(".lesson").textContent = sim.postmortem.lesson;
    resultEl.querySelector(".hint").textContent =
      t("incident." + sim.incident + ".name") + " · seed " + sim.seed;
  }

  runBtn.addEventListener("click", () => {
    if (running) return;
    running = true;
    lastFlags = {};
    clearPackets();
    runLog.innerHTML = "";
    resultEl.hidden = true;
    metricsEl.hidden = true;
    runStatus.textContent = t("run.running");
    const sim = logic.simulate(state, {
      incident: incidentEl.value,
      seed: logic.DEFAULT_SEED,
    });
    let index = 0;
    function step() {
      if (index >= sim.frames.length) {
        running = false;
        lastFlags = sim.frames[sim.frames.length - 1].flags;
        render();
        showResult(sim);
        runStatus.textContent = sim.postmortem.title;
        return;
      }
      const frame = sim.frames[index];
      lastFlags = frame.flags;
      frame.packets.forEach((packet) => animatePacket(packet.path, packet.kind));
      const item = sim.timeline.find((entry) => entry.tick === frame.tick);
      if (item) {
        const li = document.createElement("li");
        li.textContent = "t" + item.tick + " · " + item.text;
        runLog.appendChild(li);
        runLog.scrollTop = runLog.scrollHeight;
      }
      renderNodes();
      renderWires();
      index += 1;
      window.setTimeout(step, 160);
    }
    sim.timeline
      .filter((entry) => entry.tick === 0)
      .forEach((entry) => {
        const li = document.createElement("li");
        li.textContent = entry.text;
        runLog.appendChild(li);
      });
    step();
  });

  window.addEventListener("resize", () => renderWires());
  render();
})();
