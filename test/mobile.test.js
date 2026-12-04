// CVora mobile tests — the editor preview must fit a phone screen.
// Run: node --test test/mobile.test.js
// Loads the real editor.js in a vm sandbox with a stubbed DOM and opens a
// resume with the preview container at phone width (340px) and at desktop
// width (1200px), then checks the fitted zoom and the scaled holder size.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const JS_DIR = path.join(__dirname, "..", "js");

function makeElement() {
  const el = {
    children: [],
    className: "",
    _html: "",
    value: "",
    textContent: "",
    dataset: {},
    offsetWidth: 794,
    offsetHeight: 1123,
    clientWidth: 0,
    clientHeight: 0,
    style: {
      _props: {},
      setProperty: function (k, v) { this._props[k] = String(v); }
    },
    classList: {
      add: function () {},
      remove: function () {},
      toggle: function () {},
      contains: function () { return false; }
    },
    addEventListener: function () {},
    removeEventListener: function () {},
    appendChild: function (c) { el.children.push(c); return c; },
    querySelector: function () { return makeElement(); },
    querySelectorAll: function () { return []; },
    getAttribute: function () { return null; },
    setAttribute: function () {},
    focus: function () {},
    click: function () {}
  };
  Object.defineProperty(el, "innerHTML", {
    get: function () { return el._html; },
    set: function (v) { el._html = String(v); }
  });
  return el;
}

function fakeLocalStorage() {
  const store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    key: (i) => Object.keys(store)[i] || null,
    get length() { return Object.keys(store).length; }
  };
}

function loadApp() {
  const listeners = {};
  const els = {};
  const window = {
    addEventListener: function (type, fn) { listeners[type] = fn; },
    CvoraApp: { showView: function () {}, toast: function () {} }
  };
  const document = {
    createElement: function () { return makeElement(); },
    getElementById: function (id) {
      if (!els[id]) els[id] = makeElement();
      return els[id];
    },
    querySelector: function () { return makeElement(); },
    querySelectorAll: function () { return []; }
  };
  const sandbox = {
    window, document,
    localStorage: fakeLocalStorage(),
    console, setTimeout, clearTimeout
  };
  vm.createContext(sandbox);
  for (const file of ["templates.js", "store.js", "render.js", "editor.js"]) {
    vm.runInContext(fs.readFileSync(path.join(JS_DIR, file), "utf8"), sandbox);
  }
  return { window, document, els, listeners };
}

function scaleOf(transform) {
  const m = /scale\(([0-9.]+)\)/.exec(transform || "");
  return m ? parseFloat(m[1]) : NaN;
}
function pxOf(v) { return parseFloat(String(v).replace("px", "")); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("editor preview auto-fits a 340px phone screen on open", async () => {
  const { window, document } = loadApp();
  const r = window.CvoraBlankResume();
  window.CvoraStore.saveResume(r);
  const scroll = document.getElementById("previewScroll");
  scroll.clientWidth = 340;
  window.CvoraEditor.open(r.id);
  await sleep(150);
  const holder = document.getElementById("previewScale");
  const expectedZoom = (340 - 48) / 794;
  const got = scaleOf(holder.style.transform);
  assert.ok(Math.abs(got - expectedZoom) < 0.001, "zoom fits the phone, got " + got);
  assert.ok(Math.abs(pxOf(holder.style.width) - 794 * expectedZoom) < 1, "holder width is the scaled A4 width");
  assert.ok(Math.abs(pxOf(holder.style.height) - 1123 * expectedZoom) < 1, "holder height is the scaled A4 height");
});

test("editor preview stays full size on a 1200px desktop screen", async () => {
  const { window, document } = loadApp();
  const r = window.CvoraBlankResume();
  window.CvoraStore.saveResume(r);
  const scroll = document.getElementById("previewScroll");
  scroll.clientWidth = 1200;
  window.CvoraEditor.open(r.id);
  await sleep(150);
  const holder = document.getElementById("previewScale");
  assert.equal(scaleOf(holder.style.transform), 1, "no shrink on desktop");
  assert.ok(Math.abs(pxOf(holder.style.width) - 794) < 1);
  assert.ok(Math.abs(pxOf(holder.style.height) - 1123) < 1);
});

test("rotating to a narrow screen refits the preview", async () => {
  const { window, document, listeners } = loadApp();
  const r = window.CvoraBlankResume();
  window.CvoraStore.saveResume(r);
  const scroll = document.getElementById("previewScroll");
  scroll.clientWidth = 1200;
  window.CvoraEditor.bindOnce();
  window.CvoraEditor.open(r.id);
  await sleep(150);
  const holder = document.getElementById("previewScale");
  assert.equal(scaleOf(holder.style.transform), 1, "starts at full zoom on desktop");
  scroll.clientWidth = 340;
  assert.ok(typeof listeners.resize === "function", "resize listener is bound");
  listeners.resize();
  await sleep(300);
  const expectedZoom = (340 - 48) / 794;
  assert.ok(Math.abs(scaleOf(holder.style.transform) - expectedZoom) < 0.001, "resize refits the preview");
});
