import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const M = require("../src/marks.js");
const {
  normalizeHex,
  colorCss,
  safeCssColor,
  slugKey,
  sanitizeColors,
  openTag,
  buildCss,
  parseAttrs,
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
} = M;

let failed = 0;
let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed++;
  } catch (e) {
    failed++;
    console.error(`FAIL ${name}\n  ${e.message}`);
  }
}

const OPEN = '<mark class="ecu-hl-idea">';
const RED = '<mark class="ecu-hl-todo">';
const texts = (s) => findHighlights(s).map((h) => h.text);
const kinds = (s) => findHighlights(s).map((h) => h.kind);
function apply(s, from, to, open) {
  const r = applyHighlight(s, from, to, open || OPEN);
  if (!r) return null;
  return { out: s.slice(0, r.from) + r.text + s.slice(r.to), sel: [r.selFrom, r.selTo], r };
}
function sel(s, needle) {
  const i = s.indexOf(needle);
  assert.ok(i >= 0, `"${needle}" not in text`);
  return [i, i + needle.length];
}
function remove(s, from, to) {
  const r = removeHighlight(s, from, to);
  return r ? s.slice(0, r.from) + r.text + s.slice(r.to) : null;
}

check("colours: hex normalisation and css", () => {
  assert.equal(normalizeHex("#ABC"), "#aabbcc");
  assert.equal(normalizeHex(" #FFB8EBA6 "), "#ffb8eb");
  assert.equal(normalizeHex("red"), null);
  assert.equal(normalizeHex("#12345"), null);
  assert.equal(colorCss("yellow", 0.4), "rgba(var(--color-yellow-rgb), 0.4)");
  assert.equal(colorCss("#ff0000", 0.5), "rgba(255, 0, 0, 0.5)");
  assert.equal(colorCss("#ff0000", 7), "rgba(255, 0, 0, 1)");
  assert.equal(colorCss("#ff0000", "x"), "rgba(255, 0, 0, 0.4)");
  assert.equal(colorCss("nope", 0.4), null);
});

check("colours: only plain css colours pass through from notes", () => {
  assert.equal(safeCssColor("#FFB8EBA6"), "#FFB8EBA6");
  assert.equal(safeCssColor("rgba(255, 0, 0, 0.3)"), "rgba(255, 0, 0, 0.3)");
  assert.equal(safeCssColor("yellow"), "yellow");
  assert.equal(safeCssColor("url(http://x)"), null);
  assert.equal(safeCssColor("red; color: blue"), null);
  assert.equal(safeCssColor(""), null);
});

check("colours: keys are slugs and unique", () => {
  assert.equal(slugKey("Important"), "important");
  assert.equal(slugKey("Önemli Soru"), "onemli-soru");
  assert.equal(slugKey("Işık ğüş"), "isik-gus");
  assert.equal(slugKey("!!!"), "color");
  assert.equal(slugKey("idea", ["idea", "idea-2"]), "idea-3");
});

check("colours: sanitize drops bad and duplicate entries", () => {
  const out = sanitizeColors([
    { key: "a", name: "A", color: "red" },
    { key: "a", name: "dup", color: "blue" },
    { key: "Bad Key", name: "x", color: "red" },
    { key: "b", color: "#ABC" },
    { key: "c", name: "C", color: "weird" },
    null,
  ]);
  assert.deepEqual(out, [
    { key: "a", name: "A", color: "red" },
    { key: "b", name: "b", color: "#aabbcc" },
    { key: "c", name: "C", color: "yellow" },
  ]);
  assert.deepEqual(sanitizeColors("nope"), []);
});

check("markup: class and inline formats", () => {
  assert.equal(openTag({ key: "idea", color: "green" }, "class", 0.4), '<mark class="ecu-hl-idea">');
  assert.equal(
    openTag({ key: "idea", color: "green" }, "inline", 0.4),
    '<mark class="ecu-hl-idea" style="background: rgba(var(--color-green-rgb), 0.4);">',
  );
  assert.equal(openTag({ key: "x", color: "#ff0000" }, "inline", 0.3), '<mark class="ecu-hl-x" style="background: rgba(255, 0, 0, 0.3);">');
});

check("buildCss writes one rule per colour", () => {
  const css = buildCss([{ key: "a", color: "red" }, { key: "b", color: "#000000" }, { key: "BAD", color: "red" }], 0.4);
  assert.equal(css, "body .ecu-hl-a { background-color: rgba(var(--color-red-rgb), 0.4); }\nbody .ecu-hl-b { background-color: rgba(0, 0, 0, 0.4); }");
});

check("parseAttrs recognises ecu, Highlightr style and class modes", () => {
  assert.deepEqual(parseAttrs('<mark class="ecu-hl-idea">'), { kind: "ecu", key: "idea", color: null });
  assert.deepEqual(parseAttrs("<mark class='foo ecu-hl-to-do bar' style=\"background: red;\">"), { kind: "ecu", key: "to-do", color: "red" });
  assert.deepEqual(parseAttrs('<mark style="background: #FFB86CA6;">'), { kind: "style", key: null, color: "#FFB86CA6" });
  assert.deepEqual(parseAttrs('<mark style="color: red; background-color: rgb(1,2,3)">'), { kind: "style", key: null, color: "rgb(1,2,3)" });
  assert.deepEqual(parseAttrs('<mark class="hltr-Pink">'), { kind: "hltr", key: "pink", color: null });
  assert.deepEqual(parseAttrs("<mark>"), { kind: "mark", key: null, color: null });
  assert.deepEqual(parseAttrs('<mark data-class="ecu-hl-x">'), { kind: "mark", key: null, color: null });
});

check("find: all formats on one line", () => {
  const s = 'a <mark class="ecu-hl-idea">one</mark> b <mark style="background: #FFB86CA6;">two</mark> ==three== <mark>four</mark> <mark class="hltr-red">five</mark>';
  assert.deepEqual(texts(s), ["one", "two", "three", "four", "five"]);
  assert.deepEqual(kinds(s), ["ecu", "style", "eq", "mark", "hltr"]);
  const h = findHighlights(s)[0];
  assert.equal(s.slice(h.from, h.to), '<mark class="ecu-hl-idea">one</mark>');
  assert.equal(s.slice(h.innerFrom, h.innerTo), "one");
});

check("find: tags are case-insensitive and close tag may have spaces", () => {
  assert.deepEqual(texts("<MARK class=ecu-hl-a>x</MARK > y"), ["x"]);
  assert.equal(findHighlights("<MARK class=ecu-hl-a>x</MARK>")[0].key, "a");
});

check("find: adjacent marks stay separate", () => {
  const s = `${OPEN}a</mark>${RED}b</mark>==c== ==d==`;
  assert.deepEqual(texts(s), ["a", "b", "c", "d"]);
});

check("find: nested marks report the outer one with plain text", () => {
  const s = `x ${OPEN}one ${RED}two</mark> three</mark> y`;
  const hs = findHighlights(s);
  assert.equal(hs.length, 1);
  assert.equal(hs[0].key, "idea");
  assert.equal(hs[0].text, "one two three");
  assert.equal(s.slice(hs[0].from, hs[0].to), `${OPEN}one ${RED}two</mark> three</mark>`);
});

check("find: == inside a mark and a mark inside == are nested", () => {
  assert.deepEqual(texts(`${OPEN}a ==b== c</mark>`), ["a b c"]);
  assert.deepEqual(kinds(`==a ${OPEN}b</mark> c==`), ["eq"]);
  assert.deepEqual(texts(`==a ${OPEN}b</mark> c==`), ["a b c"]);
});

check("find: highlights spanning formatting keep the markdown", () => {
  const s = `${OPEN}**bold** and *it* [[Link|alias]] \`code\`</mark> ==a **b**==`;
  assert.deepEqual(texts(s), ["**bold** and *it* [[Link|alias]] `code`", "a **b**"]);
});

check("find: inline code is ignored", () => {
  assert.deepEqual(texts("`<mark>x</mark>` and `==y==`"), []);
  assert.deepEqual(texts("``a ` <mark>x</mark> ``"), []);
  assert.deepEqual(texts("`open only <mark>x</mark>"), ["x"]);
  assert.deepEqual(texts(`${OPEN}a \`</mark>\` b</mark>`), ["a `</mark>` b"]);
});

check("find: fenced code, math, comments and frontmatter are ignored", () => {
  const s = [
    "---",
    "title: ==no==",
    "---",
    "```js",
    "const a = '<mark>no</mark>';",
    "x == y == z",
    "```",
    "~~~~",
    "==no==",
    "```",
    "~~~~",
    "$$",
    "==no==",
    "$$",
    "<!-- ==no== -->",
    "%% <mark>no</mark> %%",
    "> ```",
    "> ==no==",
    "> ```",
    "==yes==",
  ].join("\n");
  assert.deepEqual(texts(s), ["yes"]);
});

check("find: an unclosed fence hides the rest", () => {
  assert.deepEqual(texts("==a==\n```\n==b=="), ["a"]);
});

check("find: == needs flanking and exactly two signs", () => {
  assert.deepEqual(texts("a == b == c"), []);
  assert.deepEqual(texts("a === b === c"), []);
  assert.deepEqual(texts("====x===="), []);
  assert.deepEqual(texts("\\==no== ==yes=="), ["yes"]);
  assert.deepEqual(texts("====a=="), []);
});

check("find: unclosed and stray tags", () => {
  assert.deepEqual(texts("<mark>a"), []);
  assert.deepEqual(texts("a</mark> <mark>b</mark>"), ["b"]);
  assert.deepEqual(texts("<marker>a</mark>"), []);
  assert.deepEqual(texts("==a"), []);
});

check("find: multi-line inside one paragraph", () => {
  const s = `${OPEN}line one\nline two</mark>\n\n==three\nfour==`;
  assert.deepEqual(texts(s), ["line one\nline two", "three\nfour"]);
});

check("find: highlights don't cross paragraphs, headings or list items", () => {
  assert.deepEqual(texts(`${OPEN}a\n\nb</mark>`), []);
  assert.deepEqual(texts("==a\n\nb=="), []);
  assert.deepEqual(texts(`# ${OPEN}h\ntext</mark>`), []);
  assert.deepEqual(texts(`- ${OPEN}a\n- b</mark>`), []);
  assert.deepEqual(texts(`- ${OPEN}a\n  b</mark>`), ["a\n  b"]);
  assert.deepEqual(texts(`${OPEN}a\n\n${RED}b</mark>`), ["b"]);
});

check("find: CRLF line endings", () => {
  assert.deepEqual(texts("==a==\r\n\r\n```\r\n==b==\r\n```\r\n==c=="), ["a", "c"]);
});

check("collect: line numbers and headings", () => {
  const s = ["# Top", "==a==", "```", "# not a heading", "```", "## Sub ==x== ##", "", `text ${OPEN}b</mark>`].join("\n");
  const hs = collectHighlights(s);
  assert.deepEqual(
    hs.map((h) => [h.text, h.line, h.heading]),
    [
      ["a", 1, "Top"],
      ["x", 5, "Sub x"],
      ["b", 7, "Sub x"],
    ],
  );
  assert.equal(collectHighlights("==a==")[0].heading, null);
});

check("apply: wraps a selection", () => {
  const s = "hello world";
  const r = apply(s, ...sel(s, "world"));
  assert.equal(r.out, `hello ${OPEN}world</mark>`);
  assert.equal(r.out.slice(...r.sel), "world");
});

check("apply: keeps surrounding whitespace outside the mark", () => {
  const s = "a  word  b";
  assert.equal(apply(s, 1, 8).out, `a  ${OPEN}word</mark>  b`);
  assert.equal(apply(s, 1, 3), null);
});

check("apply: re-highlighting replaces instead of nesting", () => {
  const s = `x ${RED}some text</mark> y`;
  const [a, b] = sel(s, "text");
  const r = apply(s, a, b);
  assert.equal(r.out, `x ${OPEN}some text</mark> y`);
  assert.equal(r.out.slice(...r.sel), "some text");
  assert.equal(apply(r.out, ...r.sel, RED).out, s);
});

check("apply: cursor inside a highlight recolours it", () => {
  const s = `x ==some text== y`;
  const r = apply(s, s.indexOf("text"), s.indexOf("text"));
  assert.equal(r.out, `x ${OPEN}some text</mark> y`);
  assert.equal(apply("plain", 2, 2), null);
});

check("apply: a selection overlapping highlights merges them", () => {
  const s = `a ${RED}one</mark> two ==three== four`;
  const r = apply(s, s.indexOf("ne<"), s.indexOf("thr") + 2);
  assert.equal(r.out, `a ${OPEN}one two three</mark> four`);
});

check("apply: Highlightr markup and nested marks are flattened", () => {
  const s = `<mark style="background: #FFB86CA6;">a ${RED}b</mark> c</mark>`;
  assert.equal(apply(s, 0, s.length).out, `${OPEN}a b c</mark>`);
});

check("apply: adjacent highlights are left alone", () => {
  const s = `${RED}a</mark>bc`;
  const [x, y] = sel(s, "bc");
  assert.equal(apply(s, x, y).out, `${RED}a</mark>${OPEN}bc</mark>`);
});

check("apply: multi-line selections wrap each line after its prefix", () => {
  const s = "# Title\n- [ ] task one\n> quote ^abc123\n\n1. item\nplain";
  const r = apply(s, 0, s.length);
  assert.equal(
    r.out,
    `# ${OPEN}Title</mark>\n- [ ] ${OPEN}task one</mark>\n> ${OPEN}quote</mark> ^abc123\n\n1. ${OPEN}item</mark>\n${OPEN}plain</mark>`,
  );
  assert.equal(r.out.slice(...r.sel).startsWith("Title"), true);
  assert.equal(r.out.slice(...r.sel).endsWith("plain"), true);
});

check("apply: partial first line keeps its start", () => {
  const s = "- one two\n- three";
  const [a] = sel(s, "two");
  assert.equal(apply(s, a, s.length).out, `- one ${OPEN}two</mark>\n- ${OPEN}three</mark>`);
});

check("apply: code blocks and table rows inside a selection stay untouched", () => {
  const s = "a\n```\ncode\n```\n| x | y |\nb";
  assert.equal(apply(s, 0, s.length).out, `${OPEN}a</mark>\n\`\`\`\ncode\n\`\`\`\n| x | y |\n${OPEN}b</mark>`);
  const [x, y] = sel(s, "code");
  assert.equal(apply(s, x, y), null);
});

check("apply: partial inline code and links are taken whole", () => {
  const s = "see `some code` and [[Note|alias]] here";
  assert.equal(apply(s, s.indexOf("code"), s.indexOf(" and")).out, `see ${OPEN}\`some code\`</mark> and [[Note|alias]] here`);
  assert.equal(apply(s, s.indexOf("and"), s.indexOf("|")).out, `see \`some code\` ${OPEN}and [[Note|alias]]</mark> here`);
  const t = "a [text](http://x.y) b";
  assert.equal(apply(t, t.indexOf("text"), t.indexOf("text") + 2).out, `a ${OPEN}[text](http://x.y)</mark> b`);
});

check("apply: a selection inside a tag takes the whole highlight", () => {
  const s = `${RED}x</mark>`;
  assert.equal(apply(s, 2, 5).out, `${OPEN}x</mark>`);
});

check("apply: reversed selection works", () => {
  const s = "abc def";
  assert.equal(apply(s, 7, 4).out, `abc ${OPEN}def</mark>`);
});

check("remove: unwraps the highlight under the cursor or selection", () => {
  const s = `a ${OPEN}b **c**</mark> d ==e== f`;
  assert.equal(remove(s, s.indexOf("b"), s.indexOf("b")), "a b **c** d ==e== f");
  assert.equal(remove(s, 0, s.length), "a b **c** d e f");
  assert.equal(remove(s, 0, 1), null);
  assert.equal(remove(s, s.indexOf("e=="), s.indexOf("e==")), `a ${OPEN}b **c**</mark> d e f`);
});

check("remove: nested and Highlightr markup", () => {
  assert.equal(remove(`<mark style="background: #fff;">a ${RED}b</mark></mark>`, 40, 40), "a b");
  assert.equal(remove("<mark class=\"hltr-pink\">x</mark>", 24, 24), "x");
});

check("highlightAt finds the highlight under the cursor", () => {
  const s = `ab ${OPEN}cd</mark> ef`;
  assert.equal(highlightAt(s, 0, 0), null);
  assert.equal(highlightAt(s, s.indexOf("cd") + 1, s.indexOf("cd") + 1).key, "idea");
  assert.equal(highlightAt(s, 0, s.length).key, "idea");
});

check("stripMarkup removes highlight markup only", () => {
  assert.equal(stripMarkup(`${OPEN}a</mark> ==b== **c** \`==d==\``), "a b **c** `==d==`");
});

check("wordRange finds the word under the cursor", () => {
  assert.deepEqual(wordRange("hello wörld!", 8), [6, 11]);
  assert.deepEqual(wordRange("hello", 5), [0, 5]);
  assert.equal(wordRange("a  b", 2), null);
  assert.deepEqual(wordRange("çiğdem_1", 0), [0, 8]);
});

check("groupOf sorts highlights into colour groups", () => {
  const colors = [{ key: "idea", name: "Idea", color: "green" }];
  const [a, b, c, d, e] = findHighlights(`${OPEN}a</mark> ${RED}b</mark> <mark style="background: #FFB86CA6;">c</mark> ==d== <mark class="hltr-pink">e</mark>`);
  assert.deepEqual(groupOf(a, colors), { id: "idea", key: "idea" });
  assert.equal(groupOf(b, colors).id, "key:todo");
  assert.deepEqual(groupOf(c, colors), { id: "style:#ffb86ca6", color: "#FFB86CA6", label: "Orange" });
  assert.deepEqual(groupOf(d, colors), { id: "plain" });
  assert.equal(groupOf(e, colors).id, "hltr:pink");
  assert.equal(groupOf(e, colors).label, "Pink");
});

check("headingSubpath strips characters links can't hold", () => {
  assert.equal(headingSubpath("A: b | c [d]"), "#A b c d");
  assert.equal(headingSubpath(null), "");
  assert.equal(headingSubpath("###"), "");
});

check("buildSummary groups items and skips empty groups", () => {
  const md = buildSummary("Highlights", [
    { label: "Idea", items: [{ text: "one\ntwo", link: "[[A#H|H]]" }] },
    { label: "Empty", items: [] },
    { label: "Plain", items: [{ text: "x" }] },
  ]);
  assert.equal(md, "---\necu-highlight: summary\n---\n\n# Highlights\n\n## Idea\n\n- one two · [[A#H|H]]\n\n## Plain\n\n- x\n");
});

check("a large note parses quickly", () => {
  const para = `Some text ${OPEN}highlighted **bold**</mark> and ==more== and \`code ==no==\`.\n\n`;
  const s = para.repeat(5000);
  const t0 = Date.now();
  const hs = findHighlights(s);
  assert.equal(hs.length, 10000);
  assert.ok(Date.now() - t0 < 2000, `took ${Date.now() - t0} ms`);
});

console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
