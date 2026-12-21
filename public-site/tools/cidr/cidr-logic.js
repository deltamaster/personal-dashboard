(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CidrToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function parseIpv4(text) {
    const parts = String(text).trim().split(".");
    if (parts.length !== 4) fail("INVALID", "Invalid IPv4 address");
    const octets = parts.map((part) => {
      if (!/^\d+$/.test(part)) fail("INVALID", "Invalid IPv4 address");
      const value = Number(part);
      if (value < 0 || value > 255) fail("INVALID", "Invalid IPv4 address");
      return value;
    });
    return ((octets[0] << 24) >>> 0) + (octets[1] << 16) + (octets[2] << 8) + octets[3];
  }

  function formatIpv4(value) {
    const n = value >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }

  function parseCidr(raw) {
    const text = String(raw ?? "").trim();
    if (!text) fail("EMPTY", "CIDR input is empty");
    const [ipText, prefixText] = text.split("/");
    if (prefixText == null) fail("INVALID", "CIDR must include a prefix length");
    const prefix = Number(prefixText);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) fail("INVALID", "Prefix must be 0-32");
    const ip = parseIpv4(ipText);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const network = (ip & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const size = 2 ** (32 - prefix);
    return {
      input: text,
      cidr: `${formatIpv4(network)}/${prefix}`,
      prefix,
      mask: formatIpv4(mask),
      wildcard: formatIpv4((~mask) >>> 0),
      network: formatIpv4(network),
      broadcast: formatIpv4(broadcast),
      firstHost: prefix >= 31 ? formatIpv4(network) : formatIpv4(network + 1),
      lastHost: prefix >= 31 ? formatIpv4(broadcast) : formatIpv4(broadcast - 1),
      size,
      hosts: prefix >= 31 ? size : Math.max(0, size - 2),
      networkInt: network,
      broadcastInt: broadcast,
    };
  }

  function splitCidr(raw, newPrefix) {
    const base = parseCidr(raw);
    const prefix = Number(newPrefix);
    if (!Number.isInteger(prefix) || prefix < base.prefix || prefix > 32) {
      fail("INVALID", "Split prefix must be between the current prefix and 32");
    }
    const count = 2 ** (prefix - base.prefix);
    if (count > 4096) fail("INVALID", "Split would produce more than 4096 subnets");
    const step = 2 ** (32 - prefix);
    const out = [];
    for (let i = 0; i < count; i += 1) {
      out.push(`${formatIpv4(base.networkInt + i * step)}/${prefix}`);
    }
    return out;
  }

  function mergeCidrs(raw) {
    const lines = String(raw ?? "")
      .split(/[\s,]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!lines.length) fail("EMPTY", "CIDR input is empty");
    let ranges = lines
      .map((line) => parseCidr(line.includes("/") ? line : `${line}/32`))
      .map((item) => ({ start: item.networkInt, end: item.broadcastInt }))
      .sort((a, b) => a.start - b.start || a.end - b.end);

    const merged = [];
    for (const range of ranges) {
      const last = merged[merged.length - 1];
      if (last && range.start <= last.end + 1) last.end = Math.max(last.end, range.end);
      else merged.push({ ...range });
    }

    const cidrs = [];
    for (const range of merged) {
      let start = range.start;
      while (start <= range.end) {
        let prefix = 32;
        while (prefix > 0) {
          const size = 2 ** (32 - (prefix - 1));
          if (start % size !== 0 || start + size - 1 > range.end) break;
          prefix -= 1;
        }
        cidrs.push(`${formatIpv4(start)}/${prefix}`);
        start += 2 ** (32 - prefix);
      }
    }
    return cidrs;
  }

  function subnetRow(raw) {
    const info = parseCidr(raw);
    return {
      cidr: info.cidr,
      prefix: info.prefix,
      mask: info.mask,
      range: `${info.network} - ${info.broadcast}`,
      usable: `${info.firstHost} - ${info.lastHost}`,
      hosts: info.hosts,
      networkInt: info.networkInt,
    };
  }

  function divideAt(rows, index) {
    const current = rows[index];
    if (!current) fail("INVALID", "Subnet row is missing");
    if (current.prefix >= 32) fail("INVALID", "A /32 subnet cannot be divided");
    const next = current.prefix + 1;
    const halves = splitCidr(current.cidr, next).map((cidr) => subnetRow(cidr));
    return rows.slice(0, index).concat(halves, rows.slice(index + 1));
  }

  function canJoin(left, right) {
    if (!left || !right || left.prefix !== right.prefix || left.prefix === 0) return false;
    const parentPrefix = left.prefix - 1;
    const parent = parseCidr(`${left.cidr.split("/")[0]}/${parentPrefix}`);
    return parent.networkInt === left.networkInt && right.networkInt === left.networkInt + 2 ** (32 - left.prefix);
  }

  function joinAt(rows, index) {
    const left = rows[index];
    const right = rows[index + 1];
    if (!canJoin(left, right)) fail("INVALID", "These subnets cannot be joined");
    const parent = subnetRow(`${left.cidr.split("/")[0]}/${left.prefix - 1}`);
    return rows.slice(0, index).concat([parent], rows.slice(index + 2));
  }

  return {
    parseCidr,
    splitCidr,
    mergeCidrs,
    formatIpv4,
    parseIpv4,
    subnetRow,
    divideAt,
    canJoin,
    joinAt,
  };
});
