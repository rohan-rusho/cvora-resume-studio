// CVora template render tests — all 108 templates render, plus the four
// v1.4.0 signature themes and the four v1.7.0 icon templates produce their
// distinctive markup.
// Run: node --test test/templates.test.js
// No jsdom here: a minimal document stub covers what render.js needs
// (createElement, className, style.setProperty, innerHTML, appendChild).
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const JS_DIR = path.join(__dirname, "..", "js");
const PHOTO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10'%3E%3Crect width='10' height='10' fill='%234f46e5'/%3E%3C/svg%3E";

function makeElement(tag) {
  const el = {
    tagName: String(tag).toUpperCase(),
    children: [],
    className: "",
    _html: "",
    style: {
      _props: {},
      setProperty: function (k, v) { this._props[k] = String(v); }
    },
    classList: {
      add: function (c) { el.className += (el.className ? " " : "") + c; }
    },
    appendChild: function (c) { el.children.push(c); return c; }
  };
  Object.defineProperty(el, "innerHTML", {
    get: function () { return el._html; },
    set: function (v) { el._html = String(v); }
  });
  return el;
}

function fakeLocalStorage(seed) {
  const store = Object.assign({}, seed || {});
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    key: (i) => Object.keys(store)[i] || null,
    get length() { return Object.keys(store).length; }
  };
}

function loadApp() {
  const localStorage = fakeLocalStorage();
  const window = {};
  const sandbox = {
    window,
    localStorage,
    console,
    document: { createElement: makeElement }
  };
  vm.createContext(sandbox);
  for (const file of ["templates.js", "store.js", "render.js"]) {
    vm.runInContext(fs.readFileSync(path.join(JS_DIR, file), "utf8"), sandbox);
  }
  return sandbox.window;
}

function sampleWithPhoto(window) {
  const r = window.CvoraSampleResume();
  r.personal.photo = PHOTO;
  return r;
}

test("all 108 templates render without throwing", () => {
  const window = loadApp();
  assert.equal(window.CVORA_TEMPLATES.length, 108);
  const ids = new Set();
  for (const t of window.CVORA_TEMPLATES) {
    assert.ok(t.id && !ids.has(t.id), "duplicate template id: " + t.id);
    ids.add(t.id);
    const r = window.CvoraSampleResume();
    r.templateId = t.id;
    const doc = window.CvoraRender.render(r, {});
    assert.ok(doc.className.includes("layout-" + t.layout), t.id + " layout class");
    assert.ok(doc.className.includes("header-" + t.header), t.id + " header class");
    assert.ok(doc.innerHTML.length > 500, t.id + " renders content");
    assert.ok(doc.innerHTML.includes("Ayesha Rahman"), t.id + " renders the sample name");
  }
});

test("emerald-band: green banner, boxed headings, GPA pill", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "emerald-band";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(doc.className.includes("header-banner"));
  assert.ok(doc.className.includes("heading-boxed"));
  assert.equal(doc.style._props["--cv-accent"], "#166534");
  assert.ok(doc.innerHTML.includes("cv-gpa-pill"), "GPA renders as a pill");
  assert.ok(doc.innerHTML.includes("GPA 3.8"));
});

test("heritage-classic: kicker above the name, photo on the right", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "heritage-classic";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(doc.innerHTML.includes('<p class="cv-kicker">Curriculum Vitae</p>'));
  const photoAt = doc.innerHTML.indexOf("cv-photo");
  const nameAt = doc.innerHTML.indexOf("cv-name");
  assert.ok(photoAt > nameAt, "photo comes after the name in the header");
  assert.ok(doc.className.includes("font-serif"));
});

test("navy-sidebar: dark sidebar, photo inside it, teal headings, GPA pill", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "navy-sidebar";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(doc.className.includes("side-dark"));
  assert.ok(doc.className.includes("layout-side-l"));
  assert.equal(doc.style._props["--cv-sidebar-bg"], "#1e293b");
  assert.ok(doc.innerHTML.includes("cv-side-photo"), "photo sits in the sidebar");
  assert.ok(doc.innerHTML.includes("cv-gpa-pill"));
  assert.ok(doc.innerHTML.includes('<p class="cv-kicker">Curriculum Vitae</p>'));
  // the photo must not also appear in the header
  const header = doc.innerHTML.slice(0, doc.innerHTML.indexOf("<aside"));
  assert.ok(!header.includes("cv-photo"), "header has no photo when it lives in the sidebar");
});

test("midnight-band: navy banner, photo on the right", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "midnight-band";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(doc.className.includes("header-banner"));
  assert.equal(doc.style._props["--cv-accent"], "#172554");
  const photoAt = doc.innerHTML.indexOf("cv-photo");
  const nameAt = doc.innerHTML.indexOf("cv-name");
  assert.ok(photoAt > nameAt, "photo comes after the name in the banner");
});

test("vivid-pop: violet banner, section icons, rainbow skill chips", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "vivid-pop";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(doc.className.includes("header-banner"));
  assert.equal(doc.style._props["--cv-accent"], "#7c3aed");
  assert.ok(doc.innerHTML.includes('<svg class="cv-ico"'), "section headings carry icons");
  assert.ok(doc.innerHTML.includes("chip-c0") && doc.innerHTML.includes("chip-c4"), "chips cycle five colours");
  assert.ok(doc.innerHTML.includes('<p class="cv-kicker">Creative Portfolio</p>'));
});

test("color-block: dark teal sidebar, amber accent, icons, dots", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "color-block";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(doc.className.includes("side-dark"));
  assert.equal(doc.style._props["--cv-sidebar-bg"], "#134e4a");
  assert.equal(doc.style._props["--cv-accent"], "#f59e0b");
  assert.ok(doc.innerHTML.includes('<svg class="cv-ico"'), "icon headings in the sidebar too");
  assert.ok(doc.innerHTML.includes("cv-skill-dot"), "dots skill style kept");
  assert.ok(doc.innerHTML.includes("cv-side-photo"), "photo sits in the sidebar");
});

test("sunset-creative: orange banner, rainbow chips, photo on the right", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "sunset-creative";
  const doc = window.CvoraRender.render(r, {});
  assert.equal(doc.style._props["--cv-accent"], "#ea580c");
  assert.ok(doc.innerHTML.includes("chip-c2"), "rainbow chips present");
  assert.ok(doc.innerHTML.includes('<svg class="cv-ico"'));
  const photoAt = doc.innerHTML.indexOf("cv-photo");
  const nameAt = doc.innerHTML.indexOf("cv-name");
  assert.ok(photoAt > nameAt, "photo comes after the name in the banner");
});

test("icon-studio: cyan accent, icon headings, skill bars", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "icon-studio";
  const doc = window.CvoraRender.render(r, {});
  assert.equal(doc.style._props["--cv-accent"], "#0891b2");
  assert.ok(doc.innerHTML.includes('<svg class="cv-ico"'));
  assert.ok(doc.innerHTML.includes("cv-skill-bar"), "bars skill style kept");
});

test("existing templates are unchanged by the v1.4.0 features", () => {
  const window = loadApp();
  const r = sampleWithPhoto(window);
  r.templateId = "executive-classic";
  const doc = window.CvoraRender.render(r, {});
  assert.ok(!doc.innerHTML.includes("cv-kicker"), "no kicker without the template field");
  assert.ok(!doc.className.includes("side-dark"), "no dark sidebar without the template field");
  assert.ok(!doc.innerHTML.includes("cv-gpa-pill"), "no GPA pill without the template field");
  assert.ok(!doc.innerHTML.includes("cv-side-photo"), "no sidebar photo without the template field");
  assert.ok(doc.innerHTML.includes("GPA: 3.8"), "plain GPA text is kept");
  assert.ok(!doc.innerHTML.includes("<svg"), "no section icons without the template field");
});
