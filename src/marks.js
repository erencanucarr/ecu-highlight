const THEME_COLORS = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];

const DEFAULT_COLORS = [
  { key: "important", color: "yellow" },
  { key: "question", color: "orange" },
  { key: "idea", color: "green" },
  { key: "source", color: "blue" },
  { key: "todo", color: "red" },
  { key: "definition", color: "purple" },
];

const HIGHLIGHTR_COLORS = {
  "#ffb8eba6": "Pink",
  "#ff5582a6": "Red",
  "#ffb86ca6": "Orange",
  "#fff3a3a6": "Yellow",
  "#bbfabba6": "Green",
  "#abf7f7a6": "Cyan",
  "#adccffa6": "Blue",
  "#d2b3ffa6": "Purple",
  "#cacfd9a6": "Grey",
};

const CLOSE = "</mark>";
const KEY_RE = /^[a-z0-9][a-z0-9-]*$/;
const LINE_PREFIX = /^[ \t]*(?:>[ \t]?)*[ \t]*(?:#{1,6}[ \t]+|(?:[-*+]|\d+[.)])[ \t]+(?:\[.\][ \t]+)?)?/;
const BLOCK_START = /^[ \t]*(?:#{1,6}(?:[ \t]|$)|[-*+][ \t]|\d+[.)][ \t]|>|`{3,}|~{3,}|\$\$|\||-{3,}[ \t]*$|\*{3,}[ \t]*$)/;
const HEADING = /^#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const RAW_LINE = /^[ \t]*(?:\||-{3,}[ \t]*$|\*{3,}[ \t]*$|_{3,}[ \t]*$)/;

function isThemeColor(c) {
  return THEME_COLORS.includes(c);
}

function normalizeHex(c) {
  if (typeof c !== "string") return null;
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
  if (m) return `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`;
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(s);
  return m ? `#${m[1]}` : null;
}

function hexToRgb(c) {
  const h = normalizeHex(c);
  if (!h) return null;
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

function clampAlpha(a) {
  const n = Number(a);
  if (!Number.isFinite(n)) return 0.4;
  return Math.round(Math.min(1, Math.max(0.05, n)) * 100) / 100;
}

function colorCss(color, alpha) {
  const a = clampAlpha(alpha);
  if (isThemeColor(color)) return `rgba(var(--color-${color}-rgb), ${a})`;
  const rgb = hexToRgb(color);
  return rgb ? `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})` : null;
}

function safeCssColor(v) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > 80) return null;
  if (/^#[0-9a-f]{3,8}$/i.test(s)) return s;
  if (/^(?:rgba?|hsla?)\([\w\s,.%()\-]*\)$/i.test(s) && !/url|expression/i.test(s)) return s;
  if (/^[a-z]+$/i.test(s)) return s;
  return null;
}

function normColor(v) {
  return String(v || "").trim().replace(/\s+/g, "").toLowerCase();
}

function slugKey(name, taken) {
  const map = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
  let base = String(name || "")
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (ch) => map[ch])
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24)
    .replace(/-+$/, "");
  if (!base || !KEY_RE.test(base)) base = "color";
  const used = new Set(taken || []);
  if (!used.has(base)) return base;
  for (let i = 2; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
}

function sanitizeColors(list) {
  const out = [];
  const seen = new Set();
  for (const c of Array.isArray(list) ? list : []) {
    if (!c || typeof c.key !== "string" || !KEY_RE.test(c.key) || seen.has(c.key)) continue;
    const color = isThemeColor(c.color) ? c.color : normalizeHex(c.color) || "yellow";
    seen.add(c.key);
    out.push({ key: c.key, name: typeof c.name === "string" ? c.name : c.key, color });
  }
  return out;
}

function openTag(entry, format, alpha) {
  if (format === "inline") {
    const css = colorCss(entry.color, alpha);
    if (css) return `<mark class="ecu-hl-${entry.key}" style="background: ${css};">`;
  }
  return `<mark class="ecu-hl-${entry.key}">`;
}

function buildCss(colors, alpha) {
  const rules = [];
  for (const c of colors) {
    const css = colorCss(c.color, alpha);
    if (css && KEY_RE.test(c.key)) rules.push(`body .ecu-hl-${c.key} { background-color: ${css}; }`);
  }
  return rules.join("\n");
}

function mergeRanges(ranges) {
  ranges.sort((x, y) => x[0] - y[0] || y[1] - x[1]);
  const out = [];
  for (const r of ranges) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

function blockRanges(text) {
  const out = [];
  const n = text.length;
  let i = 0;
  if (/^---[ \t]*\r?\n/.test(text)) {
    const re = /\n(?:---|\.\.\.)[ \t]*\r?(?:\n|$)/g;
    re.lastIndex = 3;
    const r = re.exec(text);
    if (r) {
      i = r.index + r[0].length;
      out.push([0, text[i - 1] === "\n" ? i - 1 : i]);
    }
  }
  let fence = null;
  let start = 0;
  let math = false;
  while (i < n) {
    let e = text.indexOf("\n", i);
    if (e < 0) e = n;
    const line = text.slice(i, e);
    if (fence) {
      const m = /^(?:[ \t]*>)*[ \t]*(`{3,}|~{3,})[ \t]*\r?$/.exec(line);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) {
        out.push([start, e]);
        fence = null;
      }
    } else if (math) {
      if (line.includes("$$")) {
        out.push([start, e]);
        math = false;
      }
    } else {
      const m = /^(?:[ \t]*>)*[ \t]*(`{3,}|~{3,})(.*)$/.exec(line);
      if (m && !(m[1][0] === "`" && m[2].includes("`"))) {
        fence = m[1];
        start = i;
      } else {
        const tl = line.trim();
        if (tl.startsWith("$$")) {
          if (tl.length > 2 && tl.slice(2).includes("$$")) out.push([i, e]);
          else {
            math = true;
            start = i;
          }
        }
      }
    }
    i = e + 1;
  }
  if (fence || math) out.push([start, n]);
  return out;
}

function paragraphEnd(text, from) {
  const re = /\n[ \t]*\r?\n/g;
  re.lastIndex = from;
  const m = re.exec(text);
  return m ? m.index : text.length;
}

function skipRanges(text) {
  const blocks = blockRanges(text);
  const out = blocks.slice();
  const n = text.length;
  let b = 0;
  let i = 0;
  while (i < n) {
    while (b < blocks.length && blocks[b][1] <= i) b++;
    if (b < blocks.length && i >= blocks[b][0]) {
      i = blocks[b][1];
      continue;
    }
    const limit = b < blocks.length ? blocks[b][0] : n;
    const c = text[i];
    if (c === "\\") {
      i += 2;
      continue;
    }
    if (c === "`") {
      let k = 1;
      while (text[i + k] === "`") k++;
      const end = Math.min(limit, paragraphEnd(text, i));
      let j = i + k;
      let found = -1;
      while (j < end) {
        const p = text.indexOf("`", j);
        if (p < 0 || p >= end) break;
        let r = 1;
        while (text[p + r] === "`") r++;
        if (r === k) {
          found = p;
          break;
        }
        j = p + r;
      }
      if (found >= 0) {
        out.push([i, found + k]);
        i = found + k;
      } else i += k;
      continue;
    }
    if (c === "<" && text.startsWith("<!--", i)) {
      const e = text.indexOf("-->", i + 4);
      const end = e < 0 ? n : e + 3;
      out.push([i, end]);
      i = end;
      continue;
    }
    if (c === "%" && text[i + 1] === "%") {
      const e = text.indexOf("%%", i + 2);
      const end = e < 0 ? n : e + 2;
      out.push([i, end]);
      i = end;
      continue;
    }
    i++;
  }
  return { blocks, skip: mergeRanges(out) };
}

function inRanges(ranges, pos) {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (pos < ranges[mid][0]) hi = mid - 1;
    else if (pos >= ranges[mid][1]) lo = mid + 1;
    else return true;
  }
  return false;
}

function countBefore(sorted, pos) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < pos) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function boundaries(text) {
  const out = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    let e = text.indexOf("\n", i);
    if (e < 0) break;
    const line = text.slice(i, e);
    const ne = text.indexOf("\n", e + 1);
    const next = text.slice(e + 1, ne < 0 ? n : ne);
    if (HEADING.test(line) || /^[ \t]*\r?$/.test(line) || /^[ \t]*\r?$/.test(next) || BLOCK_START.test(next)) out.push(e);
    i = e + 1;
  }
  return out;
}

function parseAttrs(tag) {
  const get = (name) => {
    const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, "i").exec(tag);
    if (!m) return null;
    return m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3];
  };
  const cls = get("class") || "";
  const style = get("style") || "";
  const ecu = /(?:^|\s)ecu-hl-([a-z0-9][a-z0-9-]*)(?=\s|$)/.exec(cls);
  const hltr = /(?:^|\s)hltr-([A-Za-z0-9_-]+)(?=\s|$)/.exec(cls);
  const bg = /(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i.exec(style);
  const color = bg ? bg[1].trim() : null;
  if (ecu) return { kind: "ecu", key: ecu[1], color };
  if (hltr) return { kind: "hltr", key: hltr[1].toLowerCase(), color };
  if (color) return { kind: "style", key: null, color };
  return { kind: "mark", key: null, color: null };
}

function parseHighlights(text) {
  const { blocks, skip } = skipRanges(text);
  const bounds = boundaries(text);
  const seg = (pos) => countBefore(bounds, pos);
  const found = [];
  const stack = [];
  const eqs = [];
  const re = /<mark(?=[\s>/])[^>]*>|<\/mark\s*>|={2,}/gi;
  let m;
  while ((m = re.exec(text))) {
    const at = m.index;
    const tok = m[0];
    if (inRanges(skip, at)) continue;
    if (text[at - 1] === "\\") continue;
    if (tok[0] === "=") {
      if (tok.length === 2) eqs.push(at);
      continue;
    }
    if (/\n[ \t]*\r?\n/.test(tok)) continue;
    const end = at + tok.length;
    if (tok[1] !== "/") {
      if (stack.length && seg(stack[stack.length - 1].at) !== seg(at)) stack.length = 0;
      stack.push({ at, end, tag: tok });
      continue;
    }
    if (!stack.length) continue;
    if (seg(stack[stack.length - 1].at) !== seg(at)) {
      stack.length = 0;
      continue;
    }
    const o = stack.pop();
    const a = parseAttrs(o.tag);
    found.push({ kind: a.kind, key: a.key, color: a.color, from: o.at, innerFrom: o.end, innerTo: at, to: end });
  }
  let opener = -1;
  for (const at of eqs) {
    const before = text[at - 1];
    const after = text[at + 2];
    const canOpen = after !== undefined && !/\s/.test(after);
    const canClose = before !== undefined && !/\s/.test(before);
    if (opener >= 0 && canClose && at > opener + 2 && seg(opener) === seg(at)) {
      found.push({ kind: "eq", key: null, color: null, from: opener, innerFrom: opener + 2, innerTo: at, to: at + 2 });
      opener = -1;
    } else if (canOpen) opener = at;
  }
  found.sort((x, y) => x.from - y.from || y.to - x.to);
  const all = [];
  const open = [];
  for (const h of found) {
    while (open.length && open[open.length - 1].to <= h.from) open.pop();
    const top = open[open.length - 1];
    if (top && h.to > top.to) continue;
    if (top && (h.from < top.innerFrom || h.to > top.innerTo)) continue;
    h.depth = open.length;
    all.push(h);
    open.push(h);
  }
  return { all, blocks, skip };
}

function tagCuts(all, a, b) {
  const cuts = [];
  for (const h of all) {
    if (h.from >= a && h.to <= b) {
      cuts.push([h.from, h.innerFrom]);
      cuts.push([h.innerTo, h.to]);
    }
  }
  return cuts.sort((x, y) => x[0] - y[0]);
}

function sliceWithout(text, a, b, cuts) {
  let out = "";
  let p = a;
  for (const [x, y] of cuts) {
    if (y <= p || x >= b) continue;
    if (x > p) out += text.slice(p, x);
    p = Math.max(p, y);
  }
  if (p < b) out += text.slice(p, b);
  return out;
}

function findHighlights(text) {
  const { all } = parseHighlights(text);
  return all
    .filter((h) => h.depth === 0)
    .map((h) => Object.assign({}, h, { text: sliceWithout(text, h.innerFrom, h.innerTo, tagCuts(all, h.innerFrom, h.innerTo)) }));
}

function lineStarts(text) {
  const out = [0];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) out.push(i + 1);
  return out;
}

function headings(text, skip) {
  const out = [];
  const re = /^#{1,6}[ \t]+.*$/gm;
  let m;
  while ((m = re.exec(text))) {
    if (inRanges(skip, m.index)) continue;
    const h = HEADING.exec(m[0].replace(/\r$/, ""));
    if (h && h[1]) out.push({ at: m.index, text: h[1] });
  }
  return out;
}

function stripMarkup(s) {
  const { all } = parseHighlights(s);
  return sliceWithout(s, 0, s.length, tagCuts(all, 0, s.length));
}

function collectHighlights(text) {
  const { all, skip } = parseHighlights(text);
  const starts = lineStarts(text);
  const heads = headings(text, skip);
  const out = [];
  let hi = -1;
  for (const h of all) {
    if (h.depth !== 0) continue;
    while (hi + 1 < heads.length && heads[hi + 1].at <= h.from) hi++;
    out.push(
      Object.assign({}, h, {
        text: sliceWithout(text, h.innerFrom, h.innerTo, tagCuts(all, h.innerFrom, h.innerTo)),
        line: countBefore(starts, h.from + 1) - 1,
        heading: hi >= 0 ? stripMarkup(heads[hi].text) : null,
      }),
    );
  }
  return out;
}

function overlapping(outer, a, b) {
  if (a === b) return outer.filter((h) => a >= h.innerFrom && a <= h.innerTo);
  return outer.filter((h) => h.from < b && h.to > a);
}

function expand(outer, a, b) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const h of outer) {
      if (h.from < b && h.to > a && (h.from < a || h.to > b)) {
        a = Math.min(a, h.from);
        b = Math.max(b, h.to);
        changed = true;
      }
    }
  }
  return [a, b];
}

function atomic(text, skip, blocks) {
  const out = [];
  for (const r of skip) if (!blocks.some((x) => x[0] <= r[0] && x[1] >= r[1])) out.push({ from: r[0], to: r[1] });
  const re = /!?\[\[[^\]\n]*\]\]|!?\[[^\]\n]*\]\([^)\n]*\)/g;
  let m;
  while ((m = re.exec(text))) if (!inRanges(skip, m.index)) out.push({ from: m.index, to: m.index + m[0].length });
  return out;
}

function highlightAt(text, from, to) {
  if (from > to) [from, to] = [to, from];
  const outer = parseHighlights(text).all.filter((h) => h.depth === 0);
  return overlapping(outer, from, to)[0] || null;
}

function applyHighlight(text, from, to, open, close) {
  close = close || CLOSE;
  if (from > to) [from, to] = [to, from];
  const { all, blocks, skip } = parseHighlights(text);
  const outer = all.filter((h) => h.depth === 0);
  let a = from;
  let b = to;
  if (a === b) {
    const h = overlapping(outer, a, b)[0];
    if (!h) return null;
    a = h.from;
    b = h.to;
  }
  if (blocks.some((r) => a >= r[0] && b <= r[1])) return null;
  [a, b] = expand(outer.concat(atomic(text, skip, blocks)), a, b);
  const cuts = tagCuts(all, a, b);
  const pieces = [];
  let firstCore = -1;
  let lastCore = -1;
  let outLen = 0;
  let p = a;
  for (;;) {
    let e = text.indexOf("\n", p);
    if (e < 0 || e > b) e = b;
    let piece;
    const raw = sliceWithout(text, p, e, cuts);
    const inBlock = blocks.some((r) => p >= r[0] && p < r[1]);
    if (inBlock || RAW_LINE.test(raw)) piece = raw;
    else {
      const atStart = p === 0 || text[p - 1] === "\n";
      const prefix = atStart ? LINE_PREFIX.exec(raw)[0] : "";
      const body = raw.slice(prefix.length);
      const m = /^(\s*)([\s\S]*?)((?:[ \t]+\^[A-Za-z0-9-]+)?\s*)$/.exec(body);
      const core = m[2];
      if (!core) piece = raw;
      else {
        piece = prefix + m[1] + open + core + close + m[3];
        const cs = outLen + prefix.length + m[1].length + open.length;
        if (firstCore < 0) firstCore = cs;
        lastCore = cs + core.length;
      }
    }
    pieces.push(piece);
    outLen += piece.length + 1;
    if (e >= b) break;
    p = e + 1;
  }
  if (firstCore < 0) return null;
  const insert = pieces.join("\n");
  return { from: a, to: b, text: insert, selFrom: a + firstCore, selTo: a + lastCore };
}

function removeHighlight(text, from, to) {
  if (from > to) [from, to] = [to, from];
  const { all } = parseHighlights(text);
  const outer = all.filter((h) => h.depth === 0);
  const hit = overlapping(outer, from, to);
  if (!hit.length) return null;
  const a = Math.min(...hit.map((h) => h.from));
  const b = Math.max(...hit.map((h) => h.to));
  const insert = sliceWithout(text, a, b, tagCuts(all, a, b));
  return { from: a, to: b, text: insert, selFrom: a, selTo: a + insert.length };
}

function wordRange(text, offset) {
  const re = /[\p{L}\p{N}\p{M}_]/u;
  let a = offset;
  let b = offset;
  while (a > 0 && re.test(text[a - 1])) a--;
  while (b < text.length && re.test(text[b])) b++;
  return a === b ? null : [a, b];
}

function groupOf(h, colors) {
  if (h.kind === "ecu") {
    const c = colors.find((x) => x.key === h.key);
    return c ? { id: h.key, key: h.key } : { id: `key:${h.key}`, key: h.key, unknown: true, color: h.color ? safeCssColor(h.color) : null };
  }
  if (h.kind === "hltr") return { id: `hltr:${h.key}`, key: h.key, unknown: true, label: h.key.charAt(0).toUpperCase() + h.key.slice(1) };
  if (h.kind === "style") {
    const v = normColor(h.color);
    return { id: `style:${v}`, color: safeCssColor(h.color), label: HIGHLIGHTR_COLORS[v] || h.color.trim() };
  }
  return { id: "plain" };
}

function headingSubpath(heading) {
  if (!heading) return "";
  const s = heading
    .replace(/[#|^:\\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s ? `#${s}` : "";
}

function oneLine(s) {
  return String(s).replace(/\s+/g, " ").trim();
}

function buildSummary(title, groups) {
  const lines = ["---", "ecu-highlight: summary", "---", "", `# ${title}`];
  for (const g of groups) {
    if (!g.items.length) continue;
    lines.push("", `## ${g.label}`, "");
    for (const it of g.items) {
      const txt = oneLine(it.text);
      lines.push(it.link ? `- ${txt} · ${it.link}` : `- ${txt}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

module.exports = {
  THEME_COLORS,
  DEFAULT_COLORS,
  HIGHLIGHTR_COLORS,
  isThemeColor,
  normalizeHex,
  hexToRgb,
  clampAlpha,
  colorCss,
  safeCssColor,
  slugKey,
  sanitizeColors,
  openTag,
  buildCss,
  skipRanges,
  parseAttrs,
  parseHighlights,
  findHighlights,
  collectHighlights,
  highlightAt,
  applyHighlight,
  removeHighlight,
  stripMarkup,
  wordRange,
  groupOf,
  headingSubpath,
  buildSummary,
};
