const test = require("node:test");
const assert = require("node:assert/strict");
const logic = require("./game-logic");

const t = (key) => key;

test("default path reaches the living-room PC", () => {
  const state = logic.defaultState();
  assert.equal(logic.pathReachesPc(state.connections), true);
  assert.equal(logic.inspectModel(state).firewalled, false);
});

test("placing a firewall rewires traffic through it", () => {
  const state = logic.placeComponent(logic.defaultState(), "firewall");
  const model = logic.inspectModel(state);
  assert.equal(model.firewalled, true);
  assert.deepEqual(
    state.connections.filter((edge) => edge.kind === "traffic").map((edge) => edge.from + ">" + edge.to),
    ["visitor>ddns", "ddns>publicIp", "publicIp>portMap", "portMap>firewall", "firewall>oldPc"]
  );
});

test("DNS cannot connect directly to the PC", () => {
  const state = logic.defaultState();
  assert.equal(logic.whyIllegal(state, "ddns", "oldPc", t), "why.dnsDirectPc");
  const result = logic.tryConnect(state, "visitor", "backup", t);
  assert.equal(result.ok, false);
});

test("visitor cannot jump onto the LAN PC", () => {
  const state = logic.defaultState();
  assert.equal(logic.whyIllegal(state, "visitor", "oldPc", t), "why.visitorLan");
});

test("bare start fails the scan incident", () => {
  const result = logic.simulate(logic.defaultState(), { incident: "auto", seed: 1 });
  assert.equal(result.incident, "scan");
  assert.equal(result.grade, "fail");
  assert.equal(result.model.reaches, true);
  assert.ok(result.availability < 0.9);
  assert.match(result.postmortem.cause, /防火墙|扫描|暴露/);
});

test("disk without backup fails and stays failed", () => {
  const result = logic.simulate(logic.defaultState(), { incident: "disk", seed: 1 });
  assert.equal(result.incident, "disk");
  assert.ok(result.frames.slice(-1)[0].flags.diskDead);
  assert.equal(result.grade === "pass", false);
});

test("full Level 0 kit passes a short run", () => {
  let state = logic.defaultState();
  for (const id of logic.PLACEABLE) state = logic.placeComponent(state, id);
  const result = logic.simulate(state, { incident: "auto", seed: 7 });
  assert.equal(result.incident, "power");
  assert.equal(result.grade, "pass");
  assert.ok(result.availability >= 0.9);
});

test("backup restores after disk failure", () => {
  let state = logic.placeComponent(logic.defaultState(), "firewall");
  state = logic.placeComponent(state, "backup");
  const result = logic.simulate(state, { incident: "disk", seed: 3 });
  assert.equal(result.frames.some((frame) => frame.flags.restored), true);
  assert.equal(result.frames.slice(-1)[0].flags.diskDead, false);
});

test("save roundtrip keeps schemaVersion", () => {
  const memory = {
    data: {},
    getItem(key) {
      return this.data[key] || null;
    },
    setItem(key, value) {
      this.data[key] = value;
    },
  };
  let state = logic.placeComponent(logic.defaultState(), "https");
  assert.equal(logic.writeSave(memory, state), true);
  const loaded = logic.loadSave(memory);
  assert.equal(loaded.state.schemaVersion, 1);
  assert.deepEqual(loaded.state.placed, ["https"]);
});

test("blocked storage stays in memory", () => {
  const loaded = logic.loadSave(null);
  assert.equal(loaded.persisted, false);
  assert.equal(logic.writeSave(null, logic.defaultState()), false);
});
