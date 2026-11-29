const {
  Plugin,
  ItemView,
  MarkdownView,
  PluginSettingTab,
  Setting,
  Notice,
  Menu,
  FuzzySuggestModal,
  TFile,
  Platform,
  setIcon,
  debounce,
  normalizePath,
} = require("obsidian");
const { ViewPlugin, Decoration } = require("@codemirror/view");
const { RangeSetBuilder } = require("@codemirror/state");
const {
  THEME_COLORS,
  DEFAULT_COLORS,
  isThemeColor,
  normalizeHex,
  clampAlpha,
  colorCss,
  safeCssColor,
  slugKey,
  sanitizeColors,
  openTag,
  buildCss,
  parseHighlights,
  collectHighlights,
  highlightAt,
  applyHighlight,
  removeHighlight,
  wordRange,
  groupOf,
  headingSubpath,
  buildSummary,
} = require("./marks");

const VIEW = "ecu-highlight-view";
const ICON = "highlighter";
const PAGE = 200;
const FALLBACK_SWATCH = "var(--text-highlight-bg)";

const STRINGS = {
  en: {
    "view.title": "Highlights",
    "cmd.open": "Open highlights panel",
    "cmd.highlightWith": "Highlight: {name}",
    "cmd.pick": "Highlight with…",
    "cmd.remove": "Remove highlight",
    "cmd.cycle": "Change highlight color",
    "cmd.collectNote": "Collect highlights of this note into a note",
    "cmd.collectVault": "Collect highlights of the whole vault into a note",
    "color.important": "Important",
    "color.question": "Question",
    "color.idea": "Idea",
    "color.source": "Source",
    "color.todo": "To do",
    "color.definition": "Definition",
    "color.new": "New color",
    "theme.red": "Red",
    "theme.orange": "Orange",
    "theme.yellow": "Yellow",
    "theme.green": "Green",
    "theme.cyan": "Cyan",
    "theme.blue": "Blue",
    "theme.purple": "Purple",
    "theme.pink": "Pink",
    "theme.custom": "Custom",
    "menu.highlight": "Highlight",
    "menu.remove": "Remove highlight",
    "menu.next": "Change highlight color",
    "modal.pick": "Choose a color",
    "notice.nothing": "Select some text or put the cursor in a word or highlight.",
    "notice.noHighlight": "No highlight under the cursor.",
    "notice.noNote": "Open a note first.",
    "notice.noHighlights": "No highlights to collect.",
    "notice.collected": "Collected {n} highlights into {name}",
    "panel.note": "This note",
    "panel.vault": "Vault",
    "panel.search": "Filter highlights…",
    "panel.collect": "Collect into a note",
    "panel.all": "All",
    "panel.noFile": "Open a note to see its highlights.",
    "panel.empty": "No highlights in this note.",
    "panel.emptyVault": "No highlights in the vault.",
    "panel.noMatch": "Nothing matches the filter.",
    "panel.indexing": "Reading the vault…",
    "panel.more": "Show {n} more",
    "panel.line": "Line {n}",
    "group.plain": "Plain highlight",
    "group.unknown": "{name} (not in settings)",
    "summary.vaultTitle": "Highlights",
    "summary.vaultFile": "Highlights",
    "summary.noteTitle": "Highlights of {name}",
    "summary.noteFile": "{name} highlights",
    "common.language": "Language",
    "set.uiLangDesc": "Plugin interface language. Auto follows Obsidian's language.",
    "set.uiLangAuto": "Auto (follow Obsidian)",
    "set.uiLangEn": "English",
    "set.uiLangTr": "Türkçe",
    "notice.langChanged": "Language changed. Reload Obsidian to apply it everywhere.",
    "set.colors": "Colors",
    "set.colorsDesc":
      "Each color has a meaning and a class name that is written into your notes. Renaming a color keeps its class, so existing highlights stay. Command names follow after reloading Obsidian.",
    "set.colorName": "Name",
    "set.moveUp": "Move up",
    "set.moveDown": "Move down",
    "set.delete": "Delete",
    "set.add": "Add color",
    "set.format": "Markup",
    "set.formatDesc": "Class only follows the theme and your color settings. Class with inline color also shows the color where the plugin isn't installed.",
    "set.formatClass": "Class (follows theme)",
    "set.formatInline": "Class with inline color",
    "set.opacity": "Opacity",
    "set.opacityDesc": "How strong highlight colors are. Used for the styles and for inline colors written from now on.",
    "set.menu": "Floating color menu",
    "set.menuDesc": "Show a small row of colors above selected text in the editor.",
    "set.plain": "List plain highlights",
    "set.plainDesc": "Include ==text== and <mark> without a color in the panel and the summary note.",
    "set.folder": "Summary folder",
    "set.folderDesc": "Where Collect highlights puts its notes. Empty means the vault root.",
  },
  tr: {
    "view.title": "Vurgular",
    "cmd.open": "Vurgular panelini aç",
    "cmd.highlightWith": "Vurgula: {name}",
    "cmd.pick": "Renk seçerek vurgula…",
    "cmd.remove": "Vurguyu kaldır",
    "cmd.cycle": "Vurgu rengini değiştir",
    "cmd.collectNote": "Bu notun vurgularını bir notta topla",
    "cmd.collectVault": "Tüm vault'un vurgularını bir notta topla",
    "color.important": "Önemli",
    "color.question": "Soru",
    "color.idea": "Fikir",
    "color.source": "Kaynak",
    "color.todo": "Yapılacak",
    "color.definition": "Tanım",
    "color.new": "Yeni renk",
    "theme.red": "Kırmızı",
    "theme.orange": "Turuncu",
    "theme.yellow": "Sarı",
    "theme.green": "Yeşil",
    "theme.cyan": "Camgöbeği",
    "theme.blue": "Mavi",
    "theme.purple": "Mor",
    "theme.pink": "Pembe",
    "theme.custom": "Özel",
    "menu.highlight": "Vurgula",
    "menu.remove": "Vurguyu kaldır",
    "menu.next": "Vurgu rengini değiştir",
    "modal.pick": "Bir renk seçin",
    "notice.nothing": "Bir metin seçin ya da imleci bir kelimenin veya vurgunun içine koyun.",
    "notice.noHighlight": "İmlecin altında vurgu yok.",
    "notice.noNote": "Önce bir not açın.",
    "notice.noHighlights": "Toplanacak vurgu yok.",
    "notice.collected": "{n} vurgu {name} notunda toplandı",
    "panel.note": "Bu not",
    "panel.vault": "Vault",
    "panel.search": "Vurguları filtrele…",
    "panel.collect": "Bir notta topla",
    "panel.all": "Tümü",
    "panel.noFile": "Vurgularını görmek için bir not açın.",
    "panel.empty": "Bu notta vurgu yok.",
    "panel.emptyVault": "Vault'ta vurgu yok.",
    "panel.noMatch": "Filtreye uyan vurgu yok.",
    "panel.indexing": "Vault okunuyor…",
    "panel.more": "{n} tane daha göster",
    "panel.line": "Satır {n}",
    "group.plain": "Düz vurgu",
    "group.unknown": "{name} (ayarlarda yok)",
    "summary.vaultTitle": "Vurgular",
    "summary.vaultFile": "Vurgular",
    "summary.noteTitle": "{name} vurguları",
    "summary.noteFile": "{name} vurguları",
    "common.language": "Dil",
    "set.uiLangDesc": "Eklentinin arayüz dili. Otomatik, Obsidian'ın diline uyar.",
    "set.uiLangAuto": "Otomatik (Obsidian'a göre)",
    "set.uiLangEn": "English",
    "set.uiLangTr": "Türkçe",
    "notice.langChanged": "Dil değişti. Her yerde uygulanması için Obsidian'ı yeniden yükleyin.",
    "set.colors": "Renkler",
    "set.colorsDesc":
      "Her rengin bir anlamı ve notlarınıza yazılan bir sınıf adı var. Bir rengin adını değiştirmek sınıfını değiştirmez, mevcut vurgular yerinde kalır. Komut adları Obsidian yeniden yüklenince güncellenir.",
    "set.colorName": "Ad",
    "set.moveUp": "Yukarı taşı",
    "set.moveDown": "Aşağı taşı",
    "set.delete": "Sil",
    "set.add": "Renk ekle",
    "set.format": "İşaretleme",
    "set.formatDesc": "Yalnızca sınıf, temaya ve renk ayarlarınıza uyar. Sınıf ve satır içi renk, eklentinin kurulu olmadığı yerlerde de rengi gösterir.",
    "set.formatClass": "Sınıf (temaya uyar)",
    "set.formatInline": "Sınıf ve satır içi renk",
    "set.opacity": "Opaklık",
    "set.opacityDesc": "Vurgu renklerinin yoğunluğu. Stillerde ve bundan sonra yazılan satır içi renklerde kullanılır.",
    "set.menu": "Yüzen renk menüsü",
    "set.menuDesc": "Düzenleyicide seçili metnin üstünde küçük bir renk satırı göster.",
    "set.plain": "Düz vurguları listele",
    "set.plainDesc": "Renksiz ==metin== ve <mark> vurgularını panele ve özet nota dahil et.",
    "set.folder": "Özet klasörü",
    "set.folderDesc": "Vurguları topla komutunun notları koyduğu yer. Boş bırakılırsa vault kökü.",
  },
};

let uiLang = "en";
function t(key, vars) {
  const s = (STRINGS[uiLang] && STRINGS[uiLang][key]) || STRINGS.en[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m)) : s;
}
function resolveUiLang(pref) {
  if (pref === "en" || pref === "tr") return pref;
  let code = "";
  try {
    const obs = require("obsidian");
    code = typeof obs.getLanguage === "function" ? obs.getLanguage() : obs.moment.locale();
  } catch (e) {
    code = "";
  }
  return /^tr/i.test(code) ? "tr" : "en";
}

const DEFAULTS = {
  uiLang: "auto",
  colors: null,
  format: "class",
  opacity: 0.4,
  floatingMenu: true,
  includePlain: true,
  summaryFolder: "",
  panelScope: "note",
};

function defaultColors() {
  return DEFAULT_COLORS.map((c) => ({ key: c.key, name: t(`color.${c.key}`), color: c.color }));
}

function setSwatch(el, css) {
  el.style.setProperty("--ecu-highlight-swatch", css || FALLBACK_SWATCH);
}

function isPlain(h) {
  return h.kind === "eq" || h.kind === "mark";
}

function editorTarget(editor) {
  return {
    text: editor.getValue(),
    from: editor.posToOffset(editor.getCursor("from")),
    to: editor.posToOffset(editor.getCursor("to")),
    apply(r) {
      editor.transaction({ changes: [{ from: editor.offsetToPos(r.from), to: editor.offsetToPos(r.to), text: r.text }] });
      editor.setSelection(editor.offsetToPos(r.selFrom), editor.offsetToPos(r.selTo));
    },
  };
}

function viewTarget(view) {
  const sel = view.state.selection.main;
  return {
    text: view.state.doc.toString(),
    from: sel.from,
    to: sel.to,
    apply(r) {
      view.dispatch({
        changes: { from: r.from, to: r.to, insert: r.text },
        selection: { anchor: r.selFrom, head: r.selTo },
        userEvent: "input",
      });
      view.focus();
    },
  };
}

function sourceDecorations(plugin) {
  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        plugin.ensureSheet(view.dom.ownerDocument);
        this.parse(view);
        this.decorations = this.build(view);
      }

      update(u) {
        if (u.docChanged) this.parse(u.view);
        if (u.docChanged || u.viewportChanged) this.decorations = this.build(u.view);
      }

      parse(view) {
        const text = view.state.doc.toString();
        this.hs = text.length < 3e6 && /<mark/i.test(text) ? parseHighlights(text).all.filter((h) => h.depth === 0 && (h.kind === "ecu" || h.kind === "style")) : [];
      }

      build(view) {
        if (!this.hs.length) return Decoration.none;
        const b = new RangeSetBuilder();
        const ranges = view.visibleRanges;
        for (const h of this.hs) {
          if (h.innerTo <= h.innerFrom) continue;
          if (!ranges.some((r) => h.innerFrom < r.to && h.innerTo > r.from)) continue;
          if (h.kind === "ecu") b.add(h.innerFrom, h.innerTo, Decoration.mark({ class: `ecu-highlight-src ecu-hl-${h.key}` }));
          else {
            const c = safeCssColor(h.color);
            if (c) b.add(h.innerFrom, h.innerTo, Decoration.mark({ class: "ecu-highlight-src", attributes: { style: `--ecu-highlight-bg: ${c}` } }));
          }
        }
        return b.finish();
      }
    },
    { decorations: (v) => v.decorations },
  );
}

function floatingMenu(plugin) {
  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.view = view;
        this.el = null;
        this.down = false;
        this.timer = 0;
        this.win = view.dom.ownerDocument.defaultView || window;
        this.onDown = (e) => {
          if (this.el && this.el.contains(e.target)) return;
          this.down = true;
          this.hide();
        };
        this.onUp = () => {
          if (!this.down) return;
          this.down = false;
          this.schedule();
        };
        this.onScroll = () => {
          if (this.el) this.schedule(0);
        };
        this.onKey = (e) => {
          if (e.key === "Escape") this.hide();
        };
        view.dom.addEventListener("pointerdown", this.onDown);
        view.dom.addEventListener("keydown", this.onKey);
        view.dom.ownerDocument.addEventListener("pointerup", this.onUp);
        view.scrollDOM.addEventListener("scroll", this.onScroll, { passive: true });
      }

      update(u) {
        if (u.selectionSet || u.focusChanged || u.docChanged || u.geometryChanged) this.schedule();
      }

      schedule(delay) {
        this.win.clearTimeout(this.timer);
        this.timer = this.win.setTimeout(() => this.measure(), delay === undefined ? 180 : delay);
      }

      measure() {
        const v = this.view;
        const sel = v.state.selection.main;
        if (!plugin.settings.floatingMenu || this.down || sel.empty || v.state.selection.ranges.length > 1 || !v.hasFocus) {
          this.hide();
          return;
        }
        v.requestMeasure({
          read: () => ({
            a: v.coordsAtPos(sel.from, 1),
            b: v.coordsAtPos(sel.to, -1),
            box: v.dom.getBoundingClientRect(),
            scroll: v.scrollDOM.getBoundingClientRect(),
          }),
          write: (m) => this.show(m),
        });
      }

      show(m) {
        if (!m.a || !m.b) return this.hide();
        if (m.b.bottom < m.scroll.top || m.a.top > m.scroll.bottom) return this.hide();
        const v = this.view;
        if (!this.el) {
          this.el = v.dom.createDiv({ cls: "ecu-highlight-menu" });
          this.el.addEventListener("mousedown", (e) => e.preventDefault());
          this.el.addEventListener("pointerdown", (e) => e.preventDefault());
        }
        this.fill();
        this.el.addClass("is-shown");
        const w = this.el.offsetWidth;
        const h = this.el.offsetHeight;
        const gap = 6;
        let top;
        if (!Platform.isMobile && m.a.top - m.scroll.top > h + gap) top = m.a.top - m.box.top - h - gap;
        else top = m.b.bottom - m.box.top + gap;
        let left = m.a.left - m.box.left;
        left = Math.max(4, Math.min(left, m.box.width - w - 4));
        this.el.style.setProperty("--ecu-highlight-x", `${Math.round(left)}px`);
        this.el.style.setProperty("--ecu-highlight-y", `${Math.round(top)}px`);
      }

      fill() {
        const el = this.el;
        el.empty();
        for (const c of plugin.settings.colors) {
          const btn = el.createEl("button", { cls: "ecu-highlight-menu-btn", attr: { "aria-label": c.name, type: "button" } });
          setSwatch(btn.createSpan({ cls: "ecu-highlight-swatch" }), colorCss(c.color, 1));
          btn.addEventListener("click", () => {
            plugin.applyColor(viewTarget(this.view), c.key);
            this.schedule(0);
          });
        }
        const t0 = viewTarget(this.view);
        if (highlightAt(t0.text, t0.from, t0.to)) {
          el.createDiv({ cls: "ecu-highlight-menu-sep" });
          const rm = el.createEl("button", { cls: "ecu-highlight-menu-btn ecu-highlight-menu-remove", attr: { "aria-label": t("menu.remove"), type: "button" } });
          setIcon(rm, "eraser");
          rm.addEventListener("click", () => {
            plugin.removeAt(viewTarget(this.view));
            this.schedule(0);
          });
        }
      }

      hide() {
        if (this.el) this.el.removeClass("is-shown");
      }

      destroy() {
        this.win.clearTimeout(this.timer);
        this.view.dom.removeEventListener("pointerdown", this.onDown);
        this.view.dom.removeEventListener("keydown", this.onKey);
        this.view.dom.ownerDocument.removeEventListener("pointerup", this.onUp);
        this.view.scrollDOM.removeEventListener("scroll", this.onScroll);
        if (this.el) this.el.remove();
      }
    },
  );
}

class HighlightIndex {
  constructor(plugin) {
    this.app = plugin.app;
    this.files = new Map();
    this.ready = false;
    this.building = null;
    this.subs = new Set();
    this.emit = debounce(() => this.subs.forEach((fn) => fn()), 300, true);
  }

  subscribe(fn) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }

  build() {
    if (this.ready) return Promise.resolve();
    if (!this.building) this.building = this.run();
    return this.building;
  }

  async run() {
    const files = this.app.vault.getMarkdownFiles();
    for (let i = 0; i < files.length; i += 32) await Promise.all(files.slice(i, i + 32).map((f) => this.read(f)));
    this.ready = true;
    this.emit();
  }

  async read(file) {
    let text;
    try {
      text = await this.app.vault.cachedRead(file);
    } catch (e) {
      return;
    }
    this.put(file, text);
  }

  put(file, text) {
    const hs = text.includes("==") || /<mark/i.test(text) ? collectHighlights(text) : [];
    if (hs.length) this.files.set(file.path, { file, hs });
    else this.files.delete(file.path);
  }

  async changed(file) {
    if (!this.building || !(file instanceof TFile) || file.extension !== "md") return;
    await this.read(file);
    this.emit();
  }

  deleted(file) {
    if (this.files.delete(file.path)) this.emit();
  }

  renamed(file, oldPath) {
    const e = this.files.get(oldPath);
    if (!e) return this.changed(file);
    this.files.delete(oldPath);
    this.files.set(file.path, { file, hs: e.hs });
    this.emit();
  }

  entries() {
    return [...this.files.values()].sort((a, b) => a.file.path.localeCompare(b.file.path));
  }
}

class ColorModal extends FuzzySuggestModal {
  constructor(app, plugin, onPick) {
    super(app);
    this.plugin = plugin;
    this.onPick = onPick;
    this.setPlaceholder(t("modal.pick"));
  }

  getItems() {
    return this.plugin.settings.colors;
  }

  getItemText(c) {
    return c.name;
  }

  renderSuggestion(match, el) {
    el.addClass("ecu-highlight-suggestion");
    setSwatch(el.createSpan({ cls: "ecu-highlight-swatch" }), colorCss(match.item.color, 1));
    el.createSpan({ text: match.item.name });
  }

  onChooseItem(c) {
    this.onPick(c);
  }
}

class HighlightsView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.file = null;
    this.noteItems = [];
    this.filter = null;
    this.query = "";
    this.collapsed = new Set();
    this.limits = new Map();
    this.requestRender = debounce(() => this.render(), 150, true);
    this.requestNote = debounce((text) => this.setNoteText(text), 400, true);
  }

  getViewType() {
    return VIEW;
  }

  getDisplayText() {
    return t("view.title");
  }

  getIcon() {
    return ICON;
  }

  async onOpen() {
    const el = this.contentEl;
    el.empty();
    el.addClass("ecu-highlight-panel");
    this.plugin.ensureSheet(el.ownerDocument);
    const bar = el.createDiv({ cls: "ecu-highlight-bar" });
    const seg = bar.createDiv({ cls: "ecu-highlight-scope" });
    this.noteBtn = seg.createEl("button", { text: t("panel.note"), attr: { type: "button" } });
    this.vaultBtn = seg.createEl("button", { text: t("panel.vault"), attr: { type: "button" } });
    this.noteBtn.addEventListener("click", () => this.setScope("note"));
    this.vaultBtn.addEventListener("click", () => this.setScope("vault"));
    const collect = bar.createEl("button", { cls: "clickable-icon ecu-highlight-collect", attr: { "aria-label": t("panel.collect"), type: "button" } });
    setIcon(collect, "file-text");
    collect.addEventListener("click", () => this.plugin.collect(this.plugin.settings.panelScope, this.file));
    const search = el.createDiv({ cls: "ecu-highlight-search" });
    this.searchEl = search.createEl("input", { attr: { type: "search", placeholder: t("panel.search"), spellcheck: "false" } });
    this.searchEl.addEventListener("input", () => {
      this.query = this.searchEl.value.trim().toLowerCase();
      this.limits.clear();
      this.requestRender();
    });
    this.chipsEl = el.createDiv({ cls: "ecu-highlight-chips" });
    this.listEl = el.createDiv({ cls: "ecu-highlight-list" });

    const ws = this.app.workspace;
    this.registerEvent(
      ws.on("active-leaf-change", (leaf) => {
        if (leaf && leaf.view instanceof MarkdownView) this.setFile(leaf.view.file);
      }),
    );
    this.registerEvent(
      ws.on("file-open", (file) => {
        if (file) this.setFile(file);
      }),
    );
    this.registerEvent(
      ws.on("editor-change", (editor, info) => {
        if (info && info.file && this.file && info.file.path === this.file.path) this.requestNote(editor.getValue());
      }),
    );
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (this.file && file.path === this.file.path && !this.openEditor(file)) this.loadNote();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file) => {
        if (file === this.file) this.requestRender();
      }),
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file === this.file) this.setFile(null);
      }),
    );
    this.register(this.plugin.index.subscribe(() => this.plugin.settings.panelScope === "vault" && this.requestRender()));

    const active = ws.getActiveViewOfType(MarkdownView);
    this.setFile(active ? active.file : ws.getActiveFile());
    if (this.plugin.settings.panelScope === "vault") this.plugin.index.build();
  }

  async onClose() {
    this.contentEl.empty();
  }

  openEditor(file) {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const v = leaf.view;
      if (v instanceof MarkdownView && v.file && v.file.path === file.path) return v.editor;
    }
    return null;
  }

  setFile(file) {
    if (file && !(file instanceof TFile && file.extension === "md")) return;
    if (file === this.file && file) return;
    this.file = file;
    this.limits.clear();
    this.loadNote();
  }

  async loadNote() {
    const file = this.file;
    if (!file) {
      this.noteItems = [];
      this.render();
      return;
    }
    const ed = this.openEditor(file);
    const text = ed ? ed.getValue() : await this.app.vault.cachedRead(file);
    if (file === this.file) this.setNoteText(text);
  }

  setNoteText(text) {
    const file = this.file;
    this.noteItems = file ? collectHighlights(text).map((h) => ({ file, h })) : [];
    this.render();
  }

  setScope(scope) {
    this.plugin.settings.panelScope = scope;
    this.plugin.saveSettings();
    this.filter = null;
    this.limits.clear();
    if (scope === "vault") this.plugin.index.build();
    this.render();
  }

  items() {
    if (this.plugin.settings.panelScope === "note") return this.noteItems;
    const out = [];
    for (const e of this.plugin.index.entries()) for (const h of e.hs) out.push({ file: e.file, h });
    return out;
  }

  render() {
    if (!this.listEl) return;
    const s = this.plugin.settings;
    const vault = s.panelScope === "vault";
    this.noteBtn.toggleClass("is-active", !vault);
    this.vaultBtn.toggleClass("is-active", vault);
    this.chipsEl.empty();
    this.listEl.empty();
    if (vault && !this.plugin.index.ready) return this.message(t("panel.indexing"));
    if (!vault && !this.file) return this.message(t("panel.noFile"));
    let items = this.items();
    if (!s.includePlain) items = items.filter((x) => !isPlain(x.h));
    if (!items.length) return this.message(t(vault ? "panel.emptyVault" : "panel.empty"));
    const q = this.query;
    if (q) items = items.filter((x) => x.h.text.toLowerCase().includes(q) || (vault && x.file.basename.toLowerCase().includes(q)));
    const groups = this.plugin.groupItems(items);
    if (this.filter && !groups.some((g) => g.id === this.filter)) this.filter = null;
    this.chip(t("panel.all"), null, items.length, null);
    for (const g of groups) this.chip(g.label, g.id, g.items.length, g.swatch);
    if (!items.length) return this.message(t("panel.noMatch"));
    for (const g of groups) {
      if (this.filter && g.id !== this.filter) continue;
      this.renderGroup(g, vault);
    }
  }

  message(text) {
    this.listEl.createDiv({ cls: "ecu-highlight-empty", text });
  }

  chip(label, id, n, swatch) {
    const c = this.chipsEl.createEl("button", { cls: "ecu-highlight-chip", attr: { type: "button" } });
    c.toggleClass("is-active", this.filter === id);
    if (id) setSwatch(c.createSpan({ cls: "ecu-highlight-swatch" }), swatch);
    c.createSpan({ text: label });
    c.createSpan({ cls: "ecu-highlight-count", text: String(n) });
    c.addEventListener("click", () => {
      this.filter = this.filter === id ? null : id;
      this.render();
    });
  }

  renderGroup(g, vault) {
    const box = this.listEl.createDiv({ cls: "ecu-highlight-group" });
    const head = box.createDiv({ cls: "ecu-highlight-group-head" });
    const fold = head.createSpan({ cls: "ecu-highlight-fold" });
    const closed = this.collapsed.has(g.id);
    setIcon(fold, closed ? "chevron-right" : "chevron-down");
    setSwatch(head.createSpan({ cls: "ecu-highlight-swatch" }), g.swatch);
    head.createSpan({ cls: "ecu-highlight-group-name", text: g.label });
    head.createSpan({ cls: "ecu-highlight-count", text: String(g.items.length) });
    head.addEventListener("click", () => {
      if (this.collapsed.has(g.id)) this.collapsed.delete(g.id);
      else this.collapsed.add(g.id);
      this.render();
    });
    if (closed) return;
    const limit = this.limits.get(g.id) || PAGE;
    for (const x of g.items.slice(0, limit)) this.renderItem(box, x, g.swatch, vault);
    if (g.items.length > limit) {
      const more = box.createEl("button", { cls: "ecu-highlight-more", text: t("panel.more", { n: Math.min(PAGE, g.items.length - limit) }), attr: { type: "button" } });
      more.addEventListener("click", () => {
        this.limits.set(g.id, limit + PAGE);
        this.render();
      });
    }
  }

  renderItem(box, x, swatch, vault) {
    const it = box.createDiv({ cls: "ecu-highlight-item", attr: { tabindex: "0" } });
    setSwatch(it, swatch);
    it.createDiv({ cls: "ecu-highlight-text", text: x.h.text.replace(/\s+/g, " ").trim() });
    const meta = [];
    if (vault) meta.push(x.file.basename);
    if (x.h.heading) meta.push(x.h.heading);
    else if (!vault) meta.push(t("panel.line", { n: x.h.line + 1 }));
    it.createDiv({ cls: "ecu-highlight-meta", text: meta.join(" › ") });
    const go = () => this.plugin.jump(x.file, x.h);
    it.addEventListener("click", go);
    it.addEventListener("keydown", (e) => {
      if (e.key === "Enter") go();
    });
  }
}

class HighlightSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const p = this.plugin;
    const s = p.settings;
    containerEl.empty();
    new Setting(containerEl)
      .setName(t("common.language"))
      .setDesc(t("set.uiLangDesc"))
      .addDropdown((d) =>
        d
          .addOption("auto", t("set.uiLangAuto"))
          .addOption("en", t("set.uiLangEn"))
          .addOption("tr", t("set.uiLangTr"))
          .setValue(s.uiLang)
          .onChange(async (v) => {
            s.uiLang = v;
            uiLang = resolveUiLang(v);
            await p.saveSettings();
            new Notice(t("notice.langChanged"));
            this.display();
          }),
      );
    new Setting(containerEl)
      .setName(t("set.menu"))
      .setDesc(t("set.menuDesc"))
      .addToggle((tg) =>
        tg.setValue(s.floatingMenu).onChange(async (v) => {
          s.floatingMenu = v;
          await p.saveSettings();
        }),
      );
    new Setting(containerEl)
      .setName(t("set.format"))
      .setDesc(t("set.formatDesc"))
      .addDropdown((d) =>
        d
          .addOption("class", t("set.formatClass"))
          .addOption("inline", t("set.formatInline"))
          .setValue(s.format)
          .onChange(async (v) => {
            s.format = v;
            await p.saveSettings();
          }),
      );
    new Setting(containerEl)
      .setName(t("set.opacity"))
      .setDesc(t("set.opacityDesc"))
      .addSlider((sl) =>
        sl
          .setLimits(0.1, 0.9, 0.05)
          .setValue(s.opacity)
          .setDynamicTooltip()
          .onChange(async (v) => {
            s.opacity = clampAlpha(v);
            await p.colorsChanged();
          }),
      );
    new Setting(containerEl)
      .setName(t("set.plain"))
      .setDesc(t("set.plainDesc"))
      .addToggle((tg) =>
        tg.setValue(s.includePlain).onChange(async (v) => {
          s.includePlain = v;
          await p.saveSettings();
          p.refreshViews();
        }),
      );
    new Setting(containerEl)
      .setName(t("set.folder"))
      .setDesc(t("set.folderDesc"))
      .addText((tx) =>
        tx.setValue(s.summaryFolder).onChange(async (v) => {
          s.summaryFolder = v.trim();
          await p.saveSettings();
        }),
      );

    new Setting(containerEl).setName(t("set.colors")).setDesc(t("set.colorsDesc")).setHeading();
    s.colors.forEach((c, i) => this.colorRow(c, i));
    new Setting(containerEl).addButton((b) =>
      b.setButtonText(t("set.add")).onClick(async () => {
        const used = new Set(s.colors.map((x) => x.color));
        const color = THEME_COLORS.find((x) => !used.has(x)) || "yellow";
        const name = t("color.new");
        s.colors.push({ key: slugKey(name, s.colors.map((x) => x.key)), name, color });
        await p.colorsChanged();
        this.display();
      }),
    );
  }

  colorRow(c, i) {
    const p = this.plugin;
    const list = p.settings.colors;
    const row = new Setting(this.containerEl).setClass("ecu-highlight-color-row");
    row.nameEl.empty();
    const sw = row.nameEl.createSpan({ cls: "ecu-highlight-swatch" });
    setSwatch(sw, colorCss(c.color, 1));
    const label = row.nameEl.createSpan({ text: c.name });
    row.setDesc(`ecu-hl-${c.key}`);
    row.addText((tx) =>
      tx
        .setPlaceholder(t("set.colorName"))
        .setValue(c.name)
        .onChange(async (v) => {
          c.name = v.trim() || c.key;
          label.setText(c.name);
          await p.colorsChanged();
        }),
    );
    row.addDropdown((d) => {
      for (const k of THEME_COLORS) d.addOption(k, t(`theme.${k}`));
      d.addOption("custom", t("theme.custom"));
      d.setValue(isThemeColor(c.color) ? c.color : "custom");
      d.onChange(async (v) => {
        c.color = v === "custom" ? "#ffd000" : v;
        await p.colorsChanged();
        this.display();
      });
    });
    if (!isThemeColor(c.color)) {
      row.addColorPicker((cp) =>
        cp.setValue(c.color).onChange(async (v) => {
          const hex = normalizeHex(v);
          if (!hex) return;
          c.color = hex;
          setSwatch(sw, colorCss(hex, 1));
          await p.colorsChanged();
        }),
      );
    }
    const move = async (d) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      await p.colorsChanged();
      this.display();
    };
    row.addExtraButton((b) =>
      b
        .setIcon("arrow-up")
        .setTooltip(t("set.moveUp"))
        .setDisabled(i === 0)
        .onClick(() => move(-1)),
    );
    row.addExtraButton((b) =>
      b
        .setIcon("arrow-down")
        .setTooltip(t("set.moveDown"))
        .setDisabled(i === list.length - 1)
        .onClick(() => move(1)),
    );
    row.addExtraButton((b) =>
      b
        .setIcon("trash-2")
        .setTooltip(t("set.delete"))
        .setDisabled(list.length <= 1)
        .onClick(async () => {
          if (list.length <= 1) return;
          list.splice(i, 1);
          await p.colorsChanged();
          this.display();
        }),
    );
  }
}

module.exports = class EcuHighlight extends Plugin {
  async onload() {
    const data = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULTS, data);
    uiLang = resolveUiLang(this.settings.uiLang);
    const colors = sanitizeColors(this.settings.colors);
    this.settings.colors = colors.length ? colors : defaultColors();
    this.settings.opacity = clampAlpha(this.settings.opacity);
    if (this.settings.format !== "inline") this.settings.format = "class";
    if (this.settings.panelScope !== "vault") this.settings.panelScope = "note";

    this.sheets = new Map();
    this.cssText = buildCss(this.settings.colors, this.settings.opacity);
    this.ensureSheet(document);
    this.commandKeys = new Set();
    this.index = new HighlightIndex(this);

    this.registerView(VIEW, (leaf) => new HighlightsView(leaf, this));
    this.registerEditorExtension([sourceDecorations(this), floatingMenu(this)]);
    this.registerMarkdownPostProcessor((el) => this.ensureSheet(el.ownerDocument));
    this.addRibbonIcon(ICON, t("cmd.open"), () => this.openPanel());

    this.addCommand({ id: "open-panel", name: t("cmd.open"), callback: () => this.openPanel() });
    for (const c of this.settings.colors) this.registerColorCommand(c);
    this.addCommand({
      id: "highlight-pick",
      name: t("cmd.pick"),
      editorCallback: (editor) => new ColorModal(this.app, this, (c) => this.applyColor(editorTarget(editor), c.key)).open(),
    });
    this.addCommand({
      id: "remove-highlight",
      name: t("cmd.remove"),
      editorCallback: (editor) => this.removeAt(editorTarget(editor)),
    });
    this.addCommand({
      id: "cycle-highlight",
      name: t("cmd.cycle"),
      editorCallback: (editor) => this.cycle(editorTarget(editor)),
    });
    this.addCommand({ id: "collect-note", name: t("cmd.collectNote"), callback: () => this.collect("note") });
    this.addCommand({ id: "collect-vault", name: t("cmd.collectVault"), callback: () => this.collect("vault") });

    const ws = this.app.workspace;
    this.registerEvent(ws.on("editor-menu", (menu, editor) => this.editorMenu(menu, editor)));
    this.registerEvent(ws.on("window-open", (win) => this.ensureSheet(win.doc)));
    this.registerEvent(ws.on("window-close", (win) => this.sheets.delete(win.doc)));
    const vault = this.app.vault;
    this.registerEvent(vault.on("modify", (f) => this.index.changed(f)));
    this.registerEvent(vault.on("create", (f) => this.index.changed(f)));
    this.registerEvent(vault.on("delete", (f) => this.index.deleted(f)));
    this.registerEvent(vault.on("rename", (f, old) => this.index.renamed(f, old)));
    this.addSettingTab(new HighlightSettings(this.app, this));
  }

  onunload() {
    for (const [doc, sheet] of this.sheets) {
      try {
        doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((x) => x !== sheet);
      } catch (e) {
        continue;
      }
    }
    this.sheets.clear();
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  ensureSheet(doc) {
    if (!doc || this.sheets.has(doc)) return;
    const win = doc.defaultView;
    if (!win || typeof win.CSSStyleSheet !== "function" || !Array.isArray(doc.adoptedStyleSheets)) return;
    try {
      const sheet = new win.CSSStyleSheet();
      sheet.replaceSync(this.cssText);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      this.sheets.set(doc, sheet);
    } catch (e) {
      this.sheets.set(doc, null);
    }
  }

  async colorsChanged() {
    await this.saveSettings();
    this.cssText = buildCss(this.settings.colors, this.settings.opacity);
    for (const sheet of this.sheets.values()) {
      if (sheet) sheet.replaceSync(this.cssText);
    }
    for (const c of this.settings.colors) this.registerColorCommand(c);
    this.refreshViews();
  }

  registerColorCommand(c) {
    if (this.commandKeys.has(c.key)) return;
    this.commandKeys.add(c.key);
    const key = c.key;
    this.addCommand({
      id: `highlight-${key}`,
      name: t("cmd.highlightWith", { name: c.name }),
      editorCheckCallback: (checking, editor) => {
        if (!this.colorByKey(key)) return false;
        if (!checking) this.applyColor(editorTarget(editor), key);
        return true;
      },
    });
  }

  colorByKey(key) {
    return this.settings.colors.find((c) => c.key === key) || null;
  }

  applyColor(target, key) {
    const c = this.colorByKey(key);
    if (!c) return;
    const open = openTag(c, this.settings.format, this.settings.opacity);
    let r = applyHighlight(target.text, target.from, target.to, open);
    if (!r && target.from === target.to) {
      const w = wordRange(target.text, target.from);
      if (w) r = applyHighlight(target.text, w[0], w[1], open);
    }
    if (!r) {
      new Notice(t("notice.nothing"));
      return;
    }
    target.apply(r);
  }

  removeAt(target) {
    const r = removeHighlight(target.text, target.from, target.to);
    if (!r) {
      new Notice(t("notice.noHighlight"));
      return;
    }
    target.apply(r);
  }

  cycle(target) {
    const h = highlightAt(target.text, target.from, target.to);
    const list = this.settings.colors;
    if (!h) {
      new Notice(t("notice.noHighlight"));
      return;
    }
    const i = h.kind === "ecu" ? list.findIndex((c) => c.key === h.key) : -1;
    const next = list[(i + 1) % list.length];
    const r = applyHighlight(target.text, h.innerFrom, h.innerFrom, openTag(next, this.settings.format, this.settings.opacity));
    if (r) target.apply(r);
  }

  editorMenu(menu, editor) {
    const now = editorTarget(editor);
    const under = highlightAt(now.text, now.from, now.to);
    menu.addItem((item) => {
      item.setTitle(t("menu.highlight")).setIcon(ICON).setSection("selection");
      const sub = typeof item.setSubmenu === "function" ? item.setSubmenu() : null;
      if (sub) this.fillColorMenu(sub, editor);
      else
        item.onClick((evt) => {
          const m = new Menu();
          this.fillColorMenu(m, editor);
          if (evt instanceof MouseEvent) m.showAtMouseEvent(evt);
          else m.showAtPosition({ x: 0, y: 0 });
        });
    });
    if (under) {
      menu.addItem((item) =>
        item
          .setTitle(t("menu.next"))
          .setIcon("palette")
          .setSection("selection")
          .onClick(() => this.cycle(editorTarget(editor))),
      );
      menu.addItem((item) =>
        item
          .setTitle(t("menu.remove"))
          .setIcon("eraser")
          .setSection("selection")
          .onClick(() => this.removeAt(editorTarget(editor))),
      );
    }
  }

  fillColorMenu(menu, editor) {
    for (const c of this.settings.colors) {
      menu.addItem((item) => {
        const frag = createFragment();
        setSwatch(frag.createSpan({ cls: "ecu-highlight-swatch ecu-highlight-menu-swatch" }), colorCss(c.color, 1));
        frag.appendText(c.name);
        item.setTitle(frag).onClick(() => this.applyColor(editorTarget(editor), c.key));
      });
    }
  }

  groupItems(items) {
    const colors = this.settings.colors;
    const map = new Map();
    for (const c of colors) map.set(c.key, { id: c.key, label: c.name, swatch: colorCss(c.color, 1), items: [] });
    const extra = new Map();
    let plain = null;
    for (const x of items) {
      const g = groupOf(x.h, colors);
      if (map.has(g.id)) {
        map.get(g.id).items.push(x);
        continue;
      }
      if (g.id === "plain") {
        if (!plain) plain = { id: "plain", label: t("group.plain"), swatch: FALLBACK_SWATCH, items: [] };
        plain.items.push(x);
        continue;
      }
      if (!extra.has(g.id)) {
        let label = g.label || g.key;
        let swatch = g.color || null;
        if (g.id.startsWith("hltr:")) {
          label = `Highlightr · ${g.label}`;
          if (isThemeColor(g.key)) swatch = colorCss(g.key, 1);
        } else if (g.id.startsWith("style:")) label = `Highlightr · ${g.label}`;
        else label = t("group.unknown", { name: g.key });
        extra.set(g.id, { id: g.id, label, swatch: swatch || FALLBACK_SWATCH, items: [] });
      }
      extra.get(g.id).items.push(x);
    }
    const out = [...map.values(), ...extra.values()];
    if (plain) out.push(plain);
    return out.filter((g) => g.items.length);
  }

  views() {
    return this.app.workspace
      .getLeavesOfType(VIEW)
      .map((l) => l.view)
      .filter((v) => v instanceof HighlightsView);
  }

  refreshViews() {
    for (const v of this.views()) v.render();
  }

  async openPanel() {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = ws.getRightLeaf(false);
      if (!leaf) return;
      await leaf.setViewState({ type: VIEW, active: true });
    }
    ws.revealLeaf(leaf);
  }

  editorFor(file) {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const v = leaf.view;
      if (v instanceof MarkdownView && v.file && v.file.path === file.path) return v.editor;
    }
    return null;
  }

  async textOf(file) {
    const ed = this.editorFor(file);
    return ed ? ed.getValue() : this.app.vault.cachedRead(file);
  }

  async jump(file, h) {
    const ws = this.app.workspace;
    let leaf = ws.getLeavesOfType("markdown").find((l) => l.view instanceof MarkdownView && l.view.file && l.view.file.path === file.path);
    if (!leaf) {
      leaf = ws.getLeaf(false);
      await leaf.openFile(file);
    }
    ws.setActiveLeaf(leaf, { focus: true });
    const view = leaf.view;
    if (!(view instanceof MarkdownView)) return;
    const text = view.editor.getValue();
    const now = collectHighlights(text);
    let target = now.find((x) => x.from === h.from && x.text === h.text);
    if (!target) {
      const same = now.filter((x) => x.text === h.text);
      same.sort((a, b) => Math.abs(a.from - h.from) - Math.abs(b.from - h.from));
      target = same[0] || h;
    }
    if (view.getMode() === "source") {
      const ed = view.editor;
      const max = text.length;
      const from = ed.offsetToPos(Math.min(target.innerFrom, max));
      const to = ed.offsetToPos(Math.min(target.innerTo, max));
      ed.setSelection(from, to);
      ed.scrollIntoView({ from, to }, true);
      ed.focus();
    } else {
      view.previewMode.applyScroll(target.line);
    }
  }

  async collect(scope, file) {
    let sets;
    let source = null;
    if (scope === "vault") {
      await this.index.build();
      sets = this.index.entries();
    } else {
      const active = this.app.workspace.getActiveViewOfType(MarkdownView);
      source = file || (active && active.file) || this.app.workspace.getActiveFile();
      if (!source || source.extension !== "md") {
        new Notice(t("notice.noNote"));
        return;
      }
      sets = [{ file: source, hs: collectHighlights(await this.textOf(source)) }];
    }
    const items = [];
    for (const e of sets) for (const h of e.hs) if (this.settings.includePlain || !isPlain(h)) items.push({ file: e.file, h });
    if (!items.length) {
      new Notice(t("notice.noHighlights"));
      return;
    }
    const folder = this.settings.summaryFolder ? normalizePath(this.settings.summaryFolder) : "";
    const base = scope === "vault" ? t("summary.vaultFile") : t("summary.noteFile", { name: source.basename });
    const title = scope === "vault" ? t("summary.vaultTitle") : t("summary.noteTitle", { name: source.basename });
    const vault = this.app.vault;
    const pathFor = (n) => normalizePath(folder ? `${folder}/${n}.md` : `${n}.md`);
    let path = pathFor(base);
    let existing = vault.getAbstractFileByPath(path);
    for (let n = 2; existing && !(existing instanceof TFile && (await this.isSummary(existing))); n++) {
      path = pathFor(`${base} ${n}`);
      existing = vault.getAbstractFileByPath(path);
    }
    const groups = this.groupItems(items).map((g) => ({
      label: g.label,
      items: g.items.map((x) => {
        const sub = headingSubpath(x.h.heading);
        const alias = scope === "vault" ? (x.h.heading ? `${x.file.basename} › ${x.h.heading}` : undefined) : x.h.heading || undefined;
        return { text: x.h.text, link: this.app.fileManager.generateMarkdownLink(x.file, path, sub, alias) };
      }),
    }));
    const md = buildSummary(title, groups);
    let out;
    if (existing instanceof TFile) {
      await vault.modify(existing, md);
      out = existing;
    } else {
      if (folder && !vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
      out = await vault.create(path, md);
    }
    await this.app.workspace.getLeaf(false).openFile(out);
    new Notice(t("notice.collected", { n: items.length, name: out.basename }));
  }

  async isSummary(file) {
    const fm = this.app.metadataCache.getFileCache(file);
    if (fm && fm.frontmatter && fm.frontmatter["ecu-highlight"] === "summary") return true;
    const text = await this.app.vault.cachedRead(file);
    return /^---\r?\n(?:[^\n]*\n)*?ecu-highlight:\s*summary\s*\r?\n(?:[^\n]*\n)*?---/.test(text);
  }
};
