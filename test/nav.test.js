// CVora nav tests — the burger menu carries Log out on mobile, and the
// signed-in nav state toggles it alongside the top-bar button.
// Run: node --test test/nav.test.js
// Loads the real app.js in a vm sandbox with a stubbed DOM built from the
// real index.html ids: getElementById returns null for an id that is not in
// the HTML, so a typo in the wiring fails loudly instead of breaking the
// live app on load.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const JS_DIR = path.join(ROOT, "js");

function makeElement() {
  const classes = new Set();
  const listeners = {};
  const el = {
    children: [],
    className: "",
    _html: "",
    value: "",
    textContent: "",
    dataset: {},
    offsetWidth: 0,
    offsetHeight: 0,
    clientWidth: 0,
    clientHeight: 0,
    style: {
      _props: {},
      setProperty: function (k, v) { this._props[k] = String(v); }
    },
    classList: {
      add: function (c) { classes.add(c); },
      remove: function (c) { classes.delete(c); },
      toggle: function (c, force) {
        if (force === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); }
        else if (force) { classes.add(c); } else { classes.delete(c); }
      },
      contains: function (c) { return classes.has(c); },
      _has: function (c) { return classes.has(c); }
    },
    addEventListener: function (type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    removeEventListener: function () {},
    appendChild: function (c) { el.children.push(c); return c; },
    querySelector: function () { return makeElement(); },
    querySelectorAll: function () { return []; },
    getAttribute: function () { return null; },
    setAttribute: function () {},
    focus: function () {},
    click: function () {},
    _listeners: listeners,
    _classes: classes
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

function loadApp(presetUser) {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const knownIds = new Set();
  for (const m of html.matchAll(/id="([^"]+)"/g)) knownIds.add(m[1]);
  const els = {};
  const docListeners = {};
  const window = {
    addEventListener: function () {},
    location: { hash: "", href: "https://example.test/" },
    print: function () {}
  };
  const document = {
    createElement: function () { return makeElement(); },
    getElementById: function (id) {
      if (!knownIds.has(id)) return null;
      if (!els[id]) els[id] = makeElement();
      return els[id];
    },
    querySelector: function () { return makeElement(); },
    querySelectorAll: function () { return []; },
    addEventListener: function (type, fn) { docListeners[type] = fn; },
    documentElement: makeElement()
  };
  const sandbox = {
    window, document,
    localStorage: fakeLocalStorage(),
    console, setTimeout, clearTimeout,
    requestAnimationFrame: function (fn) { fn(); }
  };
  vm.createContext(sandbox);
  for (const file of ["templates.js", "store.js", "render.js", "editor.js", "export.js", "cloud.js", "app.js"]) {
    vm.runInContext(fs.readFileSync(path.join(JS_DIR, file), "utf8"), sandbox);
  }
  if (presetUser) sandbox.window.CvoraStore.user = presetUser;
  assert.equal(typeof docListeners.DOMContentLoaded, "function", "init binds DOMContentLoaded");
  docListeners.DOMContentLoaded();
  return { window, document, els };
}

test("nav logout link exists in the HTML and is wired on init", () => {
  const { document } = loadApp(null);
  const link = document.getElementById("navLogoutLink");
  assert.ok(link, "navLogoutLink is in index.html");
  assert.ok(link.classList._has("hidden"), "logged out: the menu Log out stays hidden");
  assert.ok((link._listeners.click || []).length >= 1, "a click handler is bound to the menu Log out");
});

test("signed in: menu Log out shows, top-bar Log in hides", () => {
  const { document } = loadApp({ name: "Test User", email: "test@example.com" });
  const link = document.getElementById("navLogoutLink");
  assert.ok(!link.classList._has("hidden"), "signed in: the menu Log out shows");
  assert.ok(!document.getElementById("btnLogout").classList._has("hidden"), "signed in: top-bar Log out shows");
  assert.ok(document.getElementById("btnLogin").classList._has("hidden"), "signed in: Log in hides");
  assert.ok(document.getElementById("btnSignup").classList._has("hidden"), "signed in: Sign up hides");
});
