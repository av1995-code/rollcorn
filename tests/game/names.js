// Lists the top-level names of hang-time.js (the vars and functions declared in its one IIFE) that are declared
// more than once. A second `var X` at the top of the IIFE quietly replaces the first (that is how the slots' BEAT
// once took over the field's), so this is run after every change to the game.
// Usage: node tests/game/names.js [file]   prints "no duplicates" and exits 0, or lists them and exits 1.
// (The tokenizer and scope walk are the 2026-12-02 audit's scopes.js, cut down to this one question.)
var fs = require("fs"), path = require("path");
var file = process.argv[2] || path.join(__dirname, "../../public/hang-time.js");
var src = fs.readFileSync(file, "utf8");

// ---- tokenizer: names, strings, regex literals, numbers, punctuation; comments dropped ----
var toks = [], i = 0, line = 1, n = src.length;
var KW_BEFORE_RE = { "return": 1, "typeof": 1, "case": 1, "do": 1, "else": 1, "in": 1, "of": 1, "new": 1, "delete": 1, "void": 1, "throw": 1, "instanceof": 1 };
function regexAllowed() {
  var p = toks.length ? toks[toks.length - 1] : null;
  if (!p) return true;
  if (p.t === "punc") return !/^[\)\]\}]$/.test(p.v);
  if (p.t === "name") return !!KW_BEFORE_RE[p.v];
  return false;
}
while (i < n) {
  var c = src[i];
  if (c === "\n") { line++; i++; continue; }
  if (/\s/.test(c)) { i++; continue; }
  if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
  if (c === "/" && src[i + 1] === "*") { i += 2; while (i < n && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") line++; i++; } i += 2; continue; }
  if (c === '"' || c === "'") {
    var q = c, s = i; i++;
    while (i < n && src[i] !== q) { if (src[i] === "\\") i++; i++; }
    i++; toks.push({ t: "str", v: src.slice(s, i), line: line }); continue;
  }
  if (c === "/" && regexAllowed()) {
    var s2 = i, inClass = false; i++;
    while (i < n) {
      if (src[i] === "\\") { i += 2; continue; }
      if (src[i] === "[") inClass = true;
      else if (src[i] === "]") inClass = false;
      else if (src[i] === "/" && !inClass) break;
      i++;
    }
    i++; while (/[a-z]/i.test(src[i])) i++;
    toks.push({ t: "re", v: src.slice(s2, i), line: line }); continue;
  }
  if (/[A-Za-z_$]/.test(c)) { var s3 = i; while (i < n && /[A-Za-z0-9_$]/.test(src[i])) i++; toks.push({ t: "name", v: src.slice(s3, i), line: line }); continue; }
  if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1]))) { var s4 = i; while (i < n && /[0-9a-fA-FxXeE.]/.test(src[i])) { if ((src[i] === "e" || src[i] === "E") && (src[i + 1] === "-" || src[i + 1] === "+")) i++; i++; } toks.push({ t: "num", v: src.slice(s4, i), line: line }); continue; }
  toks.push({ t: "punc", v: c, line: line }); i++;
}

// ---- scopes: each function is a scope; var and function declarations belong to the function they are in ----
var scopes = [{ name: "(global)", decls: {} }];
var stack = [{ kind: "fn", scope: scopes[0] }];
var pendingFn = null;
function curScope() { for (var k = stack.length - 1; k >= 0; k--) if (stack[k].kind === "fn") return stack[k].scope; }
function declare(sc, name, kind, ln) { (sc.decls[name] = sc.decls[name] || []).push(kind + "@" + ln); }
for (var k = 0; k < toks.length; k++) {
  var tk = toks[k];
  if (tk.t === "name" && tk.v === "function") {
    var nameTok = toks[k + 1], fname = nameTok && nameTok.t === "name" ? nameTok.v : null, prev = toks[k - 1];
    var sc = { name: fname || "(anon@" + tk.line + ")", decls: {} };
    scopes.push(sc);
    if (fname && (!prev || (prev.t === "punc" && /^[;{}]$/.test(prev.v)))) declare(curScope(), fname, "function", tk.line);   // a declaration, at the start of a statement
    var p = k + (fname ? 2 : 1);
    if (toks[p].v !== "(") throw new Error("expected ( at line " + toks[p].line);
    p++;
    while (toks[p].v !== ")") { if (toks[p].t === "name") declare(sc, toks[p].v, "param", toks[p].line); p++; }
    k = p;
    pendingFn = sc;
    continue;
  }
  if (tk.t === "punc" && tk.v === "{") { if (pendingFn) { stack.push({ kind: "fn", scope: pendingFn }); pendingFn = null; } else stack.push({ kind: "block" }); continue; }
  if (tk.t === "punc" && tk.v === "}") { stack.pop(); continue; }
  if (tk.t === "name" && tk.v === "var") {
    var sc2 = curScope(), d = 0, expectName = true;
    for (var m = k + 1; m < toks.length; m++) {
      var t2 = toks[m];
      if (expectName && t2.t === "name") { declare(sc2, t2.v, "var", t2.line); expectName = false; continue; }
      if (t2.t === "punc" && /^[\(\[\{]$/.test(t2.v)) { d++; continue; }
      if (t2.t === "punc" && /^[\)\]\}]$/.test(t2.v)) { if (d === 0) break; d--; continue; }
      if (d === 0 && t2.t === "punc" && t2.v === ",") { expectName = true; continue; }
      if (d === 0 && t2.t === "punc" && t2.v === ";") break;
      if (d === 0 && t2.t === "name" && (t2.v === "in" || t2.v === "of")) break;
    }
    continue;
  }
}
if (stack.length !== 1) { console.error("unbalanced braces (depth " + stack.length + "): cannot read " + file); process.exit(2); }

var top = scopes[1];                                   // the IIFE: the first function in the file
var names = Object.keys(top.decls).sort(), twice = names.filter(function (nm) { return top.decls[nm].length > 1; });
if (!twice.length) { console.log("no duplicates (" + names.length + " top-level names in " + path.basename(file) + ")"); process.exit(0); }
twice.forEach(function (nm) { console.log(nm + ": " + top.decls[nm].join(", ")); });
process.exit(1);
