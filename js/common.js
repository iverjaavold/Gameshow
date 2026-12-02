/*
  Felles kode for hovedskjerm og mobil:
  API-kall, sanntidskobling, nedtellinger, figurtegning og former.
*/

const GS = (function() {
  let serverOffset = 0; // serverens klokke minus vår klokke
  let pausedNow = null; // spillklokken står her mens spillet er på pause

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  // JSON i et HTML-attributt
  function attr(obj) {
    return esc(JSON.stringify(obj));
  }

  async function api(path, body) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* tomt svar */ }
    if (!res.ok) throw new Error(data.error || "Noe gikk galt.");
    return data;
  }

  function now() {
    if (pausedNow !== null) return pausedNow;
    return Date.now() + serverOffset;
  }

  // Kobler til strømmen og kaller onState(view) for hver oppdatering.
  function connect(code, token, onState, onStatus) {
    let source = null;
    let closed = false;

    function open() {
      source = new EventSource(`/api/stream?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`);
      source.onopen = () => onStatus && onStatus(true);
      source.onmessage = event => {
        const view = JSON.parse(event.data);
        if (view.serverNow) serverOffset = view.serverNow - Date.now();
        pausedNow = view.paused ? view.serverNow : null;
        showPause(!!view.paused, view.role === "host");
        onState(view);
      };
      source.addEventListener("kicked", () => {
        closed = true;
        source.close();
        onStatus && onStatus("kicked");
      });
      source.onerror = () => {
        onStatus && onStatus(false);
        // EventSource prøver selv på nytt. Hvis serveren avviser oss (spillet finnes ikke), stopp.
        if (source.readyState === EventSource.CLOSED && !closed) {
          setTimeout(() => {
            if (closed) return;
            api("/api/check", { code, token }).then(() => open()).catch(() => onStatus && onStatus("gone"));
          }, 2000);
        }
      };
    }

    open();
    return { close() { closed = true; source && source.close(); } };
  }

  // Oppdaterer alle [data-ends]-elementer med gjenstående sekunder.
  function fillCountdowns(root = document) {
    root.querySelectorAll("[data-ends]").forEach(el => {
      const left = String(Math.max(0, Math.ceil((Number(el.dataset.ends) - now()) / 1000)));
      if (el.textContent !== left) el.textContent = left;
      el.classList.toggle("low", Number(left) <= 3);
    });
  }

  function startCountdowns() {
    setInterval(() => fillCountdowns(), 200);
  }

  /*
    Animasjoner som må oppdateres hvert skjermbilde (ikke bare når serveren sender noe):
    - [data-lights]: F1-lys (reaksjonstest). Tennes ett og ett og slukkes samtidig på server-tid.
    - [data-mine]:   gruveverdien som stiger (formelen er kjent, bare rastidspunktet er hemmelig).
    - [data-zoom]:   bildet som zoomer ut (bildezoom).
    onFrame-funksjoner kan legges til av host.js / player.js.
  */
  const frameHandlers = [];
  function onFrame(fn) {
    frameHandlers.push(fn);
  }

  function mineValue(el, t) {
    const pps = Number(el.dataset.pps);
    const accel = Number(el.dataset.accel);
    return Math.floor(pps * t + accel * t * t);
  }

  function animate() {
    const t = now();
    document.querySelectorAll("[data-lights]").forEach(el => {
      const start = Number(el.dataset.lightsAt);
      const step = Number(el.dataset.lightMs);
      const out = Number(el.dataset.outAt);
      [...el.children].forEach((light, i) => {
        light.classList.toggle("on", t >= start + i * step && t < out);
      });
      el.classList.toggle("out", t >= out);
    });
    document.querySelectorAll("[data-mine]").forEach(el => {
      if (el.dataset.frozen) return;
      const secs = (t - Number(el.dataset.start)) / Number(el.dataset.secMs);
      el.textContent = secs < 0 ? `Åpner om ${Math.ceil(-secs)} …` : mineValue(el, secs);
    });
    document.querySelectorAll("[data-zoom]").forEach(el => {
      const p = Math.min(1, Math.max(0, (t - Number(el.dataset.start)) / Number(el.dataset.dur)));
      const scale = el.dataset.done ? 1 : Math.pow(Number(el.dataset.z), 1 - p);
      el.style.transform = `scale(${scale})`;
    });
    document.querySelectorAll("[data-bomb][data-heat-live]").forEach(el => {
      const heat = Number(el.dataset.heatLive) || 0;
      el.style.setProperty("--heat", heat.toFixed(2));
      const body = el.querySelector(".bomb-body");
      if (body) body.setAttribute("fill", bombColor(heat));
    });
    frameHandlers.forEach(fn => fn(t));
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  // Tallet fylles inn etterpå (fillCountdowns), så HTML-en er lik hele nedtellingen
  // og skjermen ikke tegnes på nytt bare fordi et sekund har gått.
  function countdown(endsAt, extraClass = "") {
    if (!endsAt) return "";
    return `<span class="countdown ${extraClass}" data-ends="${endsAt}"></span>`;
  }

  /*
    Bytter innhold i et element bare hvis HTML-en faktisk er endret,
    og tar vare på verdier i input-felt med id (så skriving ikke forsvinner).
  */
  const lastHtml = new WeakMap();
  // Oppdaterer DOM-en på plass i stedet for å bytte den ut, så elementene beholdes.
  function morph(from, to) {
    const oldNodes = [...from.childNodes];
    const newNodes = [...to.childNodes];
    newNodes.forEach((next, i) => {
      const cur = oldNodes[i];
      if (!cur) return from.appendChild(next);
      if (cur.nodeType !== next.nodeType || cur.nodeName !== next.nodeName ||
          (cur.nodeType === 1 && cur.id !== next.id)) {
        return from.replaceChild(next, cur);
      }
      if (cur.nodeType !== 1) {
        if (cur.nodeValue !== next.nodeValue) cur.nodeValue = next.nodeValue;
        return;
      }
      [...cur.attributes].forEach(a => { if (!next.hasAttribute(a.name)) cur.removeAttribute(a.name); });
      [...next.attributes].forEach(a => { if (cur.getAttribute(a.name) !== a.value) cur.setAttribute(a.name, a.value); });
      morph(cur, next);
    });
    oldNodes.slice(newNodes.length).forEach(node => node.remove());
  }

  function render(el, html) {
    if (lastHtml.get(el) === html) return;
    // Bruker noen et felt eller en nedtrekksliste her, oppdateres siden på plass,
    // så feltet (og tastaturet / valglista på mobilen) beholdes.
    const active = document.activeElement;
    if (active && active.matches("input, textarea, select") && el.contains(active)) {
      const next = document.createElement(el.tagName);
      next.innerHTML = html;
      morph(el, next);
      lastHtml.set(el, html);
      fillCountdowns(el);
      return;
    }
    // Husk hvor langt rullbare lister var rullet, så de ikke hopper til toppen når de tegnes på nytt.
    const sameKind = (root, tag, cls) => [...root.getElementsByTagName(tag)].filter(n => n.className === cls);
    const scrolled = [];
    el.querySelectorAll("*").forEach(node => {
      if (node.scrollTop > 0) {
        const tag = node.tagName, cls = node.className;
        scrolled.push({ tag, cls, index: sameKind(el, tag, cls).indexOf(node), top: node.scrollTop });
      }
    });
    const saved = {};
    el.querySelectorAll("input[id]").forEach(input => {
      saved[input.id] = { value: input.value, focused: document.activeElement === input, dirty: input.dataset.dirty };
    });
    const elTop = el.scrollTop;
    el.innerHTML = html;
    lastHtml.set(el, html);
    fillCountdowns(el);
    if (elTop) el.scrollTop = elTop;
    scrolled.forEach(s => {
      const match = sameKind(el, s.tag, s.cls)[s.index];
      if (match) match.scrollTop = s.top;
    });
    Object.entries(saved).forEach(([id, s]) => {
      const input = el.querySelector(`#${CSS.escape(id)}`);
      if (!input || !s.dirty) return;
      input.value = s.value;
      input.dataset.dirty = "1";
      if (s.focused) input.focus();
    });
  }

  // Markerer input som endret av brukeren, så render() ikke overskriver dem.
  document.addEventListener("input", e => {
    if (e.target.matches("input[id]")) e.target.dataset.dirty = "1";
  });

  // ---------- Figurer ----------

  const FIGURE_OPTIONS = {
    color: ["#ffd700", "#ff6347", "#8a2be2", "#00bfff", "#ff69b4", "#ff9f1c", "#2ee6a0", "#f5f0ff", "#7cd34a", "#2f6bff", "#c79bff", "#b5703a"],
    body: ["rund", "firkant", "trekant", "blob", "egg", "spøkelse", "hjerte"],
    eyes: ["glad", "kul", "sint", "søvnig", "overrasket", "blunk", "tunge", "forelsket", "trist"],
    hat: ["ingen", "lue", "caps", "flosshatt", "sløyfe", "horn", "partyhatt", "heksehatt", "kokkelue", "viking", "antenne", "glorie", "pirat", "blomst"],
    extra: ["ingen", "briller", "monokkel", "bart", "rosekinn", "fluesmekk", "skjerf"]
  };

  function bodyShape(body, color) {
    const stroke = `stroke="rgba(0,0,0,.35)" stroke-width="3"`;
    switch (body) {
      case "firkant": return `<rect x="22" y="40" width="56" height="62" rx="12" fill="${color}" ${stroke}/>`;
      case "trekant": return `<path d="M50 34 L84 102 Q50 108 16 102 Z" fill="${color}" ${stroke} stroke-linejoin="round"/>`;
      case "blob": return `<path d="M50 36 C78 34 86 60 82 80 C80 100 64 104 50 103 C34 104 18 98 18 78 C16 56 26 38 50 36 Z" fill="${color}" ${stroke}/>`;
      case "egg": return `<ellipse cx="50" cy="71" rx="29" ry="34" fill="${color}" ${stroke}/>`;
      case "spøkelse": return `<path d="M18 72 C18 48 32 37 50 37 C68 37 82 48 82 72 L82 103 L71 95 L61 103 L50 95 L39 103 L29 95 L18 103 Z" fill="${color}" ${stroke} stroke-linejoin="round"/>`;
      case "hjerte": return `<path d="M50 104 C22 88 13 70 16 54 C19 39 38 34 50 46 C62 34 81 39 84 54 C87 70 78 88 50 104 Z" fill="${color}" ${stroke} stroke-linejoin="round"/>`;
      default: return `<circle cx="50" cy="71" r="32" fill="${color}" ${stroke}/>`;
    }
  }

  function eyes(kind) {
    const y = 64;
    switch (kind) {
      case "kul":
        return `<rect x="30" y="${y - 6}" width="17" height="11" rx="4" fill="#111"/><rect x="53" y="${y - 6}" width="17" height="11" rx="4" fill="#111"/><rect x="46" y="${y - 3}" width="8" height="3" fill="#111"/>
          <path d="M40 80 Q50 85 60 80" stroke="#111" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case "sint":
        return `<circle cx="40" cy="${y}" r="5" fill="#111"/><circle cx="60" cy="${y}" r="5" fill="#111"/>
          <path d="M32 ${y - 12} L46 ${y - 6} M68 ${y - 12} L54 ${y - 6}" stroke="#111" stroke-width="4" stroke-linecap="round"/>
          <path d="M40 84 Q50 77 60 84" stroke="#111" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case "søvnig":
        return `<path d="M34 ${y} Q40 ${y + 5} 46 ${y} M54 ${y} Q60 ${y + 5} 66 ${y}" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <ellipse cx="50" cy="82" rx="5" ry="4" fill="#111"/>`;
      case "overrasket":
        return `<circle cx="40" cy="${y}" r="7.5" fill="white"/><circle cx="60" cy="${y}" r="7.5" fill="white"/>
          <circle cx="40" cy="${y}" r="3.5" fill="#111"/><circle cx="60" cy="${y}" r="3.5" fill="#111"/>
          <path d="M33 ${y - 12} Q40 ${y - 16} 47 ${y - 12} M53 ${y - 12} Q60 ${y - 16} 67 ${y - 12}" stroke="#111" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <ellipse cx="50" cy="84" rx="5" ry="6.5" fill="#111"/>`;
      case "blunk":
        return `<circle cx="40" cy="${y}" r="6" fill="white"/><circle cx="41" cy="${y + 1}" r="3.2" fill="#111"/>
          <path d="M53 ${y + 1} Q60 ${y - 5} 67 ${y + 1}" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <path d="M38 79 Q52 90 63 77" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      case "tunge":
        return `<path d="M34 ${y + 2} L40 ${y - 4} L46 ${y + 2} M54 ${y + 2} L60 ${y - 4} L66 ${y + 2}" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M37 77 Q50 92 63 77 Z" fill="#111"/><ellipse cx="53" cy="86" rx="6" ry="6" fill="#ff6b8a" stroke="#111" stroke-width="2"/>`;
      case "forelsket": {
        const heart = x => `<path transform="translate(${x} ${y - 5}) scale(.55)" d="M0 6 C0 -2 10 -4 12 3 C14 -4 24 -2 24 6 C24 14 12 20 12 22 C12 20 0 14 0 6 Z" fill="#ff3b6b"/>`;
        return `${heart(33)}${heart(53)}<path d="M38 79 Q50 90 62 79" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
      }
      case "trist":
        return `<circle cx="40" cy="${y}" r="6" fill="white"/><circle cx="60" cy="${y}" r="6" fill="white"/>
          <circle cx="40" cy="${y + 2}" r="3.2" fill="#111"/><circle cx="60" cy="${y + 2}" r="3.2" fill="#111"/>
          <path d="M32 ${y - 9} L45 ${y - 13} M68 ${y - 9} L55 ${y - 13}" stroke="#111" stroke-width="3" stroke-linecap="round"/>
          <path d="M40 86 Q50 78 60 86" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <path d="M63 ${y + 7} Q60 ${y + 13} 63 ${y + 15} Q66 ${y + 13} 63 ${y + 7} Z" fill="#5ec8ff"/>`;
      default:
        return `<circle cx="40" cy="${y}" r="6" fill="white"/><circle cx="60" cy="${y}" r="6" fill="white"/>
          <circle cx="41" cy="${y + 1}" r="3.2" fill="#111"/><circle cx="61" cy="${y + 1}" r="3.2" fill="#111"/>
          <path d="M38 79 Q50 90 62 79" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
  }

  function hat(kind) {
    switch (kind) {
      case "lue":
        return `<path d="M28 42 Q50 8 72 42 Z" fill="#e8384f" stroke="rgba(0,0,0,.3)" stroke-width="2"/><rect x="25" y="38" width="50" height="9" rx="4" fill="#fff"/><circle cx="50" cy="16" r="6" fill="#fff"/>`;
      case "caps":
        return `<path d="M30 42 Q32 20 52 20 Q70 20 70 42 Z" fill="#2d6cdf"/><path d="M62 40 L90 42 Q88 47 64 46 Z" fill="#1d4fae"/>`;
      case "flosshatt":
        return `<rect x="34" y="6" width="32" height="32" rx="3" fill="#1a1a1a"/><rect x="34" y="28" width="32" height="5" fill="#c0392b"/><rect x="24" y="36" width="52" height="7" rx="3" fill="#1a1a1a"/>`;
      case "sløyfe":
        return `<path d="M50 38 L32 26 L32 48 Z M50 38 L68 26 L68 48 Z" fill="#ff5aa5" stroke="rgba(0,0,0,.3)" stroke-width="2"/><circle cx="50" cy="38" r="5" fill="#d63384"/>`;
      case "horn":
        return `<path d="M34 44 Q24 30 30 18 Q34 32 42 40 Z M66 44 Q76 30 70 18 Q66 32 58 40 Z" fill="#c0392b"/>`;
      case "partyhatt":
        return `<path d="M50 4 L64 41 L36 41 Z" fill="#2ee6a0" stroke="rgba(0,0,0,.3)" stroke-width="2" stroke-linejoin="round"/>
          <path d="M42 25 L58 25 M39.5 33 L60.5 33" stroke="#ff69b4" stroke-width="3.5"/><circle cx="50" cy="4" r="5" fill="#ffd84d"/>`;
      case "heksehatt":
        return `<path d="M52 -10 Q56 10 66 37 L34 37 Q44 14 52 -10 Z" fill="#3b1f6b" stroke="rgba(0,0,0,.35)" stroke-width="2"/>
          <path d="M37 27 L63 27 L65 33 L35 33 Z" fill="#ffd84d"/><rect x="20" y="35" width="60" height="7" rx="3.5" fill="#3b1f6b"/>`;
      case "kokkelue":
        return `<g fill="#fff" stroke="#c9c9d6" stroke-width="2"><circle cx="37" cy="20" r="10"/><circle cx="63" cy="20" r="10"/><circle cx="50" cy="13" r="12"/>
          <rect x="33" y="22" width="34" height="19" rx="3"/></g>`;
      case "viking":
        return `<path d="M30 37 Q14 32 14 12 Q22 27 33 28 Z M70 37 Q86 32 86 12 Q78 27 67 28 Z" fill="#f3ead2" stroke="#b8a77a" stroke-width="1.5"/>
          <path d="M27 44 Q27 17 50 17 Q73 17 73 44 Z" fill="#9aa4b1" stroke="#5b6573" stroke-width="2"/><rect x="47" y="17" width="6" height="27" fill="#7d8796"/>`;
      case "antenne":
        return `<path d="M42 42 L35 16 M58 42 L65 16" stroke="#333" stroke-width="3" stroke-linecap="round"/><circle cx="35" cy="14" r="5" fill="#ff4d6d"/><circle cx="65" cy="14" r="5" fill="#ff4d6d"/>`;
      case "glorie":
        return `<ellipse cx="50" cy="20" rx="20" ry="6" fill="none" stroke="#ffd84d" stroke-width="5"/><ellipse cx="50" cy="20" rx="20" ry="6" fill="none" stroke="#fff6b0" stroke-width="1.5"/>`;
      case "pirat":
        return `<path d="M20 42 Q50 2 80 42 Q50 34 20 42 Z" fill="#1a1a1a"/><circle cx="50" cy="27" r="4.5" fill="#fff"/><path d="M44 33 L56 37 M56 33 L44 37" stroke="#fff" stroke-width="2"/>`;
      case "blomst": {
        let petals = "";
        for (let i = 0; i < 5; i++) {
          const a = i * 72 * Math.PI / 180;
          petals += `<circle cx="${(66 + Math.cos(a) * 7).toFixed(1)}" cy="${(38 + Math.sin(a) * 7).toFixed(1)}" r="5.5" fill="#ff8fc7"/>`;
        }
        return `${petals}<circle cx="66" cy="38" r="4.5" fill="#ffd84d"/>`;
      }
      default:
        return "";
    }
  }

  // Tilbehør: noe sitter i ansiktet (følger øynene), noe på kroppen.
  function extraFace(kind) {
    switch (kind) {
      case "briller":
        return `<g fill="rgba(255,255,255,.18)" stroke="#111" stroke-width="2.5"><circle cx="40" cy="64" r="9"/><circle cx="60" cy="64" r="9"/></g><path d="M49 63 Q50 61 51 63 M31 62 L24 60 M69 62 L76 60" stroke="#111" stroke-width="2.5" fill="none"/>`;
      case "monokkel":
        return `<circle cx="60" cy="64" r="9.5" fill="rgba(255,255,255,.18)" stroke="#c49a2c" stroke-width="2.5"/><path d="M69 67 Q74 80 70 92" stroke="#c49a2c" stroke-width="1.5" fill="none"/>`;
      case "bart":
        return `<path d="M50 75 C44 70 35 71 30 78 C37 76 44 79 50 77 C56 79 63 76 70 78 C65 71 56 70 50 75 Z" fill="#3a2414"/>`;
      case "rosekinn":
        return `<ellipse cx="29" cy="74" rx="6" ry="4" fill="#ff5c8d" opacity=".55"/><ellipse cx="71" cy="74" rx="6" ry="4" fill="#ff5c8d" opacity=".55"/>`;
      default: return "";
    }
  }

  function extraBody(kind) {
    switch (kind) {
      case "fluesmekk":
        return `<path d="M50 97 L38 90 L38 104 Z M50 97 L62 90 L62 104 Z" fill="#e8384f" stroke="rgba(0,0,0,.3)" stroke-width="1.5" stroke-linejoin="round"/><circle cx="50" cy="97" r="3.5" fill="#a81d33"/>`;
      case "skjerf":
        return `<path d="M24 88 Q50 99 76 88 L76 96 Q50 107 24 96 Z" fill="#2d6cdf"/><path d="M60 96 L71 96 L74 114 L62 114 Z" fill="#2d6cdf"/><path d="M62 108 L74 108" stroke="#fff" stroke-width="2"/>`;
      default: return "";
    }
  }

  function sword(level) {
    if (!level) return "";
    const len = 30 + level * 8;
    return `<g transform="translate(86 92) rotate(-30)">
      <rect x="-3" y="${-len}" width="6" height="${len}" rx="2" fill="#dfe6ee" stroke="#7a8794" stroke-width="1.5"/>
      <rect x="-10" y="-2" width="20" height="5" rx="2" fill="#c49a2c"/>
      <rect x="-2.5" y="3" width="5" height="10" rx="2" fill="#7a4b20"/>
    </g>`;
  }

  function shield(level) {
    if (!level) return "";
    const s = 0.8 + level * 0.15;
    return `<g transform="translate(14 78) scale(${s})">
      <path d="M0 -18 L16 -12 Q16 10 0 20 Q-16 10 -16 -12 Z" fill="#8a96a8" stroke="#3d4757" stroke-width="2.5"/>
      <path d="M0 -11 L0 13 M-9 -2 L9 -2" stroke="#3d4757" stroke-width="2.5"/>
    </g>`;
  }

  function star(level) {
    if (!level) return "";
    let out = "";
    for (let i = 0; i < level; i++) {
      const x = 38 + i * 12 - (level - 1) * 6 + 12;
      out += `<path transform="translate(${x - 12} 96) scale(.55)" d="M12 0 L15 8 L24 8 L17 13 L20 22 L12 17 L4 22 L7 13 L0 8 L9 8 Z" fill="#ffd84d" stroke="#a37a00" stroke-width="1.5"/>`;
    }
    return out;
  }

  function crown() {
    return `<path d="M30 6 L36 -12 L44 2 L50 -16 L56 2 L64 -12 L70 6 Z" fill="#ffd84d" stroke="#a37a00" stroke-width="2" transform="translate(0 2)"/>`;
  }

  // Tegner en figur som SVG. opts: { size, crown }
  function figureSvg(figure, upgrades, opts = {}) {
    figure = figure || {};
    upgrades = upgrades || {};
    const size = opts.size || 80;
    const color = figure.color || FIGURE_OPTIONS.color[0];
    const hatY = figure.body === "trekant" ? -4 : 0;
    return `<svg class="figure-svg" width="${size}" height="${size * 1.2}" viewBox="0 -20 100 132" aria-hidden="true">
      ${shield(upgrades.shield)}
      ${bodyShape(figure.body, color)}
      <g transform="translate(0 ${figure.body === "trekant" ? 8 : 0})">${eyes(figure.eyes)}${extraFace(figure.extra)}</g>
      ${extraBody(figure.extra)}
      <g transform="translate(0 ${hatY})">${hat(figure.hat)}</g>
      ${sword(upgrades.sword)}
      ${star(upgrades.star)}
      ${opts.crown ? crown() : ""}
    </svg>`;
  }

  // ---------- Former til runde 3 ----------

  const SHAPE_COLORS = { "rød": "#e53935", "blå": "#1e66f5", "grønn": "#2e9e44", "gul": "#f5c400" };

  function shapeSvg(cell) {
    if (!cell) return "";
    const fill = SHAPE_COLORS[cell.c] || "#999";
    let shape;
    switch (cell.s) {
      case "firkant": shape = `<rect x="14" y="14" width="72" height="72" rx="6" fill="${fill}"/>`; break;
      case "sirkel": shape = `<circle cx="50" cy="50" r="38" fill="${fill}"/>`; break;
      case "trekant": shape = `<polygon points="50,10 90,88 10,88" fill="${fill}"/>`; break;
      case "pil": shape = `<polygon points="50,6 90,46 64,46 64,94 36,94 36,46 10,46" fill="${fill}"/>`; break;
      case "halvsirkel": shape = `<path d="M8 72 A42 42 0 0 1 92 72 Z" fill="${fill}"/>`; break;
      default: shape = "";
    }
    return `<svg viewBox="0 0 100 100"><g transform="rotate(${(cell.r || 0) * 90} 50 50)">${shape}</g></svg>`;
  }

  function gridHtml(cells, size, opts = {}) {
    const items = cells.map((cell, i) => {
      const inner = shapeSvg(cell);
      return opts.clickable
        ? `<button class="cell" data-cell="${i}">${inner}</button>`
        : `<div class="cell">${inner}</div>`;
    }).join("");
    return `<div class="grid" style="grid-template-columns: repeat(${size}, 1fr)">${items}</div>`;
  }

  // ---------- Lagring ----------

  function store(key, value) {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem(key));
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      return null;
    }
  }

  // Felles visninger for nye leker
  function lightsHtml(timing) {
    const lights = Array.from({ length: timing.lights }, () => `<div class="f1-light"></div>`).join("");
    return `<div class="f1-lights" data-lights data-lights-at="${timing.lightsAt}" data-light-ms="${timing.lightMs}" data-out-at="${timing.outAt}">${lights}</div>`;
  }

  function mineHtml(g, cls = "") {
    return `<span class="mine-value ${cls}" data-mine data-start="${g.startedAt}" data-sec-ms="${g.secMs}" data-pps="${g.pps}" data-accel="${g.accel}"></span>`;
  }

  // Labyrint med fliser (1 = vegg) og baller, brukt av Labyrint og Ball gjennom labyrint
  function tileMazeSvg(grid, goal, balls = []) {
    const { W, H, tiles } = grid;
    let walls = "";
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y * W + x]) walls += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
    const dots = balls.filter(Boolean).map(b => `<circle cx="${b.x}" cy="${b.y}" r="0.3" fill="${b.color || "#ffd700"}" stroke="#fff" stroke-width="0.07"/>`).join("");
    // Målet: rutete målflagg (ikke en farge, så det ikke forveksles med et lag)
    const gx = goal.x - 0.42, gy = goal.y - 0.42, q = 0.21;
    let flag = `<rect x="${gx}" y="${gy}" width="0.84" height="0.84" fill="#fff" stroke="#1f1b16" stroke-width="0.04"/>`;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) flag += `<rect x="${gx + i * q}" y="${gy + j * q}" width="${q}" height="${q}" fill="#111"/>`;
    return `<svg class="ballmaze-svg" viewBox="0 0 ${W} ${H}"><g fill="#3a1d7a">${walls}</g>${flag}${dots}</svg>`;
  }

  // Pause-skjerm over alt annet. Hosten får en knapp for å fortsette.
  // Bomben: mørk når den er kald, knallrød når den er nær å sprenge
  function bombColor(heat) {
    const h = Math.max(0, Math.min(1, heat || 0));
    const mix = (a, b) => Math.round(a + (b - a) * h);
    return `rgb(${mix(92, 255)}, ${mix(70, 99)}, ${mix(150, 71)})`;
  }
  function bombSvg(heat, opts = {}) {
    const boom = opts.boom;
    return `<div class="bomb ${boom ? "boom" : ""}" data-bomb style="--heat:${(heat || 0).toFixed(2)}">
      ${boom ? `<div class="bomb-boom">💥</div>` : `<svg viewBox="0 0 100 100" class="bomb-svg">
        <path d="M62 22 Q70 8 82 12" stroke="#c9a36b" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle class="bomb-spark" cx="83" cy="11" r="5" fill="#ffd23f"/>
        <rect x="52" y="18" width="16" height="12" rx="3" fill="#555" transform="rotate(25 60 24)"/>
        <circle class="bomb-body" cx="48" cy="58" r="34" fill="${bombColor(heat)}"/>
        <circle cx="36" cy="46" r="8" fill="rgba(255,255,255,.25)"/></svg>`}
    </div>`;
  }

  // Pause: skjermen fryses (alt står stille), og en liten pauseknapp vises i et ledig hjørne.
  // Hosten kan trykke på den for å fortsette.
  function showPause(paused, isHost) {
    document.body.classList.toggle("paused", paused);
    let el = document.querySelector(".pause-chip");
    if (!paused) {
      if (el) el.remove();
      return;
    }
    if (el) return;
    el = document.createElement(isHost ? "button" : "div");
    el.className = "pause-chip";
    if (isHost) {
      el.dataset.send = JSON.stringify({ type: "resume", data: {} });
      el.title = "Fortsett spillet";
      el.innerHTML = `<span class="pause-bars"></span><b>Pause</b><span class="pause-go">▶ Fortsett</span>`;
    } else {
      el.innerHTML = `<span class="pause-bars"></span><b>Pause</b>`;
    }
    document.body.appendChild(el);
  }

  // Deler lenken til et spill. Bruker telefonens delingsmeny hvis den finnes, ellers kopierer lenken.
  // Lenken spillerne bruker for å bli med (går rett til innloggingen)
  function joinUrl(code) {
    return `${location.origin}/spill.html?kode=${encodeURIComponent(code)}`;
  }

  async function shareGame(code, button) {
    const url = joinUrl(code);
    if (navigator.share) {
      try {
        await navigator.share({ title: "Gameshow", text: `Bli med i Gameshow! Koden er ${code}.`, url });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
    }
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch (e) {
      copied = false;
    }
    if (!copied) {
      window.prompt("Kopier lenken:", url);
      return;
    }
    if (button) {
      const label = button.textContent;
      button.textContent = "Lenke kopiert!";
      setTimeout(() => { button.textContent = label; }, 2000);
    }
  }

  // Tilbakemelding: velg Bugg eller Idé, skriv en melding og send til serveren.
  function openFeedback(context) {
    if (document.querySelector(".feedback-overlay")) return;
    const overlay = document.createElement("div");
    overlay.className = "feedback-overlay";
    overlay.innerHTML = `
      <form class="feedback-box">
        <h2>Tilbakemelding</h2>
        <div class="feedback-kinds">
          <button type="button" class="secondary selected" data-kind="bugg">🐞 Bugg</button>
          <button type="button" class="secondary" data-kind="ide">💡 Idé</button>
        </div>
        <textarea maxlength="2000" rows="5" placeholder="Hva skjedde, eller hva har du lyst på?" required></textarea>
        <p class="feedback-status"></p>
        <div class="feedback-actions">
          <button type="button" class="secondary" data-close>Avbryt</button>
          <button type="submit">Send</button>
        </div>
      </form>`;
    document.body.appendChild(overlay);

    const form = overlay.querySelector("form");
    const text = overlay.querySelector("textarea");
    const status = overlay.querySelector(".feedback-status");
    const submit = overlay.querySelector("button[type=submit]");
    let kind = "bugg";
    const close = () => overlay.remove();

    overlay.addEventListener("click", event => {
      if (event.target === overlay || event.target.closest("[data-close]")) return close();
      const kindButton = event.target.closest("[data-kind]");
      if (kindButton) {
        kind = kindButton.dataset.kind;
        overlay.querySelectorAll("[data-kind]").forEach(b => b.classList.toggle("selected", b === kindButton));
      }
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const message = text.value.trim();
      if (!message) return;
      submit.disabled = true;
      status.textContent = "";
      try {
        await api("/api/feedback", { kind, message, context: context || location.pathname });
        form.innerHTML = `<h2>Takk!</h2><p>Tilbakemeldingen er sendt.</p><div class="feedback-actions"><button type="button" data-close>Lukk</button></div>`;
      } catch (e) {
        status.textContent = e.message;
        submit.disabled = false;
      }
    });

    text.focus();
  }

  // Gammel eller ukjent lenke: de store GAMESHOW-bokstavene tar deg til forsiden, der du kan lage et nytt spill.
  function goneHtml(heading, text) {
    return `<div class="gone-screen">
      <a class="gone-brand" href="./" title="Til forsiden – lag et nytt spill" aria-label="GAMESHOW"><span class="logo-letters"><span>G</span><span>A</span><span>M</span><span>E</span><span>S</span><span>H</span><span>O</span><span>W</span></span></a>
      <h2>${esc(heading)}</h2>
      ${text ? `<p class="muted">${esc(text)}</p>` : ""}
      <p class="muted">Trykk på <b>GAMESHOW</b> for å gå til forsiden og starte et nytt spill.</p>
    </div>`;
  }

  return {
    goneHtml,
    esc, attr, api, connect, now, startCountdowns, countdown, render, onFrame,
    figureSvg, FIGURE_OPTIONS, shapeSvg, gridHtml, SHAPE_COLORS, store, lightsHtml, mineHtml,
    shareGame, openFeedback, joinUrl, tileMazeSvg, bombSvg, bombColor
  };
})();
