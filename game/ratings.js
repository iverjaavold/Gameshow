/*
  Rating av spillene (1–5 stjerner). Snittet er felles for alle spill på serveren.

  Lagring (velges automatisk):
  - GitHub Gist: hvis GIST_ID og GITHUB_TOKEN er satt. Overlever omstart og ny deploy,
    også på Render sin gratisplan der filsystemet slettes. Se README («Varig lagring av rating»).
  - Fil: ellers RATINGS_FILE (miljøvariabel) eller ratings.json ved siden av serveren.

  Når en rating endres, varsles alle åpne spill (onChange), så snittet oppdateres hos alle med en gang.
*/

const fs = require("fs");
const path = require("path");

const FILE = process.env.RATINGS_FILE || path.join(__dirname, "..", "ratings.json");
const GIST_ID = (process.env.GIST_ID || "").trim();
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || "").trim();
const GIST_FILE = "ratings.json";
const useGist = !!(GIST_ID && GITHUB_TOKEN);

let data = {}; // spill-id -> { sum, count }
const listeners = new Set();

function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function notify() {
  listeners.forEach(fn => {
    try { fn(); } catch (e) { console.error("Feil ved oppdatering etter rating:", e.message); }
  });
}

// Godtar bare gyldige tall, så en ødelagt fil ikke ødelegger snittet
function clean(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  Object.entries(raw).forEach(([id, e]) => {
    const sum = Number(e && e.sum), count = Number(e && e.count);
    if (Number.isFinite(sum) && Number.isFinite(count) && count > 0 && sum >= count && sum <= count * 5) {
      out[id] = { sum, count: Math.round(count) };
    }
  });
  return out;
}

// ---------- GitHub Gist ----------

function gistHeaders() {
  return {
    "Authorization": `Bearer ${GITHUB_TOKEN}`,
    "Accept": "application/vnd.github+json",
    "User-Agent": "gameshow-server",
    "X-GitHub-Api-Version": "2022-11-28"
  };
}

async function loadGist() {
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(GIST_ID)}`, { headers: gistHeaders() });
  if (!res.ok) throw new Error(`GitHub svarte ${res.status}`);
  const gist = await res.json();
  const file = gist.files && gist.files[GIST_FILE];
  if (!file) return {};
  let text = file.content;
  if (file.truncated && file.raw_url) text = await (await fetch(file.raw_url, { headers: gistHeaders() })).text();
  return JSON.parse(text || "{}");
}

async function saveGist(json) {
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(GIST_ID)}`, {
    method: "PATCH",
    headers: { ...gistHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify({ files: { [GIST_FILE]: { content: json } } })
  });
  if (!res.ok) throw new Error(`GitHub svarte ${res.status}`);
}

// ---------- Lasting ----------

// Stemmer som kommer inn før lagringen er lastet, legges oppå når den er klar
let loaded = false;
let pending = []; // [id, delta-sum, delta-count]

function apply(id, dSum, dCount) {
  const entry = data[id] || (data[id] = { sum: 0, count: 0 });
  entry.sum += dSum;
  entry.count += dCount;
  if (entry.count <= 0) delete data[id];
}

async function load() {
  let raw = {};
  try {
    if (useGist) {
      raw = await loadGist();
      console.log("Rating: lastet fra GitHub Gist.");
    } else if (fs.existsSync(FILE)) {
      raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
      console.log(`Rating: lastet fra ${FILE}.`);
    } else if (!process.env.RATINGS_FILE) {
      console.log("Rating: lagres i ratings.json. Sett GIST_ID og GITHUB_TOKEN for varig lagring på Render.");
    }
  } catch (e) {
    console.error("Kunne ikke laste ratinger:", e.message);
  }
  data = clean(raw);
  pending.forEach(([id, s, c]) => apply(id, s, c));
  if (pending.length) save();
  pending = [];
  loaded = true;
  notify();
}
const ready = load();

// ---------- Lagring ----------

let saveTimer = null;
let saving = Promise.resolve();

function writeNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const json = JSON.stringify(data);
  saving = saving.then(async () => {
    try {
      if (useGist) await saveGist(json);
      else await fs.promises.writeFile(FILE, json);
    } catch (e) {
      console.error("Kunne ikke lagre ratinger:", e.message);
    }
  });
  return saving;
}

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(writeNow, useGist ? 3000 : 1000);
  saveTimer.unref();
}

// Lagrer det som venter før serveren stopper (Render sender SIGTERM ved deploy og når den sovner)
async function flush() {
  if (saveTimer) await writeNow();
  else await saving;
}

// ---------- Bruk ----------

// Legger til en stemme. previous: forrige stemme fra samme person (byttes ut).
function rate(id, stars, previous) {
  const dSum = stars - (previous || 0);
  const dCount = previous ? 0 : 1;
  if (loaded) apply(id, dSum, dCount);
  else pending.push([id, dSum, dCount]);
  if (loaded) save();
  notify();
}

// Snitt med én desimal, eller null hvis ingen har ratet.
// Før lagringen er lastet, regnes ventende stemmer med, så man ser sin egen stemme med en gang.
function summary(id) {
  let entry = data[id];
  if (!loaded && pending.length) {
    entry = { sum: entry ? entry.sum : 0, count: entry ? entry.count : 0 };
    pending.forEach(([pid, s, c]) => { if (pid === id) { entry.sum += s; entry.count += c; } });
  }
  if (!entry || entry.count <= 0) return { avg: null, count: 0 };
  return { avg: Math.round((entry.sum / entry.count) * 10) / 10, count: entry.count };
}

module.exports = { rate, summary, onChange, flush, ready, storage: useGist ? "gist" : "fil" };
