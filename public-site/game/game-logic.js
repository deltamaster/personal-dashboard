(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GameLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SCHEMA_VERSION = 1;
  const SAVE_KEY = "huhansen.game.architectureEvolve";
  const TICKS = 36;
  const DEFAULT_SEED = 20261224;

  const LOCKED = ["visitor", "ddns", "publicIp", "portMap", "oldPc"];
  const PLACEABLE = ["firewall", "https", "backup", "ups", "ddnsGuard"];

  const TRAFFIC_EDGES = [
    ["visitor", "ddns"],
    ["ddns", "publicIp"],
    ["publicIp", "portMap"],
    ["portMap", "firewall"],
    ["portMap", "https"],
    ["portMap", "oldPc"],
    ["firewall", "https"],
    ["firewall", "oldPc"],
    ["https", "oldPc"],
  ];

  const DEPEND_EDGES = [
    ["oldPc", "backup"],
    ["oldPc", "ups"],
    ["ddns", "ddnsGuard"],
  ];

  function edgeKey(from, to) {
    return from + "->" + to;
  }

  function hasEdge(list, from, to) {
    return list.some((edge) => edge.from === from && edge.to === to);
  }

  function mulberry32(seed) {
    let t = seed >>> 0;
    return function rng() {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function defaultState() {
    return {
      schemaVersion: SCHEMA_VERSION,
      placed: [],
      connections: autoConnections([]),
      selectedId: "oldPc",
    };
  }

  function presentIds(placed) {
    return LOCKED.concat(placed.filter((id) => PLACEABLE.includes(id)));
  }

  function autoConnections(placed) {
    const has = (id) => placed.includes(id);
    const connections = [
      { from: "visitor", to: "ddns", kind: "traffic" },
      { from: "ddns", to: "publicIp", kind: "traffic" },
      { from: "publicIp", to: "portMap", kind: "traffic" },
    ];
    let hop = "portMap";
    if (has("firewall")) {
      connections.push({ from: hop, to: "firewall", kind: "traffic" });
      hop = "firewall";
    }
    if (has("https")) {
      connections.push({ from: hop, to: "https", kind: "traffic" });
      hop = "https";
    }
    connections.push({ from: hop, to: "oldPc", kind: "traffic" });
    if (has("backup")) connections.push({ from: "oldPc", to: "backup", kind: "depend" });
    if (has("ups")) connections.push({ from: "oldPc", to: "ups", kind: "depend" });
    if (has("ddnsGuard")) connections.push({ from: "ddns", to: "ddnsGuard", kind: "depend" });
    return connections;
  }

  function placeComponent(state, id) {
    if (!PLACEABLE.includes(id) || state.placed.includes(id)) return state;
    const placed = state.placed.concat([id]);
    return {
      ...state,
      placed,
      connections: autoConnections(placed),
      selectedId: id,
    };
  }

  function removeComponent(state, id) {
    if (!PLACEABLE.includes(id)) return state;
    const placed = state.placed.filter((item) => item !== id);
    return {
      ...state,
      placed,
      connections: autoConnections(placed),
      selectedId: state.selectedId === id ? "oldPc" : state.selectedId,
    };
  }

  function whyIllegal(state, from, to, t) {
    const present = presentIds(state.placed);
    if (from === to) return t("why.same");
    if (!present.includes(from) || !present.includes(to)) return t("why.missing");
    if (hasEdge(state.connections, from, to) || hasEdge(state.connections, to, from)) {
      return t("why.duplicate");
    }
    if ((from === "ddns" || to === "ddns") && (from === "oldPc" || to === "oldPc")) {
      return t("why.dnsDirectPc");
    }
    if ((from === "visitor" || to === "visitor") && (from === "oldPc" || to === "oldPc")) {
      return t("why.visitorLan");
    }
    if (from === "backup" || to === "backup") {
      if (from === "oldPc" || to === "oldPc") return null;
      return t("why.backupNotOrigin");
    }
    if ((from === "publicIp" || to === "publicIp") && (from === "oldPc" || to === "oldPc")) {
      return t("why.needPortMap");
    }
    if ((from === "https" || to === "https") && (from === "ddns" || to === "ddns" || from === "visitor" || to === "visitor")) {
      return t("why.httpsOnDns");
    }
    if ((from === "firewall" || to === "firewall") && (from === "ddns" || to === "ddns" || from === "visitor" || to === "visitor")) {
      return t("why.firewallDns");
    }
    if (from === "ups" || to === "ups") {
      if (from === "oldPc" || to === "oldPc") return null;
      return t("why.upsTraffic");
    }
    if (from === "oldPc" && (to === "visitor" || to === "publicIp" || to === "ddns")) {
      return t("why.reverse");
    }
    const trafficOk = TRAFFIC_EDGES.some((pair) => pair[0] === from && pair[1] === to);
    const dependOk = DEPEND_EDGES.some(
      (pair) => (pair[0] === from && pair[1] === to) || (pair[0] === to && pair[1] === from)
    );
    if (trafficOk || dependOk) return null;
    return t("why.generic");
  }

  function tryConnect(state, from, to, t) {
    const reason = whyIllegal(state, from, to, t);
    if (reason) return { ok: false, reason, state };
    const trafficOk = TRAFFIC_EDGES.some((pair) => pair[0] === from && pair[1] === to);
    const kind = trafficOk ? "traffic" : "depend";
    return {
      ok: true,
      reason: null,
      state: {
        ...state,
        connections: state.connections.concat([{ from, to, kind }]),
      },
    };
  }

  function neighbors(connections, id, kind) {
    return connections
      .filter((edge) => edge.kind === kind && edge.from === id)
      .map((edge) => edge.to);
  }

  function trafficPaths(connections) {
    const paths = [];
    function walk(node, path, seen) {
      if (node === "oldPc") {
        paths.push(path.concat([node]));
        return;
      }
      neighbors(connections, node, "traffic").forEach((next) => {
        if (seen.has(next)) return;
        const nextSeen = new Set(seen);
        nextSeen.add(next);
        walk(next, path.concat([node]), nextSeen);
      });
    }
    walk("visitor", [], new Set(["visitor"]));
    return paths;
  }

  function pathReachesPc(connections) {
    return trafficPaths(connections).length > 0;
  }

  function pathHas(path, id) {
    return path.includes(id);
  }

  function inspectModel(state) {
    const paths = trafficPaths(state.connections);
    const reaches = paths.length > 0;
    const firewalled = reaches && paths.every((path) => pathHas(path, "firewall"));
    const httpsOn = reaches && paths.every((path) => pathHas(path, "https"));
    return {
      reaches,
      firewalled,
      httpsOn,
      backup: state.placed.includes("backup"),
      ups: state.placed.includes("ups"),
      ddnsGuard: state.placed.includes("ddnsGuard"),
      paths,
    };
  }

  function chooseIncident(model, requested) {
    if (requested && requested !== "auto") return requested;
    if (!model.firewalled) return "scan";
    if (!model.backup) return "disk";
    if (!model.ups) return "power";
    if (!model.ddnsGuard) return "dns";
    return "power";
  }

  function simulate(state, options) {
    const opts = options || {};
    const seed = opts.seed == null ? DEFAULT_SEED : opts.seed;
    const rng = mulberry32(seed);
    const model = inspectModel(state);
    const incident = chooseIncident(model, opts.incident || "auto");
    const frames = [];
    let ok = 0;
    let fail = 0;
    let compromised = false;
    let diskDead = false;
    let restored = false;
    let dnsBroken = false;
    let powerDown = false;
    const timeline = [];

    function note(tick, text) {
      timeline.push({ tick, text });
    }

    note(0, "开始短运行：访客按域名访问客厅博客。");

    for (let tick = 1; tick <= TICKS; tick += 1) {
      const events = [];
      if (incident === "scan" && tick === 8) {
        events.push("scan");
        note(tick, "公网上出现针对家庭宽带常见端口的扫描。");
      }
      if (incident === "disk" && tick === 16) {
        events.push("disk");
        note(tick, "客厅电脑的系统盘开始读失败。");
      }
      if (incident === "power" && tick === 18) {
        events.push("power-start");
        note(tick, "家里跳闸，客厅断电。");
      }
      if (incident === "power" && tick === 24) {
        events.push("power-end");
        note(tick, "电力恢复。");
      }
      if (incident === "dns" && tick === 12) {
        events.push("dns");
        note(tick, "宽带重拨，公网 IP 变了，或域名记录失效。");
      }

      if (events.includes("scan")) {
        if (!model.reaches) {
          note(tick, "扫描打到了暴露的地址，但访客路径本来就不通。");
        } else if (model.firewalled) {
          note(tick, "防火墙丢掉了扫描包，网站端口以外的探测没有进入电脑。");
        } else {
          compromised = true;
          note(tick, "没有防火墙，扫描找到了映射出去的服务，电脑被写入了陌生页面。");
        }
      }

      if (events.includes("disk")) {
        diskDead = true;
        if (model.backup) {
          note(tick, "磁盘损坏。备份还在，开始把博客文件拷回电脑。");
        } else {
          note(tick, "磁盘损坏。没有备份，静态文件一起消失。");
        }
      }

      if (diskDead && model.backup && tick === 20) {
        diskDead = false;
        restored = true;
        note(tick, "从备份恢复完成，博客重新可读。");
      }

      if (events.includes("power-start")) {
        if (model.ups) {
          note(tick, "UPS 接住了这次短暂停电，电脑和路由器没有掉线。");
        } else {
          powerDown = true;
          note(tick, "没有备用电源，电脑和路由器一起停机。");
        }
      }
      if (events.includes("power-end")) powerDown = false;

      if (events.includes("dns")) {
        if (model.ddnsGuard) {
          note(tick, "DDNS 自动更新把域名改到了新的公网 IP。");
        } else {
          dnsBroken = true;
          note(tick, "DDNS 没有跟上。域名仍指向旧地址，访客解析失败。");
        }
      }

      const arrivals = 2 + (rng() > 0.65 ? 1 : 0);
      let tickOk = 0;
      let tickFail = 0;
      const packets = [];

      for (let i = 0; i < arrivals; i += 1) {
        const blocked =
          !model.reaches || compromised || diskDead || powerDown || dnsBroken;
        if (blocked) {
          tickFail += 1;
          packets.push({ kind: "fail", path: model.paths[0] || ["visitor", "ddns"] });
        } else {
          tickOk += 1;
          packets.push({ kind: "ok", path: model.paths[0] });
        }
      }

      ok += tickOk;
      fail += tickFail;
      frames.push({
        tick,
        ok: tickOk,
        fail: tickFail,
        packets,
        flags: {
          compromised,
          diskDead,
          restored,
          dnsBroken,
          powerDown,
          scan: events.includes("scan"),
        },
      });
    }

    const total = ok + fail;
    const availability = total ? ok / total : 0;
    const passed =
      model.reaches &&
      model.backup &&
      model.firewalled &&
      availability >= 0.9 &&
      !compromised &&
      !(incident === "disk" && !restored) &&
      !dnsBroken;

    let grade = "fail";
    if (passed) grade = "pass";
    else if (model.reaches && availability >= 0.45) grade = "barely";

    const postmortem = buildPostmortem({
      incident,
      model,
      availability,
      compromised,
      restored,
      dnsBroken,
      grade,
    });

    return {
      seed,
      incident,
      ticks: TICKS,
      ok,
      fail,
      total,
      availability,
      grade,
      model,
      frames,
      timeline,
      postmortem,
      security: securityScore(model, compromised),
    };
  }

  function securityScore(model, compromised) {
    let score = 28;
    if (model.firewalled) score += 32;
    if (model.httpsOn) score += 22;
    if (model.backup) score += 10;
    if (compromised) score = Math.min(score, 24);
    return Math.max(0, Math.min(100, score));
  }

  function buildPostmortem(ctx) {
    const { incident, model, availability, compromised, restored, dnsBroken, grade } = ctx;
    const pct = Math.round(availability * 100) + "%";
    if (grade === "pass") {
      return {
        title: "这次短运行站住了",
        cause: "访客路径完整，扫描被防火墙挡住，备份可以恢复，这一次注入的故障没有把网站长期打死。",
        impact: "可用性 " + pct + "。单点仍在：还是只有这一台客厅电脑。",
        next: "Level 0 的目标已经达到。下一关才会把电脑搬离客厅，那不在这次试玩范围里。",
        lesson: "能跑只说明此刻是通的。备份和暴露面，要在事故之前就放进图里。",
      };
    }
    if (!model.reaches) {
      return {
        title: "访客到不了客厅电脑",
        cause: "当前连线没有形成「访客 → 域名 → 公网 IP → 端口映射 → 电脑」的通路。",
        impact: "可用性 " + pct + "。博客即使在家里能打开，公网上也打不开。",
        next: "恢复默认通路，或把缺的那一跳接回去。DNS 不能直接连电脑。",
        lesson: "对外服务先要有一条说得清的入口路径。",
      };
    }
    if (incident === "scan" || compromised) {
      return {
        title: "扫描打穿了客厅网站",
        cause: model.firewalled
          ? "路径上仍有绕过防火墙的连线，扫描还是碰到了电脑。"
          : "端口映射把服务直接暴露在公网 IP 上，没有防火墙丢弃探测。",
        impact: "电脑被写入陌生页面后，后续访客请求失败。可用性 " + pct + "。",
        next: "放入防火墙，并确认端口映射之后的流量都经过它。HTTPS 可以后加，它不代替防火墙。",
        lesson: "能打开不等于能对外。暴露面本身就是代价。",
      };
    }
    if (incident === "disk") {
      return {
        title: restored ? "硬盘坏过，但备份救回来了" : "硬盘坏了，博客一起没了",
        cause: restored
          ? "单盘故障发生了。因为有备份，文件被拷回，但中间有一段不可用。"
          : "静态文件只放在这一块系统盘上，损坏后没有第二份。",
        impact: "可用性 " + pct + (restored ? "。恢复窗口里访客看到失败。" : "。事故之后请求一直失败。"),
        next: restored
          ? "备份让这次可以恢复。若还要提高可用性，再补防火墙和 UPS。"
          : "放入「站点备份」，再跑一次硬盘故障，确认能恢复。",
        lesson: "备份的意义是你真的能恢复，不是目录里有一个备份图标。",
      };
    }
    if (incident === "power") {
      return {
        title: model.ups ? "短暂停电被 UPS 接住" : "家里断电，网站一起熄灯",
        cause: model.ups
          ? "UPS 撑过了短故障，但若还缺备份或防火墙，过关条件仍不够。"
          : "电脑和路由器都靠家里的市电。停电期间没有第二条路。",
        impact: "可用性 " + pct + "。",
        next: model.ups ? "补上备份和防火墙，再跑一次。" : "放入 UPS，看短暂停电时网站是否还在。",
        lesson: "单点不只是电脑本身，供电也是单点。",
      };
    }
    return {
      title: dnsBroken ? "名字找不到家了" : "解析恢复了，其他缺口还在",
      cause: dnsBroken
        ? "公网 IP 变了或记录失效，DDNS 没有自动改回去。"
        : "DDNS 自动更新跟上了地址变化。",
      impact: "可用性 " + pct + "。解析失败时，后面的电脑不会收到请求。",
      next: dnsBroken ? "放入「DDNS 自动更新」，再注入一次 DNS 故障。" : "继续补齐防火墙和备份。",
      lesson: "访客先问域名。名字错了，后面的架构都不会被访问到。",
    };
  }

  function serialize(state) {
    return {
      schemaVersion: SCHEMA_VERSION,
      placed: state.placed.slice(),
      connections: state.connections.map((edge) => ({
        from: edge.from,
        to: edge.to,
        kind: edge.kind,
      })),
      selectedId: state.selectedId || "oldPc",
    };
  }

  function deserialize(raw) {
    if (!raw || raw.schemaVersion !== SCHEMA_VERSION) return defaultState();
    const placed = Array.isArray(raw.placed)
      ? raw.placed.filter((id) => PLACEABLE.includes(id))
      : [];
    const connections = Array.isArray(raw.connections)
      ? raw.connections.filter(
          (edge) => edge && typeof edge.from === "string" && typeof edge.to === "string"
        )
      : autoConnections(placed);
    return {
      schemaVersion: SCHEMA_VERSION,
      placed,
      connections: connections.length ? connections : autoConnections(placed),
      selectedId: raw.selectedId || "oldPc",
    };
  }

  function loadSave(storage) {
    if (!storage) return { state: defaultState(), persisted: false, reason: "memory" };
    try {
      const text = storage.getItem(SAVE_KEY);
      if (!text) return { state: defaultState(), persisted: true };
      return { state: deserialize(JSON.parse(text)), persisted: true };
    } catch (err) {
      return { state: defaultState(), persisted: false, reason: "memory" };
    }
  }

  function writeSave(storage, state) {
    if (!storage) return false;
    try {
      storage.setItem(SAVE_KEY, JSON.stringify(serialize(state)));
      return true;
    } catch (err) {
      return false;
    }
  }

  const MODEL_ASSUMPTIONS = [
    "一次短运行 = 36 个时段。每时段 2～3 个访客请求，用固定种子，同样的架构会得到同样的结果。",
    "旧电脑每个时段都能答完这些请求；这里不模拟 CPU 排队，只看通路、故障和恢复。",
    "没有防火墙时，一次扫描就会让电脑失陷，之后的请求全部失败。防火墙必须出现在每一条通往电脑的流量路径上。",
    "HTTPS 只提高安全分，不阻挡扫描，也不修复磁盘。",
    "硬盘损坏：无备份则此后全部失败；有备份则 4 个时段后恢复。",
    "断电持续 6 个时段。有 UPS 则这次短暂停电不中断服务。",
    "DNS 故障：无 DDNS 自动更新则此后解析失败；有则当次更新成功。",
    "过关：路径可达、有备份、流量都经过防火墙、可用性 ≥ 90%，且没有失陷、没有不可恢复的磁盘损坏、DNS 未持续失败。",
    "成本、人力和多机冗余不属于 Level 0。家里仍然只有一台电脑。",
  ];

  return {
    SCHEMA_VERSION,
    SAVE_KEY,
    TICKS,
    DEFAULT_SEED,
    LOCKED,
    PLACEABLE,
    TRAFFIC_EDGES,
    defaultState,
    autoConnections,
    placeComponent,
    removeComponent,
    whyIllegal,
    tryConnect,
    trafficPaths,
    pathReachesPc,
    inspectModel,
    chooseIncident,
    simulate,
    serialize,
    deserialize,
    loadSave,
    writeSave,
    presentIds,
    MODEL_ASSUMPTIONS,
  };
});
