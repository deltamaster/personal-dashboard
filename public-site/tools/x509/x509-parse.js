(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.X509Parse = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const OID = {
    "1.2.840.113549.1.1.1": "rsaEncryption",
    "1.2.840.113549.1.1.5": "sha1WithRSAEncryption",
    "1.2.840.113549.1.1.11": "sha256WithRSAEncryption",
    "1.2.840.113549.1.1.12": "sha384WithRSAEncryption",
    "1.2.840.113549.1.1.13": "sha512WithRSAEncryption",
    "1.2.840.10045.2.1": "ecPublicKey",
    "1.2.840.10045.4.3.2": "ecdsa-with-SHA256",
    "1.2.840.10045.4.3.3": "ecdsa-with-SHA384",
    "1.2.840.10045.4.3.4": "ecdsa-with-SHA512",
    "1.2.840.10045.3.1.7": "prime256v1",
    "1.3.132.0.34": "secp384r1",
    "1.3.132.0.35": "secp521r1",
    "1.3.101.112": "Ed25519",
    "2.5.4.3": "CN",
    "2.5.4.4": "SN",
    "2.5.4.5": "serialNumber",
    "2.5.4.6": "C",
    "2.5.4.7": "L",
    "2.5.4.8": "ST",
    "2.5.4.9": "STREET",
    "2.5.4.10": "O",
    "2.5.4.11": "OU",
    "2.5.4.12": "T",
    "2.5.4.42": "GN",
    "2.5.4.43": "I",
    "1.2.840.113549.1.9.1": "emailAddress",
    "0.9.2342.19200300.100.1.25": "DC",
    "0.9.2342.19200300.100.1.1": "UID",
    "2.5.29.14": "subjectKeyIdentifier",
    "2.5.29.15": "keyUsage",
    "2.5.29.17": "subjectAltName",
    "2.5.29.19": "basicConstraints",
    "2.5.29.31": "cRLDistributionPoints",
    "2.5.29.32": "certificatePolicies",
    "2.5.29.35": "authorityKeyIdentifier",
    "2.5.29.37": "extKeyUsage",
    "1.3.6.1.5.5.7.1.1": "authorityInfoAccess",
    "1.3.6.1.5.5.7.3.1": "serverAuth",
    "1.3.6.1.5.5.7.3.2": "clientAuth",
    "1.3.6.1.5.5.7.3.3": "codeSigning",
    "1.3.6.1.5.5.7.3.4": "emailProtection",
    "1.3.6.1.5.5.7.3.8": "timeStamping",
    "1.3.6.1.5.5.7.3.9": "OCSPSigning",
    "1.3.6.1.5.5.7.48.1": "ocsp",
    "1.3.6.1.5.5.7.48.2": "caIssuers",
  };

  const KEY_USAGE = [
    "digitalSignature",
    "nonRepudiation",
    "keyEncipherment",
    "dataEncipherment",
    "keyAgreement",
    "keyCertSign",
    "cRLSign",
    "encipherOnly",
    "decipherOnly",
  ];

  function oidName(oid) {
    return OID[oid] || oid;
  }

  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function toBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) {
      return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }
    fail("UNRECOGNIZED", "Expected binary certificate data");
  }

  function readLength(bytes, offset) {
    if (offset >= bytes.length) fail("INVALID_DER", "Truncated ASN.1 length");
    const first = bytes[offset];
    if (first < 0x80) return { length: first, next: offset + 1 };
    const count = first & 0x7f;
    if (count === 0) fail("INVALID_DER", "Indefinite ASN.1 length is not supported");
    if (count > 4) fail("INVALID_DER", "ASN.1 length is too large");
    if (offset + 1 + count > bytes.length) fail("INVALID_DER", "Truncated ASN.1 length");
    let length = 0;
    for (let i = 0; i < count; i++) length = (length << 8) | bytes[offset + 1 + i];
    return { length, next: offset + 1 + count };
  }

  function readTLV(bytes, offset) {
    if (offset >= bytes.length) fail("INVALID_DER", "Truncated ASN.1 tag");
    const tag = bytes[offset];
    const { length, next } = readLength(bytes, offset + 1);
    const end = next + length;
    if (end > bytes.length) fail("INVALID_DER", "Truncated ASN.1 value");
    return {
      tag,
      constructed: (tag & 0x20) !== 0,
      tagNumber: tag & 0x1f,
      tagClass: tag >> 6,
      headerEnd: next,
      start: next,
      end,
      bytes: bytes.subarray(next, end),
      raw: bytes.subarray(offset, end),
    };
  }

  function readChildren(node) {
    const children = [];
    const slice = node.bytes;
    let cursor = 0;
    while (cursor < slice.length) {
      const child = readTLV(slice, cursor);
      children.push(child);
      cursor = child.end;
    }
    return children;
  }

  function decodeOID(bytes) {
    if (!bytes.length) fail("INVALID_DER", "Empty OID");
    const parts = [Math.floor(bytes[0] / 40), bytes[0] % 40];
    let value = 0;
    for (let i = 1; i < bytes.length; i++) {
      value = (value << 7) | (bytes[i] & 0x7f);
      if ((bytes[i] & 0x80) === 0) {
        parts.push(value);
        value = 0;
      }
    }
    return parts.join(".");
  }

  function decodeIntegerHex(bytes) {
    let start = 0;
    while (start < bytes.length - 1 && bytes[start] === 0) start++;
    return Array.from(bytes.subarray(start), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function decodeIntegerNumber(bytes) {
    if (bytes.length > 6) return decodeIntegerHex(bytes);
    let value = 0;
    for (const b of bytes) value = (value << 8) | b;
    return value;
  }

  function decodeString(node) {
    const tag = node.tagNumber;
    if (tag === 0x1e) {
      let out = "";
      for (let i = 0; i + 1 < node.bytes.length; i += 2) {
        out += String.fromCharCode((node.bytes[i] << 8) | node.bytes[i + 1]);
      }
      return out;
    }
    if (tag === 0x1c) {
      let out = "";
      for (let i = 0; i + 3 < node.bytes.length; i += 4) {
        const cp =
          (node.bytes[i] << 24) |
          (node.bytes[i + 1] << 16) |
          (node.bytes[i + 2] << 8) |
          node.bytes[i + 3];
        out += String.fromCodePoint(cp);
      }
      return out;
    }
    try {
      return new TextDecoder("utf-8", { fatal: false }).decode(node.bytes);
    } catch {
      return Array.from(node.bytes, (b) => String.fromCharCode(b)).join("");
    }
  }

  function decodeTime(node) {
    const text = decodeString(node);
    let year;
    let rest;
    if (node.tagNumber === 0x17) {
      year = Number(text.slice(0, 2));
      year += year >= 50 ? 1900 : 2000;
      rest = text.slice(2);
    } else if (node.tagNumber === 0x18) {
      year = Number(text.slice(0, 4));
      rest = text.slice(4);
    } else {
      fail("INVALID_DER", "Unsupported time encoding");
    }
    const month = rest.slice(0, 2);
    const day = rest.slice(2, 4);
    const hour = rest.slice(4, 6) || "00";
    const minute = rest.slice(6, 8) || "00";
    const second = rest.slice(8, 10) && rest[8] !== "Z" && rest[8] !== "+" && rest[8] !== "-" ? rest.slice(8, 10) : "00";
    const iso = `${String(year).padStart(4, "0")}-${month}-${day}T${hour}:${minute}:${second}Z`;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) fail("INVALID_DER", "Invalid certificate time");
    return { iso, date, text };
  }

  function decodeBitString(node) {
    if (!node.bytes.length) return { unused: 0, bytes: new Uint8Array() };
    return { unused: node.bytes[0], bytes: node.bytes.subarray(1) };
  }

  function hexColon(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(":");
  }

  function decodeName(node) {
    const rdns = [];
    for (const rdn of readChildren(node)) {
      const attrs = [];
      for (const atv of readChildren(rdn)) {
        const parts = readChildren(atv);
        if (parts.length < 2) continue;
        const oid = decodeOID(parts[0].bytes);
        attrs.push({
          oid,
          name: oidName(oid),
          value: decodeString(parts[1]),
        });
      }
      rdns.push(attrs);
    }
    const flat = rdns.flat();
    const text = rdns
      .map((attrs) => attrs.map((attr) => `${attr.name}=${attr.value}`).join("+"))
      .join(", ");
    return { rdns, attributes: flat, text };
  }

  function decodeAlgorithm(node) {
    const parts = readChildren(node);
    const oid = decodeOID(parts[0].bytes);
    return {
      oid,
      name: oidName(oid),
      parameters: parts[1] ? parts[1] : null,
    };
  }

  function decodeGeneralNames(bytes) {
    const node = readTLV(bytes, 0);
    const names = [];
    for (const child of readChildren(node)) {
      const kind = child.tagNumber;
      if (kind === 1) names.push({ type: "email", value: decodeString(child) });
      else if (kind === 2) names.push({ type: "DNS", value: decodeString(child) });
      else if (kind === 6) names.push({ type: "URI", value: decodeString(child) });
      else if (kind === 7) {
        if (child.bytes.length === 4) names.push({ type: "IP", value: Array.from(child.bytes).join(".") });
        else if (child.bytes.length === 16) {
          const parts = [];
          for (let i = 0; i < 16; i += 2) {
            parts.push(((child.bytes[i] << 8) | child.bytes[i + 1]).toString(16));
          }
          names.push({ type: "IP", value: parts.join(":") });
        } else names.push({ type: "IP", value: hexColon(child.bytes) });
      } else names.push({ type: `other(${kind})`, value: hexColon(child.bytes) });
    }
    return names;
  }

  function decodeKeyUsage(bytes) {
    const node = readTLV(bytes, 0);
    const bits = decodeBitString(node);
    const names = [];
    for (let i = 0; i < KEY_USAGE.length; i++) {
      const byte = bits.bytes[Math.floor(i / 8)] || 0;
      const mask = 0x80 >> (i % 8);
      if (byte & mask) names.push(KEY_USAGE[i]);
    }
    return names;
  }

  function decodeExtKeyUsage(bytes) {
    const node = readTLV(bytes, 0);
    return readChildren(node).map((child) => oidName(decodeOID(child.bytes)));
  }

  function decodeBasicConstraints(bytes) {
    const node = readTLV(bytes, 0);
    const parts = readChildren(node);
    let ca = false;
    let pathLen = null;
    if (parts[0] && parts[0].tagNumber === 0x01) ca = parts[0].bytes[0] !== 0;
    const pathNode = parts.find((part) => part.tagNumber === 0x02);
    if (pathNode) pathLen = decodeIntegerNumber(pathNode.bytes);
    return { ca, pathLen };
  }

  function decodeSki(bytes) {
    const node = readTLV(bytes, 0);
    return hexColon(node.bytes);
  }

  function decodeAki(bytes) {
    const node = readTLV(bytes, 0);
    const parts = readChildren(node);
    const keyId = parts.find((part) => part.tagClass === 2 && part.tagNumber === 0);
    return keyId ? hexColon(keyId.bytes) : hexColon(node.bytes);
  }

  function decodeExtensionValue(oid, valueBytes) {
    try {
      if (oid === "2.5.29.17") return { type: "san", value: decodeGeneralNames(valueBytes) };
      if (oid === "2.5.29.15") return { type: "keyUsage", value: decodeKeyUsage(valueBytes) };
      if (oid === "2.5.29.37") return { type: "extKeyUsage", value: decodeExtKeyUsage(valueBytes) };
      if (oid === "2.5.29.19") return { type: "basicConstraints", value: decodeBasicConstraints(valueBytes) };
      if (oid === "2.5.29.14") return { type: "ski", value: decodeSki(valueBytes) };
      if (oid === "2.5.29.35") return { type: "aki", value: decodeAki(valueBytes) };
    } catch {
      return { type: "raw", value: hexColon(valueBytes) };
    }
    return { type: "raw", value: hexColon(valueBytes) };
  }

  function decodePublicKey(spki) {
    const parts = readChildren(spki);
    const algorithm = decodeAlgorithm(parts[0]);
    const bitString = decodeBitString(parts[1]);
    const info = {
      algorithm: algorithm.name,
      oid: algorithm.oid,
      bits: null,
      curve: null,
      exponent: null,
    };
    if (algorithm.oid === "1.2.840.113549.1.1.1") {
      const rsa = readTLV(bitString.bytes, 0);
      const ints = readChildren(rsa);
      const modulus = ints[0].bytes;
      let start = 0;
      while (start < modulus.length - 1 && modulus[start] === 0) start++;
      info.bits = (modulus.length - start) * 8;
      info.exponent = decodeIntegerNumber(ints[1].bytes);
    } else if (algorithm.oid === "1.2.840.10045.2.1") {
      if (algorithm.parameters && algorithm.parameters.tagNumber === 0x06) {
        info.curve = oidName(decodeOID(algorithm.parameters.bytes));
      }
      info.bits = Math.max(0, (bitString.bytes.length - 1) * 4);
    } else if (algorithm.oid === "1.3.6.1.4.1.11591.15.1" || algorithm.oid === "1.3.101.112") {
      info.bits = bitString.bytes.length * 8;
    }
    return info;
  }

  function parseDerCertificate(derInput) {
    const der = toBytes(derInput);
    const cert = readTLV(der, 0);
    if (cert.tagNumber !== 0x10) fail("INVALID_DER", "Certificate is not an ASN.1 SEQUENCE");
    const certParts = readChildren(cert);
    if (certParts.length < 3) fail("INVALID_DER", "Certificate SEQUENCE is incomplete");
    const tbs = certParts[0];
    const signatureAlgorithm = decodeAlgorithm(certParts[1]);
    const signature = decodeBitString(certParts[2]);
    const tbsParts = readChildren(tbs);

    let index = 0;
    let version = 1;
    if (tbsParts[0] && tbsParts[0].tagClass === 2 && tbsParts[0].tagNumber === 0) {
      const versionNode = readChildren(tbsParts[0])[0];
      version = decodeIntegerNumber(versionNode.bytes) + 1;
      index = 1;
    }

    const serial = decodeIntegerHex(tbsParts[index++].bytes);
    const tbsSignature = decodeAlgorithm(tbsParts[index++]);
    const issuer = decodeName(tbsParts[index++]);
    const validityNode = tbsParts[index++];
    const validityParts = readChildren(validityNode);
    const notBefore = decodeTime(validityParts[0]);
    const notAfter = decodeTime(validityParts[1]);
    const subject = decodeName(tbsParts[index++]);
    const spki = tbsParts[index++];
    const publicKey = decodePublicKey(spki);

    const extensions = [];
    while (index < tbsParts.length) {
      const part = tbsParts[index++];
      if (part.tagClass === 2 && part.tagNumber === 3) {
        const extSeq = readChildren(part)[0];
        for (const extNode of readChildren(extSeq)) {
          const extParts = readChildren(extNode);
          const oid = decodeOID(extParts[0].bytes);
          let critical = false;
          let valueNode = extParts[1];
          if (extParts[1] && extParts[1].tagNumber === 0x01) {
            critical = extParts[1].bytes[0] !== 0;
            valueNode = extParts[2];
          }
          const decoded = decodeExtensionValue(oid, valueNode.bytes);
          extensions.push({
            oid,
            name: oidName(oid),
            critical,
            ...decoded,
          });
        }
      }
    }

    const san = extensions.find((ext) => ext.type === "san");
    const now = Date.now();
    let status = "valid";
    if (now < notBefore.date.getTime()) status = "notYetValid";
    else if (now > notAfter.date.getTime()) status = "expired";

    return {
      der,
      version,
      serial,
      signatureAlgorithm: signatureAlgorithm.name,
      signatureAlgorithmOid: signatureAlgorithm.oid,
      tbsSignatureAlgorithm: tbsSignature.name,
      issuer,
      subject,
      notBefore: notBefore.iso,
      notAfter: notAfter.iso,
      publicKey,
      extensions,
      san: san ? san.value : [],
      signatureHex: hexColon(signature.bytes),
      status,
    };
  }

  function decodeBase64(text) {
    const cleaned = text.replace(/[^A-Za-z0-9+/=]/g, "");
    if (!cleaned) fail("NOT_CERT", "No Base64 certificate payload found");
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(cleaned, "base64"));
    const binary = atob(cleaned);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }

  function extractPemBlocks(text) {
    const blocks = [];
    const re = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
    let match;
    while ((match = re.exec(text))) {
      blocks.push({ label: match[1].trim(), der: decodeBase64(match[2]) });
    }
    return blocks;
  }

  function looksLikePem(text) {
    return /-----BEGIN /.test(text);
  }

  function parseCertificates(input) {
    if (typeof input === "string") {
      const text = input.trim();
      if (!text) fail("EMPTY", "Empty certificate input");
      if (looksLikePem(text)) {
        const blocks = extractPemBlocks(text).filter((block) =>
          /CERTIFICATE/.test(block.label)
        );
        if (!blocks.length) fail("NO_PEM", "No CERTIFICATE PEM block found");
        return blocks.map((block) => parseDerCertificate(block.der));
      }
      if (/^[A-Za-z0-9+/=\s]+$/.test(text) && text.replace(/\s/g, "").length > 64) {
        return [parseDerCertificate(decodeBase64(text))];
      }
      fail("NOT_CERT", "Input is not a PEM or Base64 certificate");
    }
    const bytes = toBytes(input);
    if (bytes.length && bytes[0] === 0x30) return [parseDerCertificate(bytes)];
    const asText = new TextDecoder("utf-8", { fatal: false }).decode(bytes).trim();
    if (looksLikePem(asText) || /^[A-Za-z0-9+/=\s]+$/.test(asText)) return parseCertificates(asText);
    fail("UNRECOGNIZED", "Unrecognized certificate encoding");
  }

  async function fingerprint(der, algorithm) {
    const algo = algorithm || "SHA-256";
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const digest = await crypto.subtle.digest(algo, der);
      return hexColon(new Uint8Array(digest));
    }
    fail("UNRECOGNIZED", "SubtleCrypto is unavailable");
  }

  return {
    parseCertificates,
    parseDerCertificate,
    fingerprint,
    oidName,
  };
});
