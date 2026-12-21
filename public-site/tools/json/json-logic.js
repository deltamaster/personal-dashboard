(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JsonToolLogic = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function fail(code, message) {
    const error = new Error(message);
    error.code = code;
    throw error;
  }

  function parseJson(text) {
    const raw = String(text ?? "");
    if (!raw.trim()) fail("EMPTY", "JSON input is empty");
    try {
      return JSON.parse(raw);
    } catch (error) {
      const wrapped = new Error(error.message);
      wrapped.code = "INVALID";
      throw wrapped;
    }
  }

  function formatJson(text, indent) {
    return JSON.stringify(parseJson(text), null, indent == null ? 2 : indent);
  }

  function minifyJson(text) {
    return JSON.stringify(parseJson(text));
  }

  function tokenize(source) {
    const tokens = [];
    let i = 0;
    const input = String(source || "").trim();
    if (!input) fail("EMPTY_FILTER", "jq filter is empty");
    while (i < input.length) {
      const ch = input[i];
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      if (ch === "." && input[i + 1] === "[" ) {
        tokens.push({ type: "dot" });
        i += 1;
        continue;
      }
      if (ch === ".") {
        if (input[i + 1] === "[") {
          tokens.push({ type: "dot" });
          i += 1;
          continue;
        }
        let j = i + 1;
        if (j < input.length && /[A-Za-z_]/.test(input[j])) {
          j += 1;
          while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j += 1;
          tokens.push({ type: "field", value: input.slice(i + 1, j) });
          i = j;
          continue;
        }
        tokens.push({ type: "dot" });
        i += 1;
        continue;
      }
      if ("[](){},|:".includes(ch)) {
        tokens.push({ type: ch });
        i += 1;
        continue;
      }
      if (ch === "=" && input[i + 1] === "=") {
        tokens.push({ type: "==" });
        i += 2;
        continue;
      }
      if (ch === "!" && input[i + 1] === "=") {
        tokens.push({ type: "!=" });
        i += 2;
        continue;
      }
      if (ch === "<" && input[i + 1] === "=") {
        tokens.push({ type: "<=" });
        i += 2;
        continue;
      }
      if (ch === ">" && input[i + 1] === "=") {
        tokens.push({ type: ">=" });
        i += 2;
        continue;
      }
      if (ch === "<" || ch === ">") {
        tokens.push({ type: ch });
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        let value = "";
        while (j < input.length && input[j] !== quote) {
          if (input[j] === "\\" && j + 1 < input.length) {
            value += input[j + 1];
            j += 2;
          } else {
            value += input[j];
            j += 1;
          }
        }
        if (input[j] !== quote) fail("INVALID_FILTER", "Unclosed string in jq filter");
        tokens.push({ type: "string", value });
        i = j + 1;
        continue;
      }
      if (/[0-9-]/.test(ch) && (ch !== "-" || /[0-9]/.test(input[i + 1] || ""))) {
        let j = i + 1;
        while (j < input.length && /[0-9.]/.test(input[j])) j += 1;
        tokens.push({ type: "number", value: Number(input.slice(i, j)) });
        i = j;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        let j = i + 1;
        while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j += 1;
        const word = input.slice(i, j);
        tokens.push({ type: "ident", value: word });
        i = j;
        continue;
      }
      fail("INVALID_FILTER", `Unexpected character ${ch} in jq filter`);
    }
    tokens.push({ type: "eof" });
    return tokens;
  }

  function parseFilter(source) {
    const tokens = tokenize(source);
    let index = 0;
    const peek = () => tokens[index];
    const eat = (type) => {
      const token = tokens[index];
      if (type && token.type !== type) fail("INVALID_FILTER", `Expected ${type} in jq filter`);
      index += 1;
      return token;
    };

    function parsePipe() {
      let node = parseComma();
      while (peek().type === "|") {
        eat("|");
        node = { type: "pipe", left: node, right: parseComma() };
      }
      return node;
    }

    function parseComma() {
      let node = parseOr();
      while (peek().type === ",") {
        eat(",");
        node = { type: "comma", left: node, right: parseOr() };
      }
      return node;
    }

    function parseOr() {
      let node = parseAnd();
      while (peek().type === "ident" && peek().value === "or") {
        eat("ident");
        node = { type: "or", left: node, right: parseAnd() };
      }
      return node;
    }

    function parseAnd() {
      let node = parseCmp();
      while (peek().type === "ident" && peek().value === "and") {
        eat("ident");
        node = { type: "and", left: node, right: parseCmp() };
      }
      return node;
    }

    function parseCmp() {
      let node = parseUnary();
      if (["==", "!=", "<", ">", "<=", ">="].includes(peek().type)) {
        const op = eat().type;
        node = { type: "cmp", op, left: node, right: parseUnary() };
      }
      return node;
    }

    function parseUnary() {
      if (peek().type === "ident" && peek().value === "not") {
        eat("ident");
        return { type: "not", value: parseUnary() };
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (true) {
        if (peek().type === "field") {
          node = { type: "field", base: node, name: eat("field").value };
          continue;
        }
        if (peek().type === "[") {
          eat("[");
          if (peek().type === "]") {
            eat("]");
            node = { type: "iterate", base: node };
          } else {
            const indexNode = parsePipe();
            eat("]");
            node = { type: "index", base: node, index: indexNode };
          }
          continue;
        }
        break;
      }
      return node;
    }

    function parsePrimary() {
      const token = peek();
      if (token.type === "dot") {
        eat("dot");
        return { type: "identity" };
      }
      if (token.type === "field") {
        eat("field");
        return { type: "field", base: { type: "identity" }, name: token.value };
      }
      if (token.type === "string") {
        eat("string");
        return { type: "literal", value: token.value };
      }
      if (token.type === "number") {
        eat("number");
        return { type: "literal", value: token.value };
      }
      if (token.type === "ident") {
        const name = eat("ident").value;
        if (name === "true") return { type: "literal", value: true };
        if (name === "false") return { type: "literal", value: false };
        if (name === "null") return { type: "literal", value: null };
        if (peek().type === "(") {
          eat("(");
          const args = [];
          if (peek().type !== ")") {
            args.push(parsePipe());
            while (peek().type === ";") {
              eat(";");
              args.push(parsePipe());
            }
          }
          eat(")");
          return { type: "call", name, args };
        }
        return { type: "call", name, args: [] };
      }
      if (token.type === "(") {
        eat("(");
        const inner = parsePipe();
        eat(")");
        return inner;
      }
      if (token.type === "[") {
        eat("[");
        const inner = peek().type === "]" ? { type: "literal", value: [] } : parsePipe();
        eat("]");
        return { type: "collect", value: inner };
      }
      fail("INVALID_FILTER", "Could not parse jq filter");
    }

    const ast = parsePipe();
    if (peek().type !== "eof") fail("INVALID_FILTER", "Unexpected trailing jq syntax");
    return ast;
  }

  function truthy(value) {
    return !(value === false || value == null);
  }

  function compare(op, left, right) {
    if (op === "==") return left === right || JSON.stringify(left) === JSON.stringify(right);
    if (op === "!=") return !(left === right || JSON.stringify(left) === JSON.stringify(right));
    if (op === "<") return left < right;
    if (op === ">") return left > right;
    if (op === "<=") return left <= right;
    if (op === ">=") return left >= right;
    return false;
  }

  function getIndex(value, index) {
    if (Array.isArray(value) && typeof index === "number") return index in value ? value[index] : null;
    if (value && typeof value === "object") return index in value ? value[index] : null;
    return null;
  }

  function evalNode(node, inputs) {
    if (node.type === "pipe") {
      return evalNode(node.right, evalNode(node.left, inputs));
    }
    if (node.type === "comma") {
      return evalNode(node.left, inputs).concat(evalNode(node.right, inputs));
    }
    const out = [];
    for (const input of inputs) {
      out.push(...evalOne(node, input));
    }
    return out;
  }

  function evalOne(node, input) {
    if (node.type === "identity") return [input];
    if (node.type === "literal") return [node.value];
    if (node.type === "field") {
      return evalNode(node.base, [input]).map((value) =>
        value && typeof value === "object" && node.name in value ? value[node.name] : null
      );
    }
    if (node.type === "index") {
      const bases = evalNode(node.base, [input]);
      const indexes = evalNode(node.index, [input]);
      const values = [];
      for (const base of bases) {
        for (const index of indexes) values.push(getIndex(base, index));
      }
      return values;
    }
    if (node.type === "iterate") {
      const values = [];
      for (const base of evalNode(node.base, [input])) {
        if (Array.isArray(base)) values.push(...base);
        else if (base && typeof base === "object") values.push(...Object.values(base));
        else fail("INVALID_FILTER", "Cannot iterate a non-array value");
      }
      return values;
    }
    if (node.type === "collect") {
      if (Array.isArray(node.value.value) && node.value.type === "literal") return [[]];
      return [evalNode(node.value, [input])];
    }
    if (node.type === "not") return [!truthy(evalNode(node.value, [input])[0])];
    if (node.type === "and") {
      return [truthy(evalNode(node.left, [input])[0]) && truthy(evalNode(node.right, [input])[0])];
    }
    if (node.type === "or") {
      return [truthy(evalNode(node.left, [input])[0]) || truthy(evalNode(node.right, [input])[0])];
    }
    if (node.type === "cmp") {
      return [compare(node.op, evalNode(node.left, [input])[0], evalNode(node.right, [input])[0])];
    }
    if (node.type === "call") return callBuiltin(node, input);
    fail("INVALID_FILTER", "Unsupported jq expression");
  }

  function callBuiltin(node, input) {
    const name = node.name;
    if (name === "select") {
      return truthy(evalNode(node.args[0], [input])[0]) ? [input] : [];
    }
    if (name === "map") {
      if (!Array.isArray(input)) fail("INVALID_FILTER", "map expects an array");
      return [input.flatMap((item) => evalNode(node.args[0], [item]))];
    }
    if (name === "keys") {
      if (Array.isArray(input)) return [input.map((_, index) => index)];
      if (input && typeof input === "object") return [Object.keys(input).sort()];
      fail("INVALID_FILTER", "keys expects an object or array");
    }
    if (name === "length") {
      if (input == null) return [0];
      if (typeof input === "string" || Array.isArray(input)) return [input.length];
      if (typeof input === "object") return [Object.keys(input).length];
      if (typeof input === "number") return [Math.abs(input)];
      return [0];
    }
    if (name === "type") {
      if (input === null) return ["null"];
      if (Array.isArray(input)) return ["array"];
      return [typeof input];
    }
    if (name === "has") {
      const key = evalNode(node.args[0], [input])[0];
      if (Array.isArray(input)) return [Number.isInteger(key) && key >= 0 && key < input.length];
      return [Boolean(input && typeof input === "object" && Object.prototype.hasOwnProperty.call(input, key))];
    }
    if (name === "add") {
      if (!Array.isArray(input) || !input.length) return [null];
      return [input.reduce((sum, item) => sum + item)];
    }
    if (name === "first") return [Array.isArray(input) ? input[0] : input];
    if (name === "last") return [Array.isArray(input) ? input[input.length - 1] : input];
    if (name === "reverse") {
      if (typeof input === "string") return [input.split("").reverse().join("")];
      if (Array.isArray(input)) return [input.slice().reverse()];
      fail("INVALID_FILTER", "reverse expects an array or string");
    }
    if (name === "sort") {
      if (!Array.isArray(input)) fail("INVALID_FILTER", "sort expects an array");
      return [input.slice().sort((a, b) => (a > b ? 1 : a < b ? -1 : 0))];
    }
    if (name === "unique") {
      if (!Array.isArray(input)) fail("INVALID_FILTER", "unique expects an array");
      const seen = new Set();
      return [input.filter((item) => {
        const key = JSON.stringify(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })];
    }
    if (name === "flatten") {
      if (!Array.isArray(input)) fail("INVALID_FILTER", "flatten expects an array");
      return [input.flat(Infinity)];
    }
    if (name === "tostring") return [typeof input === "string" ? input : JSON.stringify(input)];
    if (name === "tonumber") {
      const value = Number(input);
      if (!Number.isFinite(value)) fail("INVALID_FILTER", "tonumber failed");
      return [value];
    }
    if (name === "ascii_downcase") return [String(input).toLowerCase()];
    if (name === "ascii_upcase") return [String(input).toUpperCase()];
    if (name === "split") {
      const sep = evalNode(node.args[0], [input])[0];
      return [String(input).split(String(sep))];
    }
    if (name === "join") {
      const sep = evalNode(node.args[0], [input])[0];
      if (!Array.isArray(input)) fail("INVALID_FILTER", "join expects an array");
      return [input.join(String(sep))];
    }
    if (name === "contains") {
      const other = evalNode(node.args[0], [input])[0];
      if (typeof input === "string") return [String(input).includes(String(other))];
      if (Array.isArray(input) && Array.isArray(other)) {
        return [other.every((item) => input.some((candidate) => JSON.stringify(candidate) === JSON.stringify(item)))];
      }
      return [JSON.stringify(input) === JSON.stringify(other)];
    }
    fail("INVALID_FILTER", `Unknown jq function ${name}`);
  }

  function runJq(text, filter) {
    const value = parseJson(text);
    const ast = parseFilter(filter || ".");
    return evalNode(ast, [value]);
  }

  function formatJqResult(values) {
    const normalized = values.map((value) => (value === undefined ? null : value));
    if (normalized.length === 1) return JSON.stringify(normalized[0], null, 2);
    return normalized.map((value) => JSON.stringify(value, null, 2)).join("\n");
  }

  return {
    parseJson,
    formatJson,
    minifyJson,
    runJq,
    formatJqResult,
  };
});
