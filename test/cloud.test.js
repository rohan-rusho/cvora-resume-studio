// CVora cloud sync tests — mocked Supabase client, no network.
// Run: node --test test/cloud.test.js
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const CLOUD_SRC = fs.readFileSync(path.join(__dirname, "..", "js", "cloud.js"), "utf8");

function fakeLocalStorage(seed) {
  const store = Object.assign({}, seed || {});
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    key: (i) => Object.keys(store)[i] || null,
    get length() { return Object.keys(store).length; },
    _store: store
  };
}

// Minimal in-memory Supabase stand-in. Tables hold full row objects.
// Records every upsert/delete so tests can check owner scoping.
function mockSupabase(seedTables, session) {
  const tables = {};
  for (const [name, rows] of Object.entries(seedTables || {})) tables[name] = rows.map((r) => ({ ...r }));
  const calls = { upsert: [], del: [] };
  let currentSession = session === undefined ? { user: { id: "user-123", email: "test@example.com" } } : session;

  function builder(table) {
    const state = { table, orderCol: null, ascending: true, limitN: null };
    const b = {
      select: () => b,
      order: (col, opts) => { state.orderCol = col; state.ascending = !(opts && opts.ascending === false); return b; },
      limit: (n) => { state.limitN = n; return b; },
      eq: () => b,
      maybeSingle: async () => {
        const rows = readRows();
        return { data: rows.length ? rows[0] : null, error: null };
      },
      upsert: async (rows) => {
        calls.upsert.push({ table, rows: JSON.parse(JSON.stringify(rows)) });
        const store = tables[table] || (tables[table] = []);
        for (const row of rows) {
          const i = store.findIndex((r) => r.id === row.id);
          if (i === -1) store.push({ ...row }); else store[i] = { ...row };
        }
        return { data: rows, error: null };
      },
      delete: () => ({
        not: async (col, op, list) => {
          calls.del.push({ table, kind: "not-in", list });
          const ids = list.slice(1, -1).split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
          const store = tables[table] || [];
          tables[table] = store.filter((r) => ids.includes(String(r.id)));
          return { data: null, error: null };
        },
        neq: async (col, val) => {
          calls.del.push({ table, kind: "neq", val });
          const store = tables[table] || [];
          tables[table] = store.filter((r) => String(r.id) === String(val));
          return { data: null, error: null };
        }
      }),
      then: (resolve, reject) => {
        try { resolve({ data: readRows(), error: null }); } catch (e) { reject(e); }
      }
    };
    function readRows() {
      let rows = (tables[state.table] || []).slice();
      if (state.orderCol) {
        rows.sort((a, b) => {
          const av = a[state.orderCol] || "", bv = b[state.orderCol] || "";
          return state.ascending ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
        });
      }
      if (state.limitN != null) rows = rows.slice(0, state.limitN);
      return rows;
    }
    return b;
  }

  const client = {
    auth: {
      signInWithPassword: async ({ email, password }) => {
        if (email === "test@example.com" && password === "secret123") {
          currentSession = { user: { id: "user-123", email } };
          return { data: { user: currentSession.user }, error: null };
        }
        return { data: {}, error: { message: "Invalid login credentials" } };
      },
      signOut: async () => { currentSession = null; return { error: null }; },
      getSession: async () => ({ data: { session: currentSession }, error: null })
    },
    from: (table) => builder(table),
    _tables: tables,
    _calls: calls,
    _setSession: (s) => { currentSession = s; }
  };
  return { createClient: () => client, _client: client };
}

function loadCloud(seedStorage, seedTables, session) {
  const localStorage = fakeLocalStorage(seedStorage);
  const supabase = mockSupabase(seedTables, session);
  const window = { supabase };
  const sandbox = { window, localStorage, console, setTimeout, clearTimeout };
  vm.createContext(sandbox);
  vm.runInContext(CLOUD_SRC, sandbox);
  return { cloud: sandbox.window.CvoraCloud, localStorage, supabase };
}

const SAMPLE_RESUME = { id: "cv-1", title: "My CV", templateId: "modern-horizon", updatedAt: "2026-12-04T10:00:00.000Z", personal: { fullName: "Test User" } };
const SAMPLE_LETTER = { id: "cl-1", title: "Cover Letter", updatedAt: "2026-12-04T10:00:00.000Z" };

test("config: save, configured, clear", () => {
  const { cloud } = loadCloud({});
  assert.equal(cloud.configured(), false);
  cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  assert.equal(cloud.configured(), true);
  assert.equal(cloud.getConfig().url, "https://xyz.supabase.co");
  cloud.clearConfig();
  assert.equal(cloud.configured(), false);
});

test("collectLocal reads resumes, letters, apps, favorites, flags and histories", () => {
  const { cloud } = loadCloud({
    "cvora.resumes.v1": JSON.stringify([SAMPLE_RESUME]),
    "cvora.letters.v1": JSON.stringify([SAMPLE_LETTER]),
    "cvora.apps.v1": JSON.stringify([{ job: "Designer", company: "Acme", status: "Applied", cvId: "cv-1", date: "2026-12-01" }]),
    "cvora.favorites.v1": JSON.stringify(["modern-horizon"]),
    "cvora.admin.v1": JSON.stringify({ brandName: "CVora", templateFlags: { "modern-horizon": { featured: true } } }),
    "cvora.history.cv-1.v1": JSON.stringify([{ at: "2026-12-04T09:00:00.000Z", data: "{}" }])
  });
  const data = cloud.collectLocal();
  assert.equal(data.resumes.length, 1);
  assert.equal(data.resumes[0].id, "cv-1");
  assert.equal(data.letters.length, 1);
  assert.equal(data.applications.length, 1);
  assert.equal(JSON.stringify(data.settings.favorites), JSON.stringify(["modern-horizon"]));
  assert.equal(data.settings.templateFlags["modern-horizon"].featured, true);
  assert.equal(data.versions["cv-1"].length, 1);
});

test("push upserts all five tables with the signed-in owner and tidies stale rows", async () => {
  const { cloud, supabase } = loadCloud({
    "cvora.resumes.v1": JSON.stringify([SAMPLE_RESUME]),
    "cvora.letters.v1": JSON.stringify([SAMPLE_LETTER]),
    "cvora.apps.v1": JSON.stringify([{ job: "Designer", company: "Acme", status: "Applied", cvId: "cv-1", date: "2026-12-01" }]),
    "cvora.favorites.v1": JSON.stringify(["modern-horizon"]),
    "cvora.history.cv-1.v1": JSON.stringify([{ at: "2026-12-04T09:00:00.000Z", data: "{}" }])
  });
  cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  const res = await cloud.push();
  assert.equal(res.ok, true);
  const upserts = supabase._client._calls.upsert;
  assert.equal(upserts.length, 5);
  for (const call of upserts) {
    for (const row of call.rows) assert.equal(row.owner, "user-123", call.table + " row must carry the owner");
  }
  const settingsCall = upserts.find((c) => c.table === "cvora_settings");
  assert.equal(settingsCall.rows[0].id, "user-123");
  assert.equal(JSON.stringify(settingsCall.rows[0].data.favorites), JSON.stringify(["modern-horizon"]));
  const versionCall = upserts.find((c) => c.table === "cvora_versions");
  assert.equal(versionCall.rows[0].resume_id, "cv-1");
  assert.equal(versionCall.rows[0].id, "cv-1@2026-12-04T09:00:00.000Z");
  // stale rows for the owner are tidied on the four item tables
  // (settings is one row per user, so there is nothing to tidy there)
  assert.equal(supabase._client._calls.del.length, 4);
});

test("push without a session fails and writes nothing", async () => {
  const { cloud, supabase } = loadCloud({ "cvora.resumes.v1": JSON.stringify([SAMPLE_RESUME]) }, {}, null);
  cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  const res = await cloud.push();
  assert.equal(res.ok, false);
  assert.match(res.error, /Sign in first/);
  assert.equal(supabase._client._calls.upsert.length, 0);
});

test("pull groups rows back and reports an empty cloud without wiping", async () => {
  const seeded = loadCloud({}, {
    cvora_resumes: [{ id: "cv-1", owner: "user-123", data: SAMPLE_RESUME, updated_at: "2026-12-04T10:00:00.000Z" }],
    cvora_letters: [{ id: "cl-1", owner: "user-123", data: SAMPLE_LETTER, updated_at: "2026-12-04T10:00:00.000Z" }],
    cvora_applications: [{ id: "app-1", owner: "user-123", data: { id: "app-1", job: "Designer" }, updated_at: "2026-12-04T10:00:00.000Z" }],
    cvora_versions: [{ id: "cv-1@2026-12-04T09:00:00.000Z", owner: "user-123", resume_id: "cv-1", data: { at: "2026-12-04T09:00:00.000Z", data: "{}" }, created_at: "2026-12-04T09:00:00.000Z" }],
    cvora_settings: [{ id: "user-123", owner: "user-123", data: { favorites: ["modern-horizon"], templateFlags: {} }, updated_at: "2026-12-04T10:00:00.000Z" }]
  });
  seeded.cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  const res = await seeded.cloud.pull();
  assert.equal(res.ok, true);
  assert.equal(res.empty, false);
  assert.equal(res.data.resumes[0].id, "cv-1");
  assert.equal(res.data.letters[0].id, "cl-1");
  assert.equal(res.data.applications[0].job, "Designer");
  assert.equal(res.data.versions["cv-1"].length, 1);
  assert.deepEqual(res.data.settings.favorites, ["modern-horizon"]);

  const empty = loadCloud({}, {});
  empty.cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  const emptyRes = await empty.cloud.pull();
  assert.equal(emptyRes.ok, true);
  assert.equal(emptyRes.empty, true);
});

test("signIn accepts good credentials and rejects bad ones", async () => {
  const { cloud } = loadCloud({}, {}, null);
  cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  const bad = await cloud.signIn("test@example.com", "wrong");
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Invalid login credentials/);
  const good = await cloud.signIn("test@example.com", "secret123");
  assert.equal(good.ok, true);
  assert.equal(good.email, "test@example.com");
  assert.equal(await cloud.sessionEmail(), "test@example.com");
  await cloud.signOut();
  assert.equal(await cloud.sessionEmail(), null);
});

test("refreshIfConfigured: not configured, not signed in, empty cloud, with data", async () => {
  const a = loadCloud({}, {});
  assert.equal((await a.cloud.refreshIfConfigured()).reason, "not-configured");

  const b = loadCloud({}, {}, null);
  b.cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  assert.equal((await b.cloud.refreshIfConfigured()).reason, "not-signed-in");

  const c = loadCloud({}, {});
  c.cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  assert.equal((await c.cloud.refreshIfConfigured()).reason, "empty-cloud");

  const d = loadCloud({}, {
    cvora_resumes: [{ id: "cv-1", owner: "user-123", data: SAMPLE_RESUME, updated_at: "2026-12-04T10:00:00.000Z" }]
  });
  d.cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  const res = await d.cloud.refreshIfConfigured();
  assert.equal(res.changed, true);
  assert.equal(res.data.resumes[0].id, "cv-1");
});

test("queuePush debounces: two quick calls produce one push", async () => {
  const { cloud, supabase } = loadCloud({ "cvora.resumes.v1": JSON.stringify([SAMPLE_RESUME]) });
  cloud.saveConfig({ url: "https://xyz.supabase.co", anonKey: "anon-key" });
  cloud.queuePush();
  cloud.queuePush();
  await new Promise((r) => setTimeout(r, 1800));
  // Only resumes and settings have rows, so only those two upsert; the
  // four item tables are still tidied.
  assert.equal(supabase._client._calls.upsert.length, 2);
  assert.equal(supabase._client._calls.del.length, 4);
});
