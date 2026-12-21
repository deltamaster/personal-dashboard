(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.QrToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  // Byte-mode capacities for ECC M, versions 1-10.
  const VERSIONS = [
    null,
    { version: 1, size: 21, data: 16, ecc: 10, blocks: 1 },
    { version: 2, size: 25, data: 28, ecc: 16, blocks: 1 },
    { version: 3, size: 29, data: 44, ecc: 26, blocks: 1 },
    { version: 4, size: 33, data: 64, ecc: 18, blocks: 2 },
    { version: 5, size: 37, data: 86, ecc: 24, blocks: 2 },
    { version: 6, size: 41, data: 108, ecc: 16, blocks: 4 },
    { version: 7, size: 45, data: 124, ecc: 18, blocks: 4 },
    { version: 8, size: 49, data: 154, ecc: 22, blocks: 4 },
    { version: 9, size: 53, data: 182, ecc: 22, blocks: 5 },
    { version: 10, size: 57, data: 216, ecc: 26, blocks: 5 },
  ];

  const ALIGN = {
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (!a || !b) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i += 1) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, eccLen) {
    const gen = rsGenerator(eccLen);
    const ecc = new Array(eccLen).fill(0);
    for (const byte of data) {
      const factor = byte ^ ecc[0];
      ecc.shift();
      ecc.push(0);
      for (let i = 0; i < eccLen; i += 1) ecc[i] ^= gfMul(gen[i + 1], factor);
    }
    return ecc;
  }

  function chooseVersion(byteLength) {
    for (let version = 1; version <= 10; version += 1) {
      const info = VERSIONS[version];
      const headerBits = 4 + (version < 10 ? 8 : 16);
      const needed = Math.ceil((headerBits + byteLength * 8 + 4) / 8);
      if (needed <= info.data) return info;
    }
    fail("TOO_LONG", "Text is too long for this QR generator");
  }

  function encodeData(bytes, info) {
    const bits = [];
    const push = (value, length) => {
      for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
    };
    push(0b0100, 4);
    push(bytes.length, info.version < 10 ? 8 : 16);
    for (const byte of bytes) push(byte, 8);
    const capacity = info.data * 8;
    for (let i = 0; i < 4 && bits.length < capacity; i += 1) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      data.push(bits.slice(i, i + 8).reduce((sum, bit) => (sum << 1) | bit, 0));
    }
    const pads = [0xec, 0x11];
    let padIndex = 0;
    while (data.length < info.data) {
      data.push(pads[padIndex % 2]);
      padIndex += 1;
    }
    return data;
  }

  function interleave(data, info) {
    const shortLen = Math.floor(info.data / info.blocks);
    const longBlocks = info.data % info.blocks;
    const shortBlocks = info.blocks - longBlocks;
    const eccLen = info.ecc;
    const blocks = [];
    let offset = 0;
    for (let i = 0; i < info.blocks; i += 1) {
      const len = i < shortBlocks ? shortLen : shortLen + 1;
      const block = data.slice(offset, offset + len);
      offset += len;
      blocks.push({ data: block, ecc: rsEncode(block, eccLen) });
    }
    const out = [];
    const maxData = Math.max(...blocks.map((block) => block.data.length));
    for (let i = 0; i < maxData; i += 1) {
      for (const block of blocks) if (i < block.data.length) out.push(block.data[i]);
    }
    for (let i = 0; i < eccLen; i += 1) {
      for (const block of blocks) out.push(block.ecc[i]);
    }
    return out;
  }

  function makeMatrix(size) {
    return Array.from({ length: size }, () => Array(size).fill(null));
  }

  function placeFinder(matrix, row, col) {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || cc < 0 || rr >= matrix.length || cc >= matrix.length) continue;
        const on =
          r >= 0 &&
          r <= 6 &&
          c >= 0 &&
          c <= 6 &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        matrix[rr][cc] = on ? 1 : 0;
      }
    }
  }

  function placeAlign(matrix, version) {
    const centers = ALIGN[version];
    if (!centers) return;
    for (const row of centers) {
      for (const col of centers) {
        if (matrix[row][col] != null) continue;
        for (let r = -2; r <= 2; r += 1) {
          for (let c = -2; c <= 2; c += 1) {
            matrix[row + r][col + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1 ? 1 : 0;
          }
        }
      }
    }
  }

  function placeTiming(matrix) {
    for (let i = 8; i < matrix.length - 8; i += 1) {
      if (matrix[6][i] == null) matrix[6][i] = i % 2 === 0 ? 1 : 0;
      if (matrix[i][6] == null) matrix[i][6] = i % 2 === 0 ? 1 : 0;
    }
  }

  const VERSION_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3,
  };

  function reserveFormat(matrix, version) {
    const size = matrix.length;
    for (let i = 0; i < 9; i += 1) {
      if (matrix[8][i] == null) matrix[8][i] = 0;
      if (matrix[i][8] == null) matrix[i][8] = 0;
    }
    for (let i = 0; i < 8; i += 1) {
      if (matrix[8][size - 1 - i] == null) matrix[8][size - 1 - i] = 0;
      if (matrix[size - 1 - i][8] == null) matrix[size - 1 - i][8] = 0;
    }
    matrix[size - 8][8] = 1;
    if (version >= 7) {
      for (let i = 0; i < 18; i += 1) {
        const a = Math.floor(i / 3);
        const b = (i % 3) + size - 11;
        matrix[a][b] = 0;
        matrix[b][a] = 0;
      }
    }
  }

  function placeVersion(matrix, version) {
    const bits = VERSION_BITS[version];
    if (!bits) return;
    const size = matrix.length;
    for (let i = 0; i < 18; i += 1) {
      const bit = (bits >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = (i % 3) + size - 11;
      matrix[a][b] = bit;
      matrix[b][a] = bit;
    }
  }

  function maskBit(mask, row, col) {
    switch (mask) {
      case 0:
        return (row + col) % 2 === 0;
      case 1:
        return row % 2 === 0;
      case 2:
        return col % 3 === 0;
      case 3:
        return (row + col) % 3 === 0;
      case 4:
        return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
      case 5:
        return ((row * col) % 2) + ((row * col) % 3) === 0;
      case 6:
        return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
      default:
        return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    }
  }

  function placeData(matrix, codewords, mask) {
    const size = matrix.length;
    const bits = [];
    for (const byte of codewords) {
      for (let i = 7; i >= 0; i -= 1) bits.push((byte >>> i) & 1);
    }
    let bitIndex = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col -= 1;
      for (let i = 0; i < size; i += 1) {
        const row = upward ? size - 1 - i : i;
        for (const c of [col, col - 1]) {
          if (matrix[row][c] != null) continue;
          let bit = bitIndex < bits.length ? bits[bitIndex] : 0;
          bitIndex += 1;
          if (maskBit(mask, row, c)) bit ^= 1;
          matrix[row][c] = bit;
        }
      }
      upward = !upward;
    }
  }

  function formatBits(mask) {
    const data = (0b00 << 3) | mask; // ECC M
    let bits = data << 10;
    const gen = 0b10100110111;
    for (let i = 14; i >= 10; i -= 1) {
      if ((bits >>> i) & 1) bits ^= gen << (i - 10);
    }
    return ((data << 10) | bits) ^ 0b101010000010010;
  }

  function placeFormat(matrix, mask) {
    const bits = formatBits(mask);
    const size = matrix.length;
    const positions = [];
    for (let i = 0; i <= 5; i += 1) positions.push([8, i]);
    positions.push([8, 7], [8, 8], [7, 8]);
    for (let i = 5; i >= 0; i -= 1) positions.push([i, 8]);
    for (let i = 0; i < 15; i += 1) {
      const bit = (bits >>> (14 - i)) & 1;
      matrix[positions[i][0]][positions[i][1]] = bit;
    }
    for (let i = 0; i < 8; i += 1) matrix[size - 1 - i][8] = (bits >>> (14 - i)) & 1;
    for (let i = 0; i < 7; i += 1) matrix[8][size - 7 + i] = (bits >>> (6 - i)) & 1;
  }

  function cloneMatrix(matrix) {
    return matrix.map((row) => row.slice());
  }

  function penalty(matrix) {
    const size = matrix.length;
    let score = 0;
    for (let r = 0; r < size; r += 1) {
      let run = 1;
      for (let c = 1; c < size; c += 1) {
        if (matrix[r][c] === matrix[r][c - 1]) run += 1;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      if (run >= 5) score += run - 2;
    }
    for (let c = 0; c < size; c += 1) {
      let run = 1;
      for (let r = 1; r < size; r += 1) {
        if (matrix[r][c] === matrix[r - 1][c]) run += 1;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      if (run >= 5) score += run - 2;
    }
    for (let r = 0; r < size - 1; r += 1) {
      for (let c = 0; c < size - 1; c += 1) {
        const v = matrix[r][c];
        if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) score += 3;
      }
    }
    let dark = 0;
    for (const row of matrix) for (const cell of row) dark += cell;
    score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
    return score;
  }

  function buildMatrix(text) {
    const raw = String(text ?? "");
    if (!raw) fail("EMPTY", "QR input is empty");
    const bytes = Array.from(new TextEncoder().encode(raw));
    const info = chooseVersion(bytes.length);
    const data = encodeData(bytes, info);
    const codewords = interleave(data, info);
    const reserved = makeMatrix(info.size);
    placeFinder(reserved, 0, 0);
    placeFinder(reserved, 0, info.size - 7);
    placeFinder(reserved, info.size - 7, 0);
    placeAlign(reserved, info.version);
    placeTiming(reserved);
    reserveFormat(reserved, info.version);

    let best = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask += 1) {
      const matrix = cloneMatrix(reserved);
      placeData(matrix, codewords, mask);
      placeFormat(matrix, mask);
      placeVersion(matrix, info.version);
      const score = penalty(matrix);
      if (score < bestScore) {
        bestScore = score;
        best = { matrix, mask, version: info.version, size: info.size };
      }
    }
    return best;
  }

  function drawQr(canvas, text, scale) {
    const built = buildMatrix(text);
    const quiet = 4;
    const moduleSize = scale || 8;
    const dim = (built.size + quiet * 2) * moduleSize;
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = "#050508";
    for (let r = 0; r < built.size; r += 1) {
      for (let c = 0; c < built.size; c += 1) {
        if (built.matrix[r][c]) {
          ctx.fillRect((c + quiet) * moduleSize, (r + quiet) * moduleSize, moduleSize, moduleSize);
        }
      }
    }
    return built;
  }

  return {
    buildMatrix,
    drawQr,
  };
});
