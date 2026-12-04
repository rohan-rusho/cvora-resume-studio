// CVora — cloud sync via Supabase (v1.3.0)
//
// Optional. Without configuration CVora works exactly as before: CVs,
// cover letters, applications and settings live in this browser's
// localStorage. With configuration, they live in a real Supabase
// (PostgreSQL) database, so a revisit — from any browser or device —
// shows the saved work instead of an empty dashboard.
//
// Security model (enforced by the database, not just the UI):
//   - There is NO public read. A CV is private work.
//   - Only the SIGNED-IN OWNER can read or write their own rows.
//     Sign-in is Supabase Auth (email + password, an account you create
//     in your Supabase project).
//   - The anon key is public by design: it only ever grants what the
//     database policies allow (owner-only). Never use the service_role key
//     here — it bypasses every policy.
//
// Setup (your Supabase account, ~3 minutes): create a free project, run
// supabase/schema.sql in its SQL editor, create one Auth user, then paste
// the project URL + anon key in Dashboard → Account Settings → Cloud sync
// and sign in. The same project can serve DevFolio too.

var CVORA_CLOUD_KEY = "cvora.cloud.v1";
var CVORA_CLOUD_TABLES = {
  resumes: "cvora_resumes",
  letters: "cvora_letters",
  applications: "cvora_applications",
  versions: "cvora_versions",
  settings: "cvora_settings"
};

var cvoraCloudClient = null;
var cvoraCloudPushTimer = null;

function cvoraCloudGet(key, fallback) {
  try {
    var raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function cvoraCloudConfig() {
  return cvoraCloudGet(CVORA_CLOUD_KEY, null);
}

function cvoraCloudSaveConfig(cfg) {
  try { localStorage.setItem(CVORA_CLOUD_KEY, JSON.stringify(cfg)); } catch (_) { /* full/blocked */ }
  cvoraCloudClient = null;
}

function cvoraCloudClearConfig() {
  try { localStorage.removeItem(CVORA_CLOUD_KEY); } catch (_) { /* ignore */ }
  cvoraCloudClient = null;
}

function cvoraCloudConfigured() {
  var c = cvoraCloudConfig();
  return !!(c && c.url && c.anonKey);
}

function cvoraCloudClientGet() {
  if (cvoraCloudClient) return cvoraCloudClient;
  var c = cvoraCloudConfig();
  if (!c || !c.url || !c.anonKey) return null;
  if (typeof window === "undefined" || !window.supabase || !window.supabase.createClient) return null;
  try {
    cvoraCloudClient = window.supabase.createClient(c.url, c.anonKey);
  } catch (_) {
    return null;
  }
  return cvoraCloudClient;
}

async function cvoraCloudSession() {
  var client = cvoraCloudClientGet();
  if (!client) return null;
  try {
    var res = await client.auth.getSession();
    return res.data && res.data.session ? res.data.session : null;
  } catch (_) {
    return null;
  }
}

async function cvoraCloudSignIn(email, password) {
  var client = cvoraCloudClientGet();
  if (!client) return { ok: false, error: "Cloud sync is not configured yet — paste your Supabase URL and anon key first." };
  var res = await client.auth.signInWithPassword({ email: email, password: password });
  if (res.error) return { ok: false, error: res.error.message || "Sign-in failed." };
  return { ok: true, email: res.data && res.data.user ? res.data.user.email : email };
}

async function cvoraCloudSignOut() {
  var client = cvoraCloudClientGet();
  if (client) {
    try { await client.auth.signOut(); } catch (_) { /* ignore */ }
  }
  return { ok: true };
}

async function cvoraCloudSessionEmail() {
  var session = await cvoraCloudSession();
  return session && session.user ? session.user.email : null;
}

// Small content hash for application rows saved before v1.3.0 (they have no
// id). Same content always gives the same id, so repeat pushes stay stable.
function cvoraCloudHash(s) {
  var h = 0;
  for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
  return (h >>> 0).toString(36);
}

// Gather everything CVora keeps locally, in the shape pull() returns.
function cvoraCloudCollectLocal() {
  var admin = cvoraCloudGet("cvora.admin.v1", {});
  var versions = {};
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      var m = key && key.match(/^cvora\.history\.(.+)\.v1$/);
      if (m) versions[m[1]] = cvoraCloudGet(key, []);
    }
  } catch (_) { /* ignore */ }
  return {
    resumes: cvoraCloudGet("cvora.resumes.v1", []),
    letters: cvoraCloudGet("cvora.letters.v1", []),
    applications: cvoraCloudGet("cvora.apps.v1", []),
    versions: versions,
    settings: {
      favorites: cvoraCloudGet("cvora.favorites.v1", []),
      templateFlags: (admin && admin.templateFlags) || {}
    }
  };
}

// Download everything from the cloud. Returns { ok, data } or { ok: false, error }.
// An empty cloud (fresh project, nothing pushed yet) returns empty: true,
// so callers must not let an empty cloud wipe local content.
async function cvoraCloudPull() {
  var client = cvoraCloudClientGet();
  if (!client) return { ok: false, error: "Cloud sync is not configured." };
  try {
    var data = { resumes: [], letters: [], applications: [], versions: {}, settings: { favorites: [], templateFlags: {} } };
    var anyRows = false;

    var r = await client.from(CVORA_CLOUD_TABLES.resumes).select("id,data").order("updated_at", { ascending: false });
    if (r.error) return { ok: false, error: r.error.message || "Could not read CVs from the cloud." };
    data.resumes = (r.data || []).map(function (row) { return row.data; });
    if (data.resumes.length > 0) anyRows = true;

    var l = await client.from(CVORA_CLOUD_TABLES.letters).select("id,data").order("updated_at", { ascending: false });
    if (l.error) return { ok: false, error: l.error.message || "Could not read cover letters from the cloud." };
    data.letters = (l.data || []).map(function (row) { return row.data; });
    if (data.letters.length > 0) anyRows = true;

    var a = await client.from(CVORA_CLOUD_TABLES.applications).select("id,data").order("updated_at", { ascending: false });
    if (a.error) return { ok: false, error: a.error.message || "Could not read applications from the cloud." };
    data.applications = (a.data || []).map(function (row) { return row.data; });
    if (data.applications.length > 0) anyRows = true;

    var v = await client.from(CVORA_CLOUD_TABLES.versions).select("id,resume_id,data,created_at").order("created_at", { ascending: false });
    if (v.error) return { ok: false, error: v.error.message || "Could not read version history from the cloud." };
    (v.data || []).forEach(function (row) {
      if (!data.versions[row.resume_id]) data.versions[row.resume_id] = [];
      data.versions[row.resume_id].push(row.data);
      anyRows = true;
    });

    var s = await client.from(CVORA_CLOUD_TABLES.settings).select("data").limit(1).maybeSingle();
    if (s.error) return { ok: false, error: s.error.message || "Could not read settings from the cloud." };
    if (s.data && s.data.data) {
      data.settings = s.data.data;
      anyRows = true;
    }

    if (!anyRows) return { ok: true, data: data, empty: true };
    return { ok: true, data: data, empty: false };
  } catch (err) {
    return { ok: false, error: (err && err.message) || "Could not reach the cloud database." };
  }
}

// Upload the local content to the cloud. Requires a signed-in owner.
async function cvoraCloudPush(local) {
  var client = cvoraCloudClientGet();
  if (!client) return { ok: false, error: "Cloud sync is not configured." };
  var session = await cvoraCloudSession();
  if (!session || !session.user) return { ok: false, error: "Sign in first — only a signed-in owner can write to the cloud." };
  var owner = session.user.id;
  var data = local || cvoraCloudCollectLocal();
  var now = new Date().toISOString();
  try {
    var resumeRows = (data.resumes || []).map(function (r) {
      return { id: String(r.id), owner: owner, data: r, updated_at: r.updatedAt || now };
    });
    var letterRows = (data.letters || []).map(function (l) {
      return { id: String(l.id), owner: owner, data: l, updated_at: l.updatedAt || now };
    });
    var appRows = (data.applications || []).map(function (app, i) {
      var id = app.id || ("app-" + cvoraCloudHash((app.job || "") + "|" + (app.company || "") + "|" + (app.date || "") + "|" + (app.cvId || "") + "|" + i));
      return { id: String(id), owner: owner, data: app, updated_at: now };
    });
    var versionRows = [];
    Object.keys(data.versions || {}).forEach(function (resumeId) {
      (data.versions[resumeId] || []).slice(0, 10).forEach(function (snap) {
        versionRows.push({
          id: resumeId + "@" + (snap.at || now),
          owner: owner,
          resume_id: resumeId,
          data: snap,
          created_at: snap.at || now,
          updated_at: now
        });
      });
    });
    var settingsRow = {
      id: String(owner),
      owner: owner,
      data: data.settings || { favorites: [], templateFlags: {} },
      updated_at: now
    };

    var up = { error: null };
    if (resumeRows.length > 0) up = await client.from(CVORA_CLOUD_TABLES.resumes).upsert(resumeRows);
    if (up.error) return { ok: false, error: up.error.message || "Could not save CVs." };
    var del = await cvoraCloudDeleteStale(client, CVORA_CLOUD_TABLES.resumes, resumeRows);
    if (!del.ok) return del;

    up = { error: null };
    if (letterRows.length > 0) up = await client.from(CVORA_CLOUD_TABLES.letters).upsert(letterRows);
    if (up.error) return { ok: false, error: up.error.message || "Could not save cover letters." };
    del = await cvoraCloudDeleteStale(client, CVORA_CLOUD_TABLES.letters, letterRows);
    if (!del.ok) return del;

    up = { error: null };
    if (appRows.length > 0) up = await client.from(CVORA_CLOUD_TABLES.applications).upsert(appRows);
    if (up.error) return { ok: false, error: up.error.message || "Could not save applications." };
    del = await cvoraCloudDeleteStale(client, CVORA_CLOUD_TABLES.applications, appRows);
    if (!del.ok) return del;

    up = { error: null };
    if (versionRows.length > 0) up = await client.from(CVORA_CLOUD_TABLES.versions).upsert(versionRows);
    if (up.error) return { ok: false, error: up.error.message || "Could not save version history." };
    del = await cvoraCloudDeleteStale(client, CVORA_CLOUD_TABLES.versions, versionRows);
    if (!del.ok) return del;

    up = await client.from(CVORA_CLOUD_TABLES.settings).upsert([settingsRow]);
    if (up.error) return { ok: false, error: up.error.message || "Could not save settings." };

    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err && err.message) || "Could not reach the cloud database." };
  }
}

// Remove cloud rows that no longer exist locally. Row-level security scopes
// the delete to the signed-in owner's rows only.
async function cvoraCloudDeleteStale(client, table, rows) {
  var ids = rows.map(function (r) { return r.id; });
  var del;
  if (ids.length > 0) {
    var list = "(" + ids.map(function (id) { return '"' + String(id).replace(/"/g, "") + '"'; }).join(",") + ")";
    del = await client.from(table).delete().not("id", "in", list);
  } else {
    del = await client.from(table).delete().neq("id", "__none__");
  }
  if (del.error) return { ok: false, error: del.error.message || ("Could not tidy " + table + ".") };
  return { ok: true };
}

// Queue a background push shortly after a local save (debounced, silent).
// Local storage is always the fallback; a failed auto-push loses nothing.
function cvoraCloudQueuePush() {
  if (!cvoraCloudConfigured()) return;
  if (cvoraCloudPushTimer) clearTimeout(cvoraCloudPushTimer);
  cvoraCloudPushTimer = setTimeout(function () {
    cvoraCloudPushTimer = null;
    cvoraCloudPush().catch(function () { /* local copy is the fallback */ });
  }, 1500);
}

// Load-time helper: if cloud is configured and signed in, fetch the saved
// content. Returns { changed, data, reason, error }. Callers apply `data`
// only when changed is true; an empty cloud never wipes local content.
async function cvoraCloudRefreshIfConfigured() {
  if (!cvoraCloudConfigured()) return { changed: false, reason: "not-configured" };
  var email = await cvoraCloudSessionEmail();
  if (!email) return { changed: false, reason: "not-signed-in" };
  var res = await cvoraCloudPull();
  if (!res.ok) return { changed: false, reason: "error", error: res.error };
  if (res.empty) return { changed: false, reason: "empty-cloud" };
  return { changed: true, data: res.data, reason: "updated" };
}

window.CvoraCloud = {
  configured: cvoraCloudConfigured,
  getConfig: cvoraCloudConfig,
  saveConfig: cvoraCloudSaveConfig,
  clearConfig: cvoraCloudClearConfig,
  signIn: cvoraCloudSignIn,
  signOut: cvoraCloudSignOut,
  sessionEmail: cvoraCloudSessionEmail,
  collectLocal: cvoraCloudCollectLocal,
  push: cvoraCloudPush,
  pull: cvoraCloudPull,
  queuePush: cvoraCloudQueuePush,
  refreshIfConfigured: cvoraCloudRefreshIfConfigured,
  TABLES: CVORA_CLOUD_TABLES
};
