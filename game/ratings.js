/*
  Rating av spillene (1–5 stjerner). Lagres i en fil, så snittet gjelder på tvers av spill.
  Filen er RATINGS_FILE (miljøvariabel) eller ratings.json ved siden av serveren.
  På Render uten disk forsvinner filen ved ny deploy.
*/

const fs = require("fs");
const path = require("path");

const FILE = process.env.RATINGS_FILE || path.join(__dirname, "..", "ratings.json");

let data = {}; // spill-id -> { sum, count }
try {
  data = JSON.parse(fs.readFileSync(FILE, "utf8")) || {};
} catch (e) {
  data = {};
}

let saveQueued = false;
function save() {
  if (saveQueued) return;
  saveQueued = true;
  setTimeout(() => {
    saveQueued = false;
    fs.writeFile(FILE, JSON.stringify(data), err => {
      if (err) console.error("Kunne ikke lagre ratinger:", err.message);
    });
  }, 1000).unref();
}

// Legger til en stemme. previous: forrige stemme fra samme person (byttes ut).
function rate(id, stars, previous) {
  const entry = data[id] || (data[id] = { sum: 0, count: 0 });
  if (previous) {
    entry.sum -= previous;
    entry.count -= 1;
  }
  entry.sum += stars;
  entry.count += 1;
  save();
}

// Snitt med én desimal, eller null hvis ingen har ratet
function summary(id) {
  const entry = data[id];
  if (!entry || entry.count <= 0) return { avg: null, count: 0 };
  return { avg: Math.round((entry.sum / entry.count) * 10) / 10, count: entry.count };
}

module.exports = { rate, summary };
