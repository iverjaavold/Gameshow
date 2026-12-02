/*
  Lager innspilt AI-stemme (Azure, norsk nevral stemme) til de animerte forklaringene.

  Bruk:  AZURE_SPEECH_KEY=... node tools/lag-stemmer.js
  Valgfritt: AZURE_SPEECH_REGION (standard westeurope), AZURE_VOICE (standard nb-NO-FinnNeural).

  Leser alle tekstene fra js/explainer.js, lager én mp3 per tekst i assets/stemme/
  og skriver assets/stemme/manifest.json (tekst -> fil). Filer som finnes fra før,
  lages ikke på nytt, og filer som ikke brukes lenger, slettes.
  Endrer du en tekst i explainer.js, kjør skriptet igjen. Til da leser nettleserens
  egen stemme den nye teksten.
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const { GAMES } = require("../game/rounds");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "assets", "stemme");
const REGION = process.env.AZURE_SPEECH_REGION || "westeurope";
const VOICE = process.env.AZURE_VOICE || "nb-NO-FinnNeural";
const KEY = process.env.AZURE_SPEECH_KEY;

// Kjør explainer.js med en enkel GS-stubb for å hente ut tekstene.
function loadTexts() {
  const GS = { figureSvg: () => "", esc: s => String(s) };
  const context = vm.createContext({ GS, window: {}, Math, String, Object, Array, Number });
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "explainer.js"), "utf8"), context);
  const texts = new Set();
  GS.explainer.ids().forEach(id => {
    const g = GAMES[id];
    if (!g) return;
    GS.explainer.texts({ id, title: g.title, desc: g.desc }).forEach(t => texts.add(t));
  });
  return [...texts];
}

const escXml = s => s.replace(/[<>&'"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));

async function synth(text) {
  const ssml = `<speak version="1.0" xml:lang="nb-NO"><voice name="${VOICE}"><prosody rate="+4%">${escXml(text)}</prosody></voice></speak>`;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": KEY,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "gameshow-stemmer"
      },
      body: ssml
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status === 429 || res.status >= 500) {
      await new Promise(r => setTimeout(r, 1500 * attempt));
      continue;
    }
    throw new Error(`Azure svarte ${res.status}: ${await res.text()}`);
  }
  throw new Error("Azure svarte ikke etter flere forsøk.");
}

async function main() {
  if (!KEY) {
    console.error("Mangler AZURE_SPEECH_KEY.");
    process.exit(1);
  }
  fs.mkdirSync(OUT, { recursive: true });
  const texts = loadTexts();
  const files = {};
  let made = 0;
  for (const text of texts) {
    const name = crypto.createHash("sha1").update(`${VOICE}|${text}`).digest("hex").slice(0, 12) + ".mp3";
    files[text] = name;
    const file = path.join(OUT, name);
    if (fs.existsSync(file)) continue;
    fs.writeFileSync(file, await synth(text));
    made++;
    process.stdout.write(`\r${made} nye lydfiler …`);
  }
  const used = new Set(Object.values(files));
  let removed = 0;
  fs.readdirSync(OUT).forEach(f => {
    if (f.endsWith(".mp3") && !used.has(f)) { fs.unlinkSync(path.join(OUT, f)); removed++; }
  });
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ voice: VOICE, files }, null, 1) + "\n");
  console.log(`\nFerdig: ${texts.length} tekster, ${made} nye, ${removed} slettet. Stemme: ${VOICE}.`);
}

main().catch(err => { console.error(err.message); process.exit(1); });
