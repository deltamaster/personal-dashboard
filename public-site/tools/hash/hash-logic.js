(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.HashToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ALGORITHMS = [
    { id: "md5", label: "MD5" },
    { id: "sha1", label: "SHA-1" },
    { id: "sha256", label: "SHA-256" },
    { id: "sha384", label: "SHA-384" },
    { id: "sha512", label: "SHA-512" },
  ];

  function bytesToHex(bytes) {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function md5Bytes(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const originalLen = bytes.length;
    const bitLen = originalLen * 8;
    const paddedLen = (((originalLen + 8) >> 6) + 1) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[originalLen] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, bitLen >>> 0, true);
    view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000), true);

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;

    const K = new Uint32Array(64);
    for (let i = 0; i < 64; i += 1) {
      K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32);
    }
    const S = [
      7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14,
      20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10,
      15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
    ];

    function rotl(value, bits) {
      return (value << bits) | (value >>> (32 - bits));
    }

    for (let offset = 0; offset < paddedLen; offset += 64) {
      const M = new Uint32Array(16);
      for (let i = 0; i < 16; i += 1) M[i] = view.getUint32(offset + i * 4, true);
      let A = a0;
      let B = b0;
      let C = c0;
      let D = d0;
      for (let i = 0; i < 64; i += 1) {
        let F;
        let g;
        if (i < 16) {
          F = (B & C) | (~B & D);
          g = i;
        } else if (i < 32) {
          F = (D & B) | (~D & C);
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          F = B ^ C ^ D;
          g = (3 * i + 5) % 16;
        } else {
          F = C ^ (B | ~D);
          g = (7 * i) % 16;
        }
        F = (F + A + K[i] + M[g]) >>> 0;
        A = D;
        D = C;
        C = B;
        B = (B + rotl(F, S[i])) >>> 0;
      }
      a0 = (a0 + A) >>> 0;
      b0 = (b0 + B) >>> 0;
      c0 = (c0 + C) >>> 0;
      d0 = (d0 + D) >>> 0;
    }

    const out = new Uint8Array(16);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, a0, true);
    outView.setUint32(4, b0, true);
    outView.setUint32(8, c0, true);
    outView.setUint32(12, d0, true);
    return out;
  }

  function md5Hex(bytes) {
    return bytesToHex(md5Bytes(bytes));
  }

  async function shaHex(bytes, algorithm) {
    if (typeof crypto === "undefined" || !crypto.subtle) {
      const error = new Error("SubtleCrypto is unavailable");
      error.code = "UNAVAILABLE";
      throw error;
    }
    const digest = await crypto.subtle.digest(algorithm, bytes);
    return bytesToHex(new Uint8Array(digest));
  }

  async function hashAll(bytes) {
    const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const [sha1, sha256, sha384, sha512] = await Promise.all([
      shaHex(input, "SHA-1"),
      shaHex(input, "SHA-256"),
      shaHex(input, "SHA-384"),
      shaHex(input, "SHA-512"),
    ]);
    return {
      md5: md5Hex(input),
      sha1,
      sha256,
      sha384,
      sha512,
    };
  }

  function textBytes(text) {
    return new TextEncoder().encode(String(text ?? ""));
  }

  return {
    ALGORITHMS,
    md5Hex,
    shaHex,
    hashAll,
    textBytes,
    bytesToHex,
  };
});
