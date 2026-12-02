/*
  Mobilen til spilleren. Viser hemmelige valg, terninger, ord, rutenett,
  shop og kortbeholdning. All tilstand kommer fra serveren.
*/

(function() {
  const { esc, attr, api, connect, countdown, render, figureSvg, FIGURE_OPTIONS, gridHtml, shapeSvg, store } = GS;
  const params = new URLSearchParams(location.search);
  const code = (params.get("kode") || "").toUpperCase();
  const tokenKey = `gs-player-${code}`;

  const els = {
    top: document.getElementById("top"),
    main: document.getElementById("main"),
    overlay: document.getElementById("overlay"),
    toasts: document.getElementById("toasts")
  };

  let token = store(tokenKey);
  let view = null;
  let gameInfo = {}; // fra /api/check: hostPlays osv.
  // Host som spiller: hosten har host-nøkkelen på denne enheten og får host-knappene i et eget panel
  const hostToken = store(`gs-host-${code}`);
  let seenToast = store(`gs-toast-${code}`) || 0;

  // Lokal UI-tilstand (ikke hemmelig, bare for denne mobilen)
  const ui = {
    overlay: null, // null | shop | cards | figure
    cardId: null, // valgt kort som skal brukes
    figure: Object.assign({ color: FIGURE_OPTIONS.color[5], body: "rund", eyes: "glad", hat: "ingen", extra: "ingen" }, store("gs-figure") || {}),
    dieId: null,
    adjust: 0,
    shape: "trekant",
    color: "rød",
    rot: 0,
    erase: false,
    finalOutcome: null
  };

  if (!code) {
    location.href = "./";
    return;
  }

  GS.startCountdowns();

  // ---------- Oppstart ----------

  async function boot() {
    if (token) {
      try {
        const res = await api("/api/check", { code, token });
        if (res.isPlayer) return start();
      } catch (e) {
        if (/Fant ikke spillet/.test(e.message)) return showMissing();
      }
      token = null;
      store(tokenKey, null);
    }
    try {
      gameInfo = await api("/api/check", { code });
      showJoin();
    } catch (e) {
      showMissing();
    }
  }

  function showMissing() {
    els.main.innerHTML = GS.goneHtml("Fant ikke spillet", "Lenken er gammel, eller koden er feil.");
  }

  function figureBuilder() {
    const f = ui.figure;
    const row = (key, labels) => `<div class="choice-row">${FIGURE_OPTIONS[key].map(v => `
      <button type="button" class="secondary ${f[key] === v ? "selected" : ""}" data-fig="${key}" data-val="${esc(v)}">${esc(labels ? labels[v] || v : v)}</button>`).join("")}</div>`;
    const colors = `<div class="choice-row">${FIGURE_OPTIONS.color.map(c => `
      <button type="button" class="swatch ${f.color === c ? "selected" : ""}" style="background:${c}" data-fig="color" data-val="${c}" aria-label="Farge"></button>`).join("")}</div>`;
    return `
      <div class="builder-preview">${figureSvg(f, {}, { size: 130 })}</div>
      <div class="col"><b>Farge</b>${colors}</div>
      <div class="col"><b>Kropp</b>${row("body")}</div>
      <div class="col"><b>Ansikt</b>${row("eyes")}</div>
      <div class="col"><b>Hodeplagg</b>${row("hat")}</div>
      <div class="col"><b>Tilbehør</b>${row("extra")}</div>
      <button type="button" class="secondary" data-fig="random" data-val="1">🎲 Tilfeldig figur</button>`;
  }

  function showJoin(error = "") {
    const displayChoice = gameInfo.hostPlays && !hostToken
      ? `<div class="col" style="gap:6px">
          <button type="button" class="secondary huge-btn" id="become-display">📺 Bli hovedskjermen</button>
          <p class="muted" style="margin:0">Bruk denne enheten (TV/PC) som felles skjerm som alle ser på. Den spiller ikke.</p>
        </div>
        <div class="landing-divider"><span>eller spill selv</span></div>`
      : "";
    const hostNote = hostToken
      ? `<p class="host-note">🎛 Du er host. Bli med som spiller, så finner du host-knappene øverst på skjermen.</p>`
      : "";
    const html = `
      <h1>Bli med i ${esc(code)}</h1>
      ${hostNote}
      ${displayChoice}
      <form id="join" class="col">
        <label for="name" class="big">Ditt navn</label>
        <input id="name" maxlength="16" autocomplete="off" placeholder="Navn" required />
        <p class="muted" style="margin:0">Mistet du forbindelsen? Skriv samme navn som før, så kommer du tilbake.</p>
        <h2 style="margin-top:10px">Lag figuren din</h2>
        <div id="builder" class="col">${figureBuilder()}</div>
        <button type="submit" class="huge-btn">Bli med!</button>
        <p class="error-text">${esc(error)}</p>
      </form>`;
    els.main.innerHTML = html;
    const displayBtn = document.getElementById("become-display");
    if (displayBtn) displayBtn.addEventListener("click", () => {
      location.href = `host.html?kode=${encodeURIComponent(code)}&visning=1`;
    });
    document.getElementById("join").addEventListener("submit", async e => {
      e.preventDefault();
      const name = document.getElementById("name").value.trim();
      if (!name) return;
      try {
        const res = await api("/api/join", { code, name, figure: ui.figure });
        token = res.token;
        store(tokenKey, token);
        store("gs-figure", ui.figure);
        start();
      } catch (err) {
        const keep = document.getElementById("name").value;
        showJoin(err.message);
        document.getElementById("name").value = keep;
      }
    });
  }

  function start() {
    els.main.innerHTML = `<div class="waiting"><p>Kobler til …</p></div>`;
    connect(code, token, v => {
      view = v;
      draw();
    }, status => {
      if (status === "kicked" || status === "gone") {
        store(tokenKey, null);
        els.top.classList.add("hidden");
        els.overlay.classList.add("hidden");
        closeHostPanel();
        els.main.innerHTML = status === "kicked"
          ? GS.goneHtml("Du ble fjernet fra spillet", "")
          : GS.goneHtml("Spillet finnes ikke lenger", "Lenken er gammel. Spill blir slettet etter en stund uten aktivitet.");
      }
    });
  }

  // ---------- Handlinger ----------

  async function send(type, data) {
    try {
      await api("/api/action", { code, token, type, data });
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  }

  function round(action, data = {}) {
    return send("round", { action, ...data });
  }

  function toast(text, error = false) {
    const el = document.createElement("div");
    el.className = `toast ${error ? "error" : ""}`;
    el.textContent = text;
    el.addEventListener("click", () => el.remove());
    els.toasts.appendChild(el);
    while (els.toasts.children.length > 3) els.toasts.firstChild.remove();
    setTimeout(() => el.remove(), error ? 3500 : 4000);
  }

  document.addEventListener("click", async e => {
    const t = e.target.closest("button, [data-cell]");
    if (!t) return;

    // Figurbygger
    if (t.dataset.fig) {
      if (t.dataset.fig === "random") {
        const pick = list => list[Math.floor(Math.random() * list.length)];
        ui.figure = Object.fromEntries(Object.entries(FIGURE_OPTIONS).map(([k, list]) => [k, pick(list)]));
      } else {
        ui.figure = { ...ui.figure, [t.dataset.fig]: t.dataset.val };
      }
      const builder = document.getElementById("builder");
      if (builder) builder.innerHTML = figureBuilder();
      return;
    }
    if (t.dataset.send) {
      const { type, data } = JSON.parse(t.dataset.send);
      if (t.dataset.confirm && !confirm(t.dataset.confirm)) return;
      t.disabled = true;
      await send(type, data || {});
      t.disabled = false;
      return;
    }
    if (t.dataset.ui) {
      handleUi(t.dataset.ui, t.dataset);
      return;
    }
    if (t.dataset.cell !== undefined) {
      placeShape(Number(t.dataset.cell));
    }
  });

  async function handleUi(action, data) {
    switch (action) {
      case "open":
        ui.overlay = data.panel;
        ui.cardId = null;
        if (data.panel === "figure") ui.figure = { ...view.me.figure };
        break;
      case "close":
        ui.overlay = null;
        ui.cardId = null;
        break;
      case "pickCard":
        ui.cardId = data.card;
        break;
      case "useOn": {
        const card = view.me.inventory.find(c => c.id === ui.cardId);
        const target = view.others.find(o => o.id === data.target);
        if (!card || !target) break;
        const text = card.card === "steal"
          ? `Stjele ${card.value} poeng fra ${target.name}? Husk å si det høyt!`
          : `Bruke Blokk på ${target.name}? Neste bonus hen får, blir stoppet.`;
        if (!confirm(text)) break;
        if (await send("useCard", { cardId: card.id, targetId: target.id })) {
          ui.overlay = null;
          ui.cardId = null;
          if (card.card === "steal") toast(`Si det høyt: «${target.name}, jeg stjeler fra deg!»`);
        }
        break;
      }
      case "saveFigure":
        store("gs-figure", ui.figure);
        if (await send("figure", { figure: ui.figure })) ui.overlay = null;
        break;
      case "die":
        ui.dieId = Number(data.die);
        break;
      case "adjust":
        ui.adjust = Number(data.v);
        break;
      case "placeDie":
        if (!ui.dieId) {
          toast("Velg en terning først.", true);
          break;
        }
        if (await round("place", { dieId: ui.dieId, slot: data.slot, adjust: data.slot === "focus" ? 0 : ui.adjust })) {
          ui.dieId = null;
          ui.adjust = 0;
        }
        break;
      case "shape":
        ui.shape = data.v;
        ui.erase = false;
        break;
      case "color":
        ui.color = data.v;
        ui.erase = false;
        break;
      case "rotate":
        ui.rot = (ui.rot + 1) % 4;
        break;
      case "erase":
        ui.erase = !ui.erase;
        break;
      case "betQuick": {
        const input = document.getElementById(data.input);
        if (input) {
          input.value = data.v;
          input.dataset.dirty = "1";
        }
        return;
      }
      case "sendAmount": {
        const input = document.getElementById(data.input);
        const amount = Math.floor(Number(input && input.value));
        if (!Number.isFinite(amount) || amount < 0) {
          toast("Skriv inn et tall.", true);
          return;
        }
        if (data.kind === "finalBet") {
          if (!ui.finalOutcome) {
            toast("Velg hva du tror skjer først.", true);
            return;
          }
          if (await round("bet", { outcome: ui.finalOutcome, stake: amount })) toast("Innsatsen er registrert.");
        } else if (data.kind === "auksjon") {
          if (await round("bid", { amount })) toast("Budet er registrert.");
        } else if (await send(data.kind, { amount })) {
          toast("Registrert!");
          if (input) delete input.dataset.dirty;
        }
        return;
      }
      case "sendText": {
        // Fritekst/tall til en runde: data-action = rundehandling, data-field = feltnavn
        const input = document.getElementById(data.input);
        const value = input ? input.value.trim() : "";
        if (!value) {
          toast("Skriv noe først.", true);
          return;
        }
        if (await round(data.action, { [data.field]: value })) {
          if (input && data.keep !== "1") {
            input.value = "";
            delete input.dataset.dirty;
          }
        }
        return;
      }
      case "tegnColor":
        tegn.color = Number(data.v);
        break;
      case "tegnClear":
        tegnReset(tegn.key);
        round("clear");
        break;
      case "seqTap": {
        const g = view.game;
        if (!g || g.type !== "sekvens") break;
        seqInput.taps.push(Number(data.v));
        if (seqInput.taps.length >= g.length) {
          const seq = seqInput.taps.slice();
          seqInput.taps = [];
          round("submit", { seq });
        }
        break;
      }
      case "seqUndo":
        seqInput.taps.pop();
        break;
      case "charadesPick":
        ui.charadesPick = ui.charadesPick ? null : (view.game && view.game.word);
        break;
      case "motion":
        await enableMotion();
        return;
      case "calibrate":
        calibrate();
        break;
      case "mafiaAccuse":
        ui.mafiaAccuse = !ui.mafiaAccuse;
        break;
      case "finalOutcome":
        ui.finalOutcome = data.v;
        break;
      case "lpPick": {
        const picked = ui.lpPicked || [];
        ui.lpPicked = picked.includes(data.id) ? picked.filter(x => x !== data.id) : picked.concat(data.id).slice(-2);
        break;
      }
    }
    draw();
  }

  // Enter i et tekstfelt trykker på send-knappen som hører til feltet
  document.addEventListener("keydown", e => {
    if (e.key !== "Enter" || !e.target.matches("input[id]")) return;
    const btn = document.querySelector(`[data-input="${CSS.escape(e.target.id)}"]`);
    if (btn) {
      e.preventDefault();
      btn.click();
    }
  });

  // Hvem er hvilket dyr?: valg i nedtrekksmenyene sendes med en gang
  document.addEventListener("change", e => {
    const sel = e.target.closest("[data-match]");
    if (sel) round("match", { target: sel.dataset.match, item: sel.value === "" ? null : Number(sel.value) });
  });

  /*
    Reaksjonstest: tiden måles HER, på mobilen, fra lysene slukker på skjermen til trykket.
    Lysene styres av server-tid (GS.now), og øyeblikket de slukker registreres med performance.now().
  */
  const reaction = { outAt: null, outPerf: null, sent: false };
  GS.onFrame(t => {
    const g = view && view.phase === "round" && view.game;
    if (!g || g.type !== "reaksjon" || g.step !== "running") return;
    if (reaction.outAt !== g.timing.outAt) Object.assign(reaction, { outAt: g.timing.outAt, outPerf: null, sent: g.reported });
    if (reaction.outPerf === null && t >= reaction.outAt) reaction.outPerf = performance.now();
  });
  document.addEventListener("pointerdown", e => {
    if (!e.target.closest("[data-react]") || reaction.sent || !reaction.outAt) return;
    e.preventDefault();
    reaction.sent = true;
    const data = reaction.outPerf === null ? { falseStart: true } : { ms: Math.round(performance.now() - reaction.outPerf) };
    const pad = document.querySelector("[data-react]");
    if (pad) pad.textContent = data.falseStart ? "TYVSTART!" : `${data.ms} ms`;
    round("react", data);
  });

  function placeShape(index) {
    const g = view && view.game;
    if (!g || g.type !== "draw" || g.role !== "builder") return;
    const current = g.board[index];
    let cell = { s: ui.shape, c: ui.color, r: ui.rot };
    if (ui.erase) cell = null;
    else if (current && current.s === cell.s && current.c === cell.c && current.r === cell.r) cell = null;
    round("cell", { index, cell });
  }

  function sendBtn(label, type, data, cls = "", confirmText = "") {
    return `<button class="${cls}" data-send="${attr({ type, data })}" ${confirmText ? `data-confirm="${esc(confirmText)}"` : ""}>${label}</button>`;
  }

  function roundBtn(label, action, data = {}, cls = "") {
    return sendBtn(label, "round", { action, ...data }, cls);
  }

  function uiBtn(label, action, data = {}, cls = "") {
    const attrs = Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ");
    return `<button class="${cls}" data-ui="${action}" ${attrs}>${label}</button>`;
  }

  // ---------- Tegning ----------

  let lastMainPhase = null;
  function draw() {
    if (!view) return;
    drawToasts();
    drawTop();
    drawOverlay();
    render(els.main, drawMain());
    // Forklaringsvideoen på introsiden. Stoppes når spillet starter.
    if (view.phase === "intro" && GS.explainer) GS.explainer.attach(document.getElementById("intro-explainer"), view.round);
    else if (lastMainPhase === "intro" && GS.explainer) GS.explainer.stop();
    lastMainPhase = view.phase;
    tegnPaint();
  }

  function drawToasts() {
    let newest = seenToast;
    view.toasts.forEach(t => {
      if (t.id <= seenToast) return;
      toast(t.text);
      newest = Math.max(newest, t.id);
    });
    if (newest !== seenToast) {
      seenToast = newest;
      store(`gs-toast-${code}`, seenToast);
      send("seenToasts", { upTo: seenToast });
    }
  }

  function drawTop() {
    const me = view.me;
    els.top.classList.remove("hidden");
    const cards = me.inventory.length;
    render(els.top, `
      <div class="who">${figureSvg(me.figure, me.upgrades, { size: 30 })}<b>${esc(me.name)}</b>
        ${me.catchUp ? `<span class="badge">×2 (${me.catchUp})</span>` : ""}</div>
      <span class="score">${me.score} p</span>
      ${view.shop.open ? uiBtn("🛒", "open", { panel: "shop" }, "secondary") : ""}
      ${uiBtn(`🃏 ${cards}`, "open", { panel: "cards" }, "secondary")}
      ${hostToken ? `<button class="host-toggle" data-host-panel="1" title="Host-knappene">🎛 Host</button>` : ""}`);
  }

  // ---------- Host-panelet (host som spiller) ----------
  // Hovedskjermens knapper i kontrollmodus, i en ramme over spillervisningen. Lastes én gang og beholdes.
  let hostPanel = null;
  function openHostPanel() {
    if (!hostPanel) {
      hostPanel = document.createElement("div");
      hostPanel.className = "host-panel hidden";
      hostPanel.innerHTML = `<div class="host-panel-head"><b>🎛 Host-knapper</b>
          <button class="secondary small" data-host-panel="1">✕ Tilbake til spillet</button></div>
        <iframe title="Host-knapper" src="host.html?kode=${encodeURIComponent(code)}&kontroll=1"></iframe>`;
      document.body.appendChild(hostPanel);
    }
    hostPanel.classList.remove("hidden");
  }
  function closeHostPanel() {
    if (hostPanel) hostPanel.classList.add("hidden");
  }
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-host-panel]")) return;
    if (hostPanel && !hostPanel.classList.contains("hidden")) closeHostPanel();
    else openHostPanel();
  });

  function drawOverlay() {
    // Tyveri mot deg går foran alt annet.
    if (view.theftIncoming) {
      const t = view.theftIncoming;
      els.overlay.className = "overlay theft";
      render(els.overlay, `<div class="sheet">
        <h1 style="color:white">TYVERI!</h1>
        <p class="big">${esc(t.thiefName)} prøver å stjele ${t.value} poeng fra deg!</p>
        ${countdown(t.endsAt)}
        ${t.hasUno ? sendBtn("🔄 Uno reverse", "respondTheft", { response: "uno" }, "huge-btn pink") : ""}
        ${t.hasBlock ? sendBtn("🛡️ Blokk", "respondTheft", { response: "block" }, "huge-btn good") : ""}
        <p class="muted">Vent ut tiden, så mister du ingen poeng – bare tiden. Shopen er sperret så lenge.</p>
        ${sendBtn("Godta", "respondTheft", { response: "accept" }, "secondary")}
      </div>`);
      return;
    }
    if (!ui.overlay) {
      els.overlay.className = "overlay hidden";
      render(els.overlay, "");
      return;
    }
    els.overlay.className = "overlay";
    const head = title => `<div class="sheet-head"><h2>${title}</h2>${uiBtn("Lukk", "close", {}, "secondary")}</div>`;
    let html = "";
    if (ui.overlay === "shop") html = head("Shop") + shopHtml();
    if (ui.overlay === "cards") html = head("Dine kort") + cardsHtml();
    if (ui.overlay === "figure") html = head("Endre figur") + `<div id="builder" class="col">${figureBuilder()}</div>${uiBtn("Lagre figuren", "saveFigure", {}, "huge-btn")}`;
    render(els.overlay, `<div class="sheet">${html}</div>`);
  }

  function shopHtml() {
    const shop = view.shop;
    if (!shop.open) return `<p>Shopen er stengt.</p>`;
    if (shop.locked) return `<p class="big">Shopen er sperret mens noen stjeler fra deg!</p>`;
    const me = view.me;
    const items = shop.items.map(item => {
      const level = item.kind === "upgrade" ? me.upgrades[item.upgrade] : null;
      const maxed = item.kind === "upgrade" && level >= item.max;
      const owned = item.kind === "card" ? me.inventory.filter(c => c.name === item.name).length : 0;
      return `<div class="panel item-card">
        <div><b>${esc(item.name)}</b>${level !== null ? ` <span class="tag">${level}/${item.max}</span>` : ""}${owned ? ` <span class="tag">Har ${owned}</span>` : ""}
          <div class="desc">${esc(item.desc)}</div></div>
        ${sendBtn(`${item.price}`, "buy", { itemId: item.id }, "", `Kjøpe ${item.name} for ${item.price} poeng?`).replace("<button", `<button ${maxed || me.score < item.price ? "disabled" : ""}`)}
      </div>`;
    }).join("");
    return `<p class="muted">Bare «1 handling utført» vises på hovedskjermen. Shopen stenger når ca. 70 % av spillet er ferdig.</p>${items}`;
  }

  function cardsHtml() {
    const inv = view.me.inventory;
    if (ui.cardId) {
      const card = inv.find(c => c.id === ui.cardId);
      if (!card) {
        ui.cardId = null;
        return cardsHtml();
      }
      if (view.theftBusy && card.card === "steal") return `<p>Et annet tyveri pågår. Vent litt.</p>${uiBtn("Tilbake", "pickCard", { card: "" }, "secondary")}`;
      const targets = view.others.map(o => uiBtn(esc(o.name), "useOn", { target: o.id }, "secondary")).join("");
      return `<p class="big">${esc(card.name)} – velg spiller:</p><div class="col">${targets}</div>${uiBtn("Tilbake", "pickCard", { card: "" }, "secondary")}`;
    }
    if (!inv.length) return `<p class="muted">Du har ingen kort. Kjøp dem i shopen.</p>`;
    const list = inv.map(c => {
      const canUse = c.card !== "uno";
      return `<div class="panel item-card">
        <div><b>${esc(c.name)}</b><div class="desc">${c.card === "uno" ? "Brukes i svarvinduet når noen stjeler fra deg." : c.card === "block" ? "Brukes i svarvinduet, eller mot en annen spillers neste bonus." : "Stjel fra en annen spiller."}</div></div>
        ${canUse ? uiBtn("Bruk", "pickCard", { card: c.id }) : ""}
      </div>`;
    }).join("");
    return list;
  }

  function waiting(title, text = "") {
    return `<div class="waiting">
      <div class="fig-wrap">${figureSvg(view.me.figure, view.me.upgrades, { size: 110 })}</div>
      <h1>${title}</h1>${text ? `<p class="big muted">${text}</p>` : ""}
    </div>`;
  }

  function drawMain() {
    switch (view.phase) {
      case "lobby": {
        const others = view.others.map(o => `<div class="p-mate">${figureSvg(o.figure, o.upgrades, { size: 44 })}<small>${esc(o.name)}</small></div>`).join("");
        return waiting("Du er med!", "Vent på at hosten starter spillet.") +
          `<div class="p-section"><div class="eyebrow">Med i spillet (${view.others.length + 1})</div>
            <div class="p-mates">${others || `<p class="muted">Du er den første. Del QR-koden!</p>`}</div></div>` +
          uiBtn("✏️ Endre figur", "open", { panel: "figure" }, "secondary");
      }
      case "intro":
        return `${roundHeader()}<div class="p-intro"><h1>${esc(view.round.title)}</h1><span class="p-tag">${esc(view.round.tag)}</span>
          <div class="intro-explainer" id="intro-explainer"></div>
          <ul class="p-rules">${(view.round.rules || []).map(r => `<li>${esc(r)}</li>`).join("")}</ul>
          <p class="center muted">Starter snart – følg med på hovedskjermen!</p></div>`;
      case "betting": return mainBetting();
      case "buyTeammate": return mainBuy();
      case "leaderPower": return mainLeaderPower();
      case "round": return mainRound();
      case "roundEnd": {
        const w = view.winners || [];
        const iWon = w.includes(view.me.name);
        const head = iWon ? "Du vant! 🏆" : w.length ? `🏆 ${w.map(esc).join(" og ")} vant` : `${esc(view.round.title)} er ferdig`;
        return waiting(head, `${esc(view.round.title)} er ferdig. Du har ${view.me.score} poeng.`) + rateBox();
      }
      case "results": {
        const r = view.results;
        return waiting(r.place === 1 ? "Du vant! 🏆" : `Du ble nr. ${r.place} av ${r.total}`, `Vinner: ${esc(r.winner)} · Du endte på ${view.me.score} poeng.`) + (view.round ? rateBox() : "");
      }
    }
    return "";
  }

  // Rate spillet som nettopp er ferdig (1–5 stjerner). Kan endres.
  function rateBox() {
    const mine = view.myRating || 0;
    const stars = [1, 2, 3, 4, 5].map(n =>
      `<button class="star ${n <= mine ? "on" : ""}" data-send="${attr({ type: "rate", data: { stars: n } })}" aria-label="${n} stjerner">★</button>`).join("");
    return `<div class="rate-box"><p>Hva synes du om <b>${esc(view.round.title)}</b>?</p><div class="stars">${stars}</div>
      ${mine ? `<p class="muted">Takk! Du ga ${mine} av 5.</p>` : ""}</div>`;
  }

  function amountForm(id, kind, max, current, label) {
    const quick = [0, 0.1, 0.25, 0.5, 1].map(f => {
      const v = Math.floor(max * f);
      const text = f === 0 ? "0" : f === 1 ? "Alt" : `${f * 100}%`;
      return uiBtn(text, "betQuick", { input: id, v }, "secondary");
    }).join("");
    return `<div class="panel col">
      <label for="${id}" class="big">${label}</label>
      <input id="${id}" type="number" inputmode="numeric" min="0" max="${max}" placeholder="0–${max}" />
      <div class="row">${quick}</div>
      ${uiBtn("Send", "sendAmount", { input: id, kind }, "huge-btn")}
      ${current !== null && current !== undefined ? `<p class="center">Registrert: <b>${current}</b> (du kan endre)</p>` : ""}
    </div>`;
  }

  function mainBetting() {
    const b = view.betting;
    return `<h1>Bettingpause! ${countdown(view.autoAt)}</h1>
      <p>Sats poeng i hemmelighet. Du vet ikke hva neste spill er! Gjør du det bra (over halvparten av maks poeng), vinner du innsatsen. Ellers taper du den.</p>
      ${amountForm("bet-amount", "bet", b.max, b.myBet, `Innsats (maks ${b.max})`)}`;
  }

  function mainBuy() {
    const b = view.buy;
    if (b.step === "bidding") {
      return `<h1>Kjøp en medspiller ${countdown(b.endsAt)}</h1>
        <p>By poeng i hemmelighet. Høyeste bud velger medspiller først i neste runde. Budet trekkes fra poengene dine.</p>
        ${amountForm("bid-amount", "bid", view.me.score, b.myBid, "Ditt bud")}`;
    }
    if (b.step === "picking" && b.myTurn) {
      return `<h1>Velg medspiller!</h1><p>${countdown(b.endsAt)} sekunder</p>
        <div class="col">${b.available.map(p => sendBtn(esc(p.name), "pickTeammate", { targetId: p.id }, "huge-btn secondary")).join("")}</div>`;
    }
    return waiting("Kjøp en medspiller", b.pickerName ? `${esc(b.pickerName)} velger …` : "Venter …");
  }

  function mainLeaderPower() {
    const lp = view.leaderPower;
    if (!lp.isLeader) return waiting("Lederen bestemmer …", `Går videre om ${countdown(lp.endsAt)} s.`);
    if (lp.kind === "option") {
      return `<h1>Du leder!</h1><p class="big">${esc(lp.prompt)}</p><p class="muted">Velg innen ${countdown(lp.endsAt)} s, ellers hoppes valget over.</p>
        <div class="col">${lp.options.map(o => sendBtn(esc(o.label), "leaderPower", { value: o.id }, "huge-btn secondary")).join("")}</div>`;
    }
    // To spillere
    const picked = ui.lpPicked || [];
    const list = lp.options.map(o => `<button class="secondary ${picked.includes(o.id) ? "selected" : ""}" data-ui="lpPick" data-id="${esc(o.id)}">${esc(o.label)}</button>`).join("");
    const ready = picked.length === 2;
    return `<h1>Du leder!</h1><p class="big">${esc(lp.prompt)}</p><p class="muted">Velg innen ${countdown(lp.endsAt)} s, ellers hoppes valget over.</p>
      <div class="col">${list}</div>
      ${ready ? sendBtn("Bekreft", "leaderPower", { value: picked }, "huge-btn") : `<p class="muted center">Velg to spillere.</p>`}`;
  }

  // ---------- Runder ----------

  // Felles overskrift: spillnavn, «Spill X av Y» og fremdrift gjennom hele kvelden
  function roundHeader() {
    const r = view.round;
    if (!r) return "";
    const pct = Math.round(((r.number - (view.phase === "round" ? 0.5 : 1)) / r.total) * 100);
    return `<div class="p-round"><div class="p-round-row"><b>${esc(r.title)}</b><span>Spill ${r.number} av ${r.total}</span></div>
      <div class="p-progress"><div style="width:${pct}%"></div></div></div>`;
  }

  function mainRound() {
    if (!view.inRound) return waiting("Du er med fra neste runde!", "Følg med på hovedskjermen.");
    const g = view.game;
    if (!g) return "";
    const fn = {
      quiz: roundQuiz,
      stand: roundStand,
      vault: roundVault,
      draw: roundDraw,
      mime: roundMime,
      teamDuel: roundTeamDuel,
      alliance: roundAlliance,
      fight: roundFight,
      final: roundFinal,
      lyn: roundLyn,
      dyr: roundDyr,
      tretti: roundTretti,
      tenk: roundTenk,
      auksjon: roundAuksjon,
      reaksjon: roundReaksjon,
      estimat: roundEstimat,
      gruva: roundGruva,
      bilde: roundBilde,
      mafia: roundMafia,
      tegn: roundGuessTurn,
      nynn: roundGuessTurn,
      sekvens: roundSekvens,
      gale: roundGale,
      charades: roundCharades,
      labyrint: roundLabyrint,
      balanse: roundBalanse,
      ballabyrint: roundBallabyrint,
      lyd: roundLyd,
      bombe: roundBombe,
      rodtlys: roundRodtlys,
      bokstav: roundBokstav
    }[g.type];
    return fn ? roundHeader() + fn(g) : "";
  }

  // Tekstfelt med send-knapp (Enter sender også)
  function textForm(id, action, field, placeholder, label, opts = {}) {
    return `<div class="panel col">
      ${label ? `<label for="${id}" class="big">${label}</label>` : ""}
      <input id="${id}" ${opts.number ? `inputmode="decimal"` : ""} autocomplete="off" autocapitalize="off" maxlength="${opts.maxlength || 40}" placeholder="${esc(placeholder)}" ${opts.disabled ? "disabled" : ""} />
      <button class="huge-btn" data-ui="sendText" data-input="${id}" data-action="${action}" data-field="${field}" ${opts.keep ? `data-keep="1"` : ""} ${opts.disabled ? "disabled" : ""}>${opts.button || "Send"}</button>
    </div>`;
  }

  // ---------- Lynrunden ----------

  function roundLyn(g) {
    const head = `<p class="muted">Lynrunden · ${g.index ? `spørsmål ${g.index} av ${g.total}` : "gjør deg klar"}</p>`;
    if (g.step === "countdown") return head + `<div class="waiting"><h1>Gjør deg klar!</h1><div class="big-number">${countdown(g.countdownEndsAt)}</div><p class="big">Se på hovedskjermen.</p></div>`;
    if (g.step === "question") {
      return head + `<p class="center big">Vet du svaret? Trykk!</p>
        ${roundBtn("BUZZ!", "buzz", {}, "buzzer")}`;
    }
    if (g.step === "answering") {
      if (g.timeUp) return head + waiting("Tiden er ute!", `Riktig svar: <b>${esc(g.answer)}</b>`);
      return head + (g.iBuzzed
        ? `<div class="waiting"><h1>Du var først! Svar høyt!</h1><div class="big-number">${countdown(g.answerEndsAt)}</div></div>`
        : waiting(`${esc(g.buzzerName)} svarer …`, "Følg med på hovedskjermen."));
    }
    return head + waiting(esc(g.result || ""), g.answer ? `Riktig svar: <b>${esc(g.answer)}</b>` : "Neste spørsmål kommer …");
  }

  // ---------- Minirunder ----------

  function roundDyr(g) {
    const list = `<div class="chip-list">${g.items.map(it => `<span>${esc(it.label)}</span>`).join("")}</div>`;
    if (g.step === "write") {
      if (g.myAnimal) return waiting(`Du skrev: ${esc(g.myAnimal)}`, `Venter på de andre … ${countdown(g.endsAt)}`);
      return `<h1>Skriv et dyr</h1><p>I hemmelighet! De andre skal gjette at det var deg. ${countdown(g.endsAt)}</p>
        ${textForm("dyr-input", "animal", "text", "F.eks. Pingvin", "", { button: "Send dyret" })}`;
    }
    if (g.step === "show") return `<h1>Her er dyrene</h1><p>Ett av dem er falskt! Koblingen starter om ${countdown(g.endsAt)} s.</p>${list}`;
    if (g.step === "match") {
      if (g.done) return waiting("Koblingene er sendt!", `Venter på de andre … ${countdown(g.endsAt)}`);
      const rows = g.targets.map(t => {
        const current = g.myMatches[t.id];
        const opts = g.choices.map(c => `<option value="${c.n}" ${current === c.n ? "selected" : ""}>${esc(c.label)}</option>`).join("");
        return `<label class="match-row"><b>${esc(t.name)}</b><select data-match="${esc(t.id)}"><option value="">Velg dyr …</option>${opts}</select></label>`;
      }).join("");
      return `<h1>Hvem skrev hva? ${countdown(g.endsAt)}</h1>
        <p class="muted">Ett dyr blir til overs – det er lokkeduen.</p>
        ${list}
        <div class="col">${rows}</div>
        ${roundBtn("Ferdig!", "doneMatching", {}, "huge-btn good")}`;
    }
    const answers = g.answers.map(a => `<div class="panel"><b>${esc(a.label)}</b>: ${a.decoy ? "🎭 ekstra dyr" : a.names.map(esc).join(", ")}</div>`).join("");
    return `<h1>Du fikk ${g.correct} riktige!</h1><p class="big">+${g.correct * 100} poeng</p><div class="col">${answers}</div>`;
  }

  function roundTretti(g) {
    if (g.step === "running") {
      if (g.pressed) return waiting("Registrert!", "Venter på de andre …");
      if (!g.started) {
        return `<h1 class="center">Gjett 30 sekunder</h1><p class="center">Trykk START når du er klar. Da starter tiden din.</p>
          ${roundBtn("START", "start", {}, "buzzer good")}`;
      }
      return `<h1 class="center">Tiden går!</h1><p class="center">Ingen klokke. Tell i hodet, og trykk STOPP etter 30 sekunder.</p>
        ${roundBtn("STOPP", "press", {}, "buzzer bad")}`;
    }
    const m = g.mine;
    if (!m) return waiting("Ferdig!");
    return waiting(m.seconds === null ? "Du trykket ikke!" : `${m.seconds} sekunder`, `${m.off} s unna · ${m.points} poeng`);
  }

  function roundMafia(g) {
    if (g.step === "reveal" || !g.alive) ui.mafiaAccuse = false;
    if (g.step === "reveal") {
      return waiting(g.mafiaName ? `Mafiaen var ${esc(g.mafiaName)}!` : "Blunke-mafia", esc(g.result || ""));
    }
    if (g.isMafia) {
      return `<div class="waiting mafia-role"><div class="mafia-icon">🕶️</div><h1>Du er MAFIA</h1>
        <p class="big">Blunk med ett øye til folk for å drepe dem. Ikke bli sett!</p>
        ${g.step === "play" ? `<p class="big">Drept så langt: <b>${g.kills}</b></p>` : `<p class="muted">Starter om ${countdown(g.endsAt)} s – skjul skjermen!</p>`}</div>`;
    }
    if (!g.alive) {
      return waiting(g.deadHow === "wrong" ? "Feil anklage – du er ute!" : "Du er død 💀", "Hold tett om hvem det var!");
    }
    if (g.step === "roles") {
      return `<div class="waiting"><div class="mafia-icon">🙂</div><h1>Du er borger</h1>
        <p class="big">Finn mafiaen før den blunker til deg! Starter om ${countdown(g.endsAt)} s</p></div>`;
    }
    if (ui.mafiaAccuse) {
      const list = g.targets.map(t => sendBtn(esc(t.name), "round", { action: "accuse", target: t.id }, "secondary",
        `Anklage ${t.name}? Tar du feil, er du ute.`)).join("");
      return `<h1>Hvem er mafiaen?</h1><p>Tar du feil, er du ute.</p><div class="col">${list}</div>
        ${uiBtn("Avbryt", "mafiaAccuse", {}, "secondary")}`;
    }
    return `<h1 class="center">Du er borger 🙂</h1>
      <p class="center">Ble du blunket til? Vent litt, dø dramatisk og trykk her. ${countdown(g.endsAt)} s</p>
      ${roundBtn("💀 Jeg ble drept", "killed", {}, "buzzer bad")}
      ${uiBtn("☝️ Anklag noen", "mafiaAccuse", {}, "huge-btn secondary")}`;
  }

  function roundTenk(g) {
    const head = `<p class="muted">Tenk likt · ${g.index} av ${g.total}</p><h1>${esc(g.prompt)}</h1>`;
    if (g.step === "answer") {
      if (g.myAnswer) return head + waiting(`Du skrev: ${esc(g.myAnswer)}`, `Venter på de andre … ${countdown(g.endsAt)}`);
      return head + `<p>Skriv det du tror <b>flest andre</b> skriver! ${countdown(g.endsAt)}</p>${textForm("tenk-input", "answer", "text", "Ditt svar", "")}`;
    }
    if (!g.myAnswer) return head + waiting("Du svarte ikke.");
    return head + waiting(g.matches ? `${g.matches} tenkte likt som deg!` : "Ingen tenkte som deg.", `Du skrev «${esc(g.myAnswer)}» · +${g.points} poeng`);
  }

  function roundAuksjon(g) {
    if (g.step === "bid") {
      return `<h1>🎁 Auksjon! ${countdown(g.endsAt)}</h1>
        <p>En hemmelig pakke med et tilfeldig antall poeng (100–1500). Den som byr mest, betaler budet og får pakken. Ved likt bud vinner den som bød først.</p>
        ${amountForm("auksjon-bid", "auksjon", g.max, g.myBid, `Ditt bud (maks ${g.max})`)}`;
    }
    if (g.won) return waiting("Du vant auksjonen! 🎉", `Du betalte ${g.paid} poeng. Pakken inneholdt ${esc(g.prize)}.`);
    const r = g.result || {};
    if (!r.winner) return waiting("Ingen bød", `Pakken inneholdt ${esc(r.prize || "")}.`);
    return waiting(`🏆 ${esc(r.winner)} vant auksjonen`, `${esc(r.winner)} betalte ${r.paid} poeng. Pakken inneholdt ${esc(r.prize)}.`);
  }

  function roundReaksjon(g) {
    if (g.step === "running") {
      if (g.reported) return waiting("Registrert!", "Venter på de andre …");
      // Lysene vises bare på hovedskjermen. Tiden måles fortsatt her (se GS.onFrame over).
      return `<p class="center big">👀 Se på hovedskjermen!</p>
        <div class="react-pad" data-react>Trykk her når lysene slukker!</div>
        <p class="center muted">Tyvstart gir −100 poeng.</p>`;
    }
    const m = g.mine;
    if (!m) return waiting("Ferdig!");
    if (m.falseStart) return waiting("Tyvstart! 😬", `${m.points} poeng`);
    if (m.ms === null) return waiting("Du trykket ikke.");
    return waiting(`${m.ms} ms`, `Plass ${m.place}${m.points ? ` · +${m.points} poeng` : ""}`);
  }

  function roundEstimat(g) {
    const head = `<p class="muted">Estimering · ${g.index} av ${g.total}</p><h1>${esc(g.question)}</h1><p class="big">Svar i ${esc(g.unit)}</p>`;
    if (g.step === "answer") {
      if (g.myGuess !== null) return head + waiting(`Du gjettet ${g.myGuess.toLocaleString("nb-NO")}`, `Venter på de andre … ${countdown(g.endsAt)}`);
      return head + `<p>${countdown(g.endsAt)} sekunder</p>${textForm("estimat-input", "estimate", "value", "Bare tall", "", { number: true })}`;
    }
    const m = g.mine;
    return head + waiting(`Fasit: ${Number(g.answer).toLocaleString("nb-NO")}`, m ? `Du ble nr. ${m.place}${m.points ? ` · +${m.points} poeng` : ""}` : "Du svarte ikke.");
  }

  function roundGruva(g) {
    if (g.step === "running") {
      if (g.taken !== null) return waiting(`Du tok ${g.taken} poeng!`, "Nå får vi se når gruva raser …");
      return `<h1 class="center">Gruva</h1>
        <div class="mine-phone">${GS.mineHtml(g)}</div>
        ${roundBtn("⛏️ TA POENGENE", "take", {}, "buzzer good")}
        <p class="center muted">Raser gruva før du trykker, får du ${g.crashPoints}!</p>`;
    }
    if (g.taken === g.crashPoints) return waiting("RAS! 💥", `Du var fortsatt inne: ${g.crashPoints} poeng.`);
    return waiting("Du kom deg ut!", `+${g.taken} poeng`);
  }

  function roundBilde(g) {
    const head = `<p class="muted">${esc(g.title || "Bildezoom")} · ${g.index} av ${g.total} ${g.endsAt ? `· ${countdown(g.endsAt)} s` : ""}</p>`;
    if (g.step === "reveal") return head + waiting(`Det var: ${esc(g.answer)}`, g.solved ? `Du fikk ${g.points} poeng!` : "Du gjettet ikke riktig.");
    if (g.solved) return head + waiting("✓ Riktig!", `+${g.points} poeng. Ikke si svaret høyt!`);
    const cooling = g.cooldownUntil && g.cooldownUntil > GS.now();
    // Serveren sender ikke noe når pausen er over, så vi tegner på nytt selv.
    if (cooling && ui.cooldownTimerFor !== g.cooldownUntil) {
      ui.cooldownTimerFor = g.cooldownUntil;
      setTimeout(draw, g.cooldownUntil - GS.now() + 50);
    }
    return head + `<h1>Hva er det?</h1><p>Se på hovedskjermen. Jo tidligere riktig, jo flere poeng!</p>
      ${cooling ? `<p class="center big">Feil! Vent ${countdown(g.cooldownUntil)} s</p>` : ""}
      ${textForm("bilde-input", "guess", "text", "Gjett her", "", { button: "Gjett", disabled: cooling })}`;
  }

  function questionButtons(q) {
    const letters = ["A", "B", "C", "D"];
    const answered = q.myAnswer !== null;
    const options = q.options.map((o, i) => {
      let cls = "";
      if (q.revealed) cls = i === q.correct ? "correct" : "dim";
      else if (answered) cls = i === q.myAnswer ? "mine" : "dim";
      const inner = `<span class="letter">${letters[i]}</span>${esc(o)}`;
      return answered || q.revealed
        ? `<div class="option ${cls}">${inner}</div>`
        : `<button class="option" data-send="${attr({ type: "round", data: { action: "answer", choice: i } })}">${inner}</button>`;
    }).join("");
    let status = "";
    if (q.revealed) status = q.myAnswer === null ? "Du svarte ikke." : q.wasCorrect ? "✅ Riktig!" : "❌ Feil.";
    else if (answered) status = "Svar sendt!";
    return `<div class="row" style="justify-content:space-between"><span class="tag">${esc(q.category)}</span>${q.revealed ? "" : `<span class="big">${countdown(q.endsAt)}</span>`}</div>
      <p class="big">${esc(q.text)}</p>
      <div class="options">${options}</div>
      ${status ? `<p class="big center">${status}</p>` : ""}`;
  }

  function roundQuiz(g) {
    return `<div class="row" style="justify-content:space-between"><span class="muted">Spørsmål ${g.index}/${g.total}</span>
        ${g.isKing ? `<span class="tag yellow">👑 Du er konge!</span>` : ""}${g.banner ? `<span class="tag pink">${esc(g.banner)}</span>` : ""}</div>
      ${questionButtons(g.question)}
      ${g.event ? `<p class="center muted">${esc(g.event)}</p>` : ""}`;
  }

  function roundStand(g) {
    const head = `<p class="muted">Omgang ${g.index} av ${g.total}</p>`;
    if (g.step === "guess") {
      const nums = Array.from({ length: g.max + 1 }, (_, i) =>
        `<button class="${g.myGuess === i ? "selected" : "secondary"}" data-send="${attr({ type: "round", data: { action: "guess", value: i } })}">${i}</button>`).join("");
      return `${head}<h1>Hvor mange reiser seg? ${countdown(g.guessEndsAt)}</h1><p>Gjett i hemmelighet (0–${g.max}). Du kan endre helt til timeren starter.</p>
        <div class="num-grid">${nums}</div>
        ${g.myGuess !== null ? `<p class="center big">Din gjetning: ${g.myGuess}</p>` : ""}`;
    }
    if (g.step === "stand") {
      return `${head}<h1>Stå eller sitt? ${countdown(g.endsAt)}</h1>
        <p>Din gjetning: <b>${g.myGuess === null ? "–" : g.myGuess}</b></p>
        <div class="stand-sit">
          ${roundBtn("STÅ", "stand", { stand: true }, g.myChoice === true ? "pink selected" : "secondary")}
          ${roundBtn("SITT", "stand", { stand: false }, g.myChoice === false ? "good selected" : "secondary")}
        </div>
        <p class="center muted">${g.myChoice === null ? "Velger du ikke, sitter du." : g.myChoice ? "Du skal STÅ." : "Du skal SITTE."}</p>`;
    }
    const mine = g.result.mine;
    const res = !mine || mine.guess === null ? "Du gjettet ikke." : mine.hit === "exact" ? "🎯 Riktig gjetning!" : mine.hit === "close" ? "Én unna – litt poeng!" : "Bom.";
    return `${head}<div class="waiting"><p>Antall som reiste seg:</p><div class="big-number">${g.result.standing}</div><p class="big">${res}</p></div>`;
  }

  function roundVault(g) {
    if (g.waiting) {
      return waiting("Hvelvet", g.currentNames ? `${g.currentNames.map(esc).join(" og ")} prøver seg nå.${g.upcoming ? " Dere er senere!" : ""}` : "");
    }
    const s = g.slots;
    const lamps = `Nivå ${Math.min(g.level + 1, g.levels)}/${g.levels} · Alarm ${"🔴".repeat(g.alarm)}${"⚪".repeat(g.alarmMax - g.alarm)} · Poletter ${g.tokens}`;
    const me = g.myIndex;
    const mini = `<div class="mini-vault">
      <div class="panel"><small>Balanse</small><div>${s.balance.map(v => v ?? "?").join(" · ")}</div><small class="muted">maks ${s.balanceMaxDiff} forskjell</small></div>
      <div class="panel"><small>Kode = ${s.codeTarget}</small><div>${s.code.map(v => v ?? "?").join(" + ")}</div></div>
      <div class="panel"><small>Lås = ${s.lockValue}</small><div>${s.lock ?? "?"}</div></div>
    </div>`;
    let body = "";
    if (g.step === "talk") {
      body = `<p class="big">Snakk med ${esc(g.partnerName)} om strategien nå. Etter kastet er det forbudt å snakke!</p>
        ${roundBtn("🎲 Kast terningene", "roll", {}, "huge-btn")}
        ${g.autoAt ? `<p class="center muted">Kastes automatisk om ${countdown(g.autoAt)} s</p>` : ""}`;
    } else if (g.step === "place") {
      const dice = g.dice.map(d => `<button class="die ${ui.dieId === d.id ? "selected" : ""}" data-ui="die" data-die="${d.id}">${d.v}</button>`).join("");
      if (!g.myTurn) {
        body = `<p class="big">🤫 ${esc(g.partnerName)} sin tur. Ikke snakk!</p><div class="dice-row">${g.dice.map(d => `<div class="die">${d.v}</div>`).join("") || `<span class="muted">Ingen terninger igjen</span>`}</div>`;
      } else {
        const sel = g.dice.find(d => d.id === ui.dieId);
        const adj = g.tokens > 0 && sel ? `<div class="row" style="justify-content:center">
            <span>Bruk polett:</span>
            ${[-1, 0, 1].map(v => uiBtn(v === 0 ? "Ingen" : v > 0 ? "+1" : "−1", "adjust", { v }, ui.adjust === v ? "selected" : "secondary")).join("")}
          </div>` : "";
        const mySlotBalance = s.balance[me] !== null;
        const mySlotCode = s.code[me] !== null;
        const slot = (key, label, hint, disabled) => `<button class="${disabled ? "secondary" : ""}" data-ui="placeDie" data-slot="${key}" ${disabled ? "disabled" : ""}>${label}<small>${hint}</small></button>`;
        body = `<p class="big">Din tur! Velg terning og felt.</p>
          <div class="dice-row">${dice}</div>
          ${adj}
          ${sel ? `<p class="center">Verdi: <b>${Math.min(6, Math.max(1, sel.v + ui.adjust))}</b></p>` : ""}
          <div class="slot-buttons">
            ${slot("balance", "Balanse", "Din side", mySlotBalance)}
            ${slot("code", "Kode", "Din del av summen", mySlotCode)}
            ${slot("lock", "Lås", `Må være ${s.lockValue}`, s.lock !== null)}
            ${slot("focus", "Fokus", "+1 polett", false)}
          </div>`;
      }
    } else {
      const last = g.step === "runDone" ? "" : roundBtn("Neste forsøk", "continue", {}, "huge-btn");
      body = `<p class="big center">${esc(g.event || "")}</p>${last}
        ${g.autoAt ? `<p class="center muted">Går videre om ${countdown(g.autoAt)} s</p>` : ""}`;
    }
    return `<h1>Hvelvet</h1><p class="muted">${lamps}</p>${mini}${body}
      ${g.step === "place" && g.event ? `<p class="center muted">${esc(g.event)}</p>` : ""}`;
  }

  function roundDraw(g) {
    if (g.done) return waiting("Ferdig!", g.solved !== undefined ? `Dere klarte ${g.solved} av ${g.figures} figurer.` : "");
    let fb = "";
    if (g.feedback && GS.now() - g.feedback.at < 5000) {
      fb = { correct: "✅ Riktig! Ny figur – roller byttet.", wrong: `❌ Ikke helt. ${g.feedback.wrong} rute(r) er feil.`, timeout: "⏰ Tiden gikk ut. Ny figur – roller byttet." }[g.feedback.kind] || "";
    }
    const head = `<div class="row" style="justify-content:space-between"><span class="tag">Figur ${g.level}/${g.figures}</span><span class="big">${countdown(g.endsAt)}</span></div>
      ${fb ? `<p class="center big">${fb}</p>` : ""}`;
    if (g.role === "explainer") {
      return `${head}<h1>Du forklarer</h1>
        <p>Beskriv figuren med ord for ${g.partnerNames.map(esc).join(" og ")}. <b>Ikke vis skjermen!</b> Form, farge, plassering og retning teller.</p>
        ${gridHtml(g.target, g.grid)}`;
    }
    const shapes = g.shapes.map(s => `<button class="${ui.shape === s && !ui.erase ? "selected" : ""}" data-ui="shape" data-v="${esc(s)}" aria-label="${esc(s)}">${shapeSvg({ s, c: ui.color, r: ui.rot })}</button>`).join("");
    const colors = g.colors.map(c => `<button class="color-btn ${ui.color === c && !ui.erase ? "selected" : ""}" style="background:${GS.SHAPE_COLORS[c]}" data-ui="color" data-v="${esc(c)}" aria-label="${esc(c)}"></button>`).join("");
    return `${head}<h1>Du bygger</h1>
      <p class="muted">${esc(g.explainerName)} forklarer. Trykk i en rute for å sette formen. Trykk igjen for å fjerne.</p>
      ${gridHtml(g.board, g.grid, { clickable: true })}
      <div class="palette">${shapes}</div>
      <div class="palette">${colors}</div>
      <div class="row" style="justify-content:center">
        ${uiBtn(`↻ Roter (${ui.rot * 90}°)`, "rotate", {}, "secondary")}
        ${uiBtn("Viskelær", "erase", {}, ui.erase ? "selected pink" : "secondary")}
        ${roundBtn("Tøm", "clear", {}, "secondary")}
      </div>
      ${roundBtn("Ferdig!", "submit", {}, "huge-btn good")}`;
  }

  function roundMime(g) {
    const team = `<p class="muted">Du er på lag ${g.myTeam + 1}. Lag ${g.currentTeam + 1} sin tur.</p>`;
    if (g.role === "explainer") {
      if (g.step === "ready") return `${team}<h1>Du er forklarer!</h1><p class="big">Mimer: ${esc(g.mimerName)}</p><p>Du får BARE beskrive bevegelser. Aldri ordet eller hva det er.</p>${roundBtn("Start turen", "startTurn", {}, "huge-btn")}`;
      if (g.step === "playing") {
        return `${team}<div class="row" style="justify-content:space-between"><span class="big">${g.wordsThisTurn} ord</span><span class="big">${countdown(g.endsAt)}</span></div>
          <div class="word-card">${esc(g.word || "")}</div>
          <p class="center muted">Beskriv bare bevegelser!</p>
          <div class="stand-sit">${roundBtn("✅ Riktig", "correct", {}, "good")}${roundBtn("⏭ Hopp over", "skip", {}, "secondary")}</div>`;
      }
    }
    const roleText = {
      mimer: `Du er mimer! Gjør bevegelsene ${esc(g.explainerName)} beskriver.`,
      guesser: `Gjett hva ${esc(g.mimerName)} mimer!`,
      audience: "Det andre laget spiller. Hold tett!",
      explainer: "Turen er over."
    }[g.role];
    return `${team}${waiting("Forklar-mime", roleText)}${g.step === "playing" ? `<p class="center big">${countdown(g.endsAt)}</p>` : ""}`;
  }

  function roundTeamDuel(g) {
    const head = `<div class="row" style="justify-content:space-between"><span class="tag">Lag ${g.team}</span>
      ${g.isChampion ? `<span class="tag yellow">⭐ Mester</span>` : ""}
      ${g.step !== "qual" ? `<span>${g.wins[0]} – ${g.wins[1]}</span>` : ""}</div>`;
    if (g.step === "done") return head + waiting("Duellen er over", esc(g.event || ""));
    if (g.question && (g.canAnswer || g.question.revealed)) {
      return `${head}<h1>${g.step === "qual" ? "Kvalifisering" : "DUELL!"}</h1>${questionButtons(g.question)}${g.event ? `<p class="center">${esc(g.event)}</p>` : ""}`;
    }
    const text = g.step === "qual" ? "Laget ditt har en mester! Hei på hen." : "Mesterne duellerer. Følg med på skjermen!";
    return head + waiting("Lagduellen", text);
  }

  function roundAlliance(g) {
    if (g.step === "play") {
      if (!g.ourTurn) {
        return waiting("Allianse eller svik", `${g.currentNames.map(esc).join(" + ")} spiller nå.${g.myStatus === "stopped" ? ` Potten deres: ${g.myPot}` : ""}`);
      }
      const hist = g.history.map(h => h.ok ? "✅" : "❌").join(" ");
      let body;
      if (g.sub === "guess") {
        body = g.amGuesser
          ? `<p class="big">Din tur! Blir neste kort høyere eller lavere?</p>
             <div class="stand-sit">${roundBtn("⬆ Høyere", "guess", { dir: "higher" }, "good")}${roundBtn("⬇ Lavere", "guess", { dir: "lower" }, "pink")}</div>`
          : `<p class="big">${esc(g.guesserName)} gjetter nå.</p>`;
        body += roundBtn(`🛑 Stopp og sikre ${g.myPot}`, "stop", {}, "huge-btn secondary");
      } else {
        body = `<p class="big">${esc(g.guesserName)} sa ${g.lastGuess === "higher" ? "HØYERE" : "LAVERE"}. Snu kortet!</p>
          <div class="stand-sit">${roundBtn("Riktig", "result", { ok: true }, "good")}${roundBtn("Feil", "result", { ok: false }, "bad")}</div>`;
      }
      return `<h1>Høyere eller lavere</h1><p>Potten: <b class="big" style="color:var(--accent)">${g.myPot}</b> · ${g.guesses}/${g.maxGuesses}</p>
        <p>${hist}</p>${body}
        <p class="muted">Riktig: +100. Feil: potten halveres.</p>`;
    }
    if (g.step === "choice") {
      return `<h1>Del eller ta alt? ${countdown(g.endsAt)}</h1>
        <p>Lagets pott: <b>${g.myPot}</b> (${g.myTeamNames.map(esc).join(", ")})</p>
        <p class="muted">Alle deler: likt fordelt. Én tar: hen får alt. Flere tar: ingen får noe.</p>
        <div class="stand-sit">
          ${roundBtn("🤝 DEL", "choose", { choice: "share" }, g.myChoice === "share" ? "good selected" : "secondary")}
          ${roundBtn("💰 TA ALT", "choose", { choice: "take" }, g.myChoice === "take" ? "bad selected" : "secondary")}
        </div>
        <p class="center muted">${g.myChoice ? "Valget er sendt (du kan endre til avsløringen)." : "Velger du ikke, deler du."}</p>`;
    }
    return waiting("Avsløring!", g.outcome ? esc(g.outcome.text) : "");
  }

  function roundFight(g) {
    const duels = g.duels.map(d => {
      const parts = d.fighters.map(f => {
        const pct = Math.max(0, f.hp) / f.maxHp * 100;
        return `<div class="col grow" style="align-items:center;gap:2px">${figureSvg(f.figure, f.upgrades, { size: 56 })}
          <b>${f.id === g.myId ? "Du" : esc(f.name)}</b>
          <div class="hpbar ${pct < 30 ? "low" : ""}" style="width:100%"><div style="width:${pct}%"></div></div>
          <small>${Math.max(0, f.hp)} liv</small></div>`;
      }).join("<b>VS</b>");
      return `<div class="panel"><div class="row" style="flex-wrap:nowrap">${parts}</div>
        <p class="center">${d.done ? `<b>${esc(d.winnerName)} vant!</b>` : esc(d.last ? d.last.text : "")}</p></div>`;
    }).join("");
    let body = "";
    if (g.step === "choose" && g.active) {
      body = `<h1>Slag ${g.exchange}/${g.exchanges} · ${countdown(g.endsAt)}</h1>
        <div class="stand-sit">
          ${roundBtn("⚔️ Angrip", "choose", { choice: "attack" }, g.myChoice === "attack" ? "pink selected" : "secondary")}
          ${roundBtn("🛡️ Forsvar", "choose", { choice: "defend" }, g.myChoice === "defend" ? "good selected" : "secondary")}
        </div>
        <p class="center muted">Velger du ikke, angriper du.</p>`;
    } else if (g.step === "done" || !g.active) {
      body = `<h1>Kampen er over</h1>`;
    } else {
      body = `<h1>Slag ${g.exchange}/${g.exchanges}</h1><p class="muted">Se resultatet …</p>`;
    }
    return body + duels;
  }

  function roundFinal(g) {
    const names = g.finalistNames.map(esc).join(" og ");
    if (g.finalist) {
      if (g.step === "talk") {
        return `<div class="waiting"><h1>Potten: ${g.pot}</h1><p class="big">Prat sammen! Overbevis den andre om å dele. ${countdown(g.endsAt)}</p>
          <p class="muted">Snart velger dere «Del» eller «Stjel» i hemmelighet.</p></div>`;
      }
      if (g.step === "choice") {
        return `<h1>Potten: ${g.pot}</h1><p class="big">Del eller stjel? ${countdown(g.endsAt)}</p>
          <p class="muted">Begge deler: potten deles. Én stjeler: hen tar alt. Begge stjeler: ingen får noe.</p>
          <div class="stand-sit">
            ${roundBtn("🤝 DEL", "choose", { choice: "share" }, g.myChoice === "share" ? "good selected" : "secondary")}
            ${roundBtn("🦹 STJEL", "choose", { choice: "steal" }, g.myChoice === "steal" ? "bad selected" : "secondary")}
          </div>`;
      }
      if (g.reveal) return waiting(esc(g.reveal.outcome) + "!", `Potten var ${g.pot}.`);
      return waiting("Del eller stjel", `Potten: ${g.pot}`);
    }
    // Tilskuer
    if (g.reveal) {
      const won = g.myBet && g.outcomes.find(o => o.id === g.myBet.outcome)?.label === g.reveal.outcome;
      return waiting(esc(g.reveal.outcome) + "!", g.myBet ? (won ? "Du spådde riktig!" : "Feil spådom.") : "");
    }
    if (g.step !== "talk") return waiting("Del eller stjel", `${names} velger nå … Innsatsene er låst.`);
    const outcomes = g.outcomes.map(o => uiBtn(esc(o.label), "finalOutcome", { v: o.id }, ui.finalOutcome === o.id ? "selected" : "secondary")).join("");
    return `<h1>Del eller stjel!</h1><p>${names} spiller om potten (<b>${g.pot}</b>). Hva tror du de velger? ${countdown(g.endsAt)}</p>
      <div class="col">${outcomes}</div>
      ${amountForm("final-stake", "finalBet", g.maxStake, g.myBet ? g.myBet.stake : null, `Innsats (riktig gir ${g.payout}× gevinst)`)}
      ${g.myBet ? `<p class="center">Du har satset ${g.myBet.stake} på «${esc(g.outcomes.find(o => o.id === g.myBet.outcome).label)}».</p>` : ""}`;
  }

  // ---------- Mobilen: hold skjermen på og gi følbar respons ----------

  let wakeLock = null;
  async function keepAwake() {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible" || wakeLock) return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch (e) { /* ikke tillatt eller ikke støttet */ }
  }
  // Må startes av et trykk, og settes på igjen når appen kommer tilbake i forgrunnen
  document.addEventListener("pointerdown", keepAwake, { passive: true });
  document.addEventListener("visibilitychange", keepAwake);

  document.addEventListener("pointerdown", e => {
    if (e.target.closest("button, .seq-btn") && navigator.vibrate) navigator.vibrate(8);
  }, { passive: true });

  // ---------- Nye minispill ----------

  const SEQ_COLORS = ["#ff6347", "#00bfff", "#ffd700", "#ff69b4"];
  const SEQ_NAMES = ["Rød", "Blå", "Grønn", "Gul"];

  // Sender uten å vente og uten feilmelding (hyppige oppdateringer som ballposisjon og tegnestreker)
  function quiet(action, data) {
    api("/api/action", { code, token, type: "round", data: { action, ...data } }).catch(() => {});
  }

  // Tegn ordet og Nynn sangen
  function roundGuessTurn(g) {
    const what = g.type === "tegn" ? "Tegn ordet" : "Nynn sangen";
    if (g.step === "skip") return waiting("For få spillere", "");
    const head = `<p class="muted">${what} · ${g.turn} av ${g.turns}${g.step !== "reveal" ? ` · ${countdown(g.endsAt)} s` : ""}</p>`;
    if (g.step === "reveal") return head + waiting(`Det var: ${esc(g.prompt)}`, g.performer ? "" : g.solved ? `Du fikk ${g.points} poeng!` : "Du gjettet ikke riktig.");
    if (g.performer) {
      const task = g.type === "tegn" ? "Tegn" : "Nynn (uten ord!)";
      if (g.step === "ready") {
        return `<h1 class="center">${task}:</h1><div class="secret-word">${esc(g.prompt)}</div>
          <p class="center">Ikke vis skjermen til noen!</p>${roundBtn("Start nå", "start", {}, "huge-btn")}`;
      }
      const status = `<p class="center">${g.solvedCount} av ${g.guesserCount} har gjettet riktig</p>`;
      if (g.type === "nynn") return `<h1 class="center">Nynn:</h1><div class="secret-word">${esc(g.prompt)}</div>${status}`;
      const colors = g.colors.map((c, i) => `<button class="tegn-color ${tegn.color === i ? "selected" : ""}" data-ui="tegnColor" data-v="${i}" style="background:${c}"></button>`).join("");
      return `<div class="row" style="justify-content:space-between"><b>Tegn: ${esc(g.prompt)}</b>${status}</div>
        <canvas id="tegn-canvas" class="tegn-canvas" width="1000" height="1000"></canvas>
        <div class="row tegn-tools">${colors}${uiBtn("🗑 Visk ut alt", "tegnClear", {}, "secondary")}</div>`;
    }
    if (g.step === "ready") return head + waiting(`${esc(g.performerName)} ${g.type === "tegn" ? "tegner" : "nynner"} snart`, "Følg med på hovedskjermen!");
    if (g.solved) return head + waiting("✓ Riktig!", `+${g.points} poeng. Ikke si svaret høyt!`);
    const cooling = g.cooldownUntil && g.cooldownUntil > GS.now();
    if (cooling && ui.cooldownTimerFor !== g.cooldownUntil) {
      ui.cooldownTimerFor = g.cooldownUntil;
      setTimeout(draw, g.cooldownUntil - GS.now() + 50);
    }
    return head + `<h1>${g.type === "tegn" ? "Hva tegner" : "Hvilken sang nynner"} ${esc(g.performerName)}?</h1>
      ${cooling ? `<p class="center big">Feil! Vent litt …</p>` : ""}
      ${textForm("gjett-input", "guess", "text", g.type === "tegn" ? "Hva er det?" : "Sangtittel", "", { button: "Gjett", disabled: cooling })}`;
  }

  // Tegning med fingeren. Strekene samles lokalt og sendes i små pakker.
  const tegn = { key: null, strokes: [], current: null, pending: [], color: 0 };

  function tegnReset(key) {
    Object.assign(tegn, { key, strokes: [], current: null, pending: [] });
  }

  function tegnPaint() {
    const canvas = document.getElementById("tegn-canvas");
    if (!canvas) return;
    const g = view && view.game;
    if (!g || !g.colors) return;
    if (tegn.key !== g.turnKey) tegnReset(g.turnKey);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1000, 1000);
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    tegn.strokes.forEach(s => {
      ctx.strokeStyle = g.colors[s.c];
      ctx.beginPath();
      s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.p.length === 1) ctx.lineTo(s.p[0][0] + 0.1, s.p[0][1]);
      ctx.stroke();
    });
  }

  function tegnPoint(e, canvas) {
    const r = canvas.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 1000)];
  }

  document.addEventListener("pointerdown", e => {
    const canvas = e.target.closest("#tegn-canvas");
    if (!canvas) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    tegn.current = { i: tegn.strokes.length, c: tegn.color, p: [tegnPoint(e, canvas)] };
    tegn.strokes.push(tegn.current);
    tegn.pending.push(tegn.current.p[0]);
    tegnPaint();
  });
  document.addEventListener("pointermove", e => {
    const canvas = e.target.closest("#tegn-canvas");
    if (!canvas || !tegn.current) return;
    const p = tegnPoint(e, canvas);
    const last = tegn.current.p[tegn.current.p.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 6) return;
    tegn.current.p.push(p);
    tegn.pending.push(p);
    tegnPaint();
  });
  document.addEventListener("pointerup", () => {
    tegnFlush();
    tegn.current = null;
  });
  function tegnFlush() {
    if (!tegn.pending.length) return;
    const stroke = tegn.current || tegn.strokes[tegn.strokes.length - 1];
    if (!stroke) return;
    quiet("stroke", { i: stroke.i, c: stroke.c, p: tegn.pending });
    tegn.pending = [];
  }
  setInterval(tegnFlush, 120);

  // Husk sekvensen
  const seqInput = { key: null, taps: [] };
  function roundSekvens(g) {
    const head = `<p class="muted">Husk sekvensen · runde ${g.level} · ${g.length} farger</p>`;
    if (g.step === "done") return waiting(g.winner ? "Du vant! 🏆" : `Vinner: ${(g.winners || []).map(esc).join(", ")}`, "");
    if (!g.alive) return head + waiting("Du er ute", "Følg med på hvem som klarer seg lengst!");
    if (g.step === "show") return head + waiting("Se på skjermen!", "Husk fargene i riktig rekkefølge.");
    if (g.step === "result") return head + waiting(g.correct ? "Riktig! ✓" : "Feil …", "");
    if (g.answered) return head + waiting(g.correct ? "Riktig! ✓" : "Feil …", "Venter på de andre …");
    const key = `${g.level}`;
    if (seqInput.key !== key) Object.assign(seqInput, { key, taps: [] });
    const dots = Array.from({ length: g.length }, (_, i) => `<span class="seq-dot ${i < seqInput.taps.length ? "" : "empty"}" style="${i < seqInput.taps.length ? `background:${SEQ_COLORS[seqInput.taps[i]]}` : ""}"></span>`).join("");
    const pads = SEQ_COLORS.map((c, i) => `<button class="seq-btn" data-ui="seqTap" data-v="${i}" style="background:${c}" aria-label="${SEQ_NAMES[i]}"></button>`).join("");
    return head + `<p class="center big">Gjenta sekvensen! ${countdown(g.endsAt)}</p>
      <div class="seq-row">${dots}</div><div class="seq-btns">${pads}</div>
      ${seqInput.taps.length ? uiBtn("↩ Angre", "seqUndo", {}, "secondary") : ""}`;
  }

  function roundGale(g) {
    if (g.step === "done") return waiting(`Vinner: ${(g.winners || []).map(esc).join(", ")}`, "");
    if (!g.alive) return waiting("Du er ute", "Hold deg for latter!");
    if (g.step === "ready") return waiting("Svar FEIL!", `Første spørsmål kommer om ${countdown(g.endsAt)} s`);
    if (g.myTurn) {
      return `<p class="center big">${esc(g.question)}</p><h1 class="center">Si et GALT svar – og trykk! ${countdown(g.endsAt)}</h1>
        ${roundBtn("FERDIG!", "done", {}, "buzzer good")}`;
    }
    return waiting(`${esc(g.currentName)} svarer …`, "Følg med på skjermen. Det er snart din tur!");
  }

  function roundCharades(g) {
    if (g.step === "skip") return waiting("For få spillere", "");
    if (!g.performer) {
      if (g.step === "play") return waiting(`Rop ut hva ${esc(g.performerName)} fremfører!`, "Ingen telefon nå – bare rop!");
      if (g.step === "ready") return waiting(`${esc(g.performerName)} fremfører snart`, "Gjør deg klar til å rope ut svar!");
      return waiting("Charades", "Følg med på skjermen.");
    }
    if (g.step === "ready") return `<h1 class="center">Din tur!</h1><p class="center big">Fremfør ordene uten lyd – bare med kroppen.</p>
      ${roundBtn("Start", "start", {}, "huge-btn")}<p class="center muted">Starter av seg selv om ${countdown(g.endsAt)} s</p>`;
    if (g.step !== "play") return waiting(`${g.words} ord!`, "Bra jobbet!");
    if (ui.charadesPick && ui.charadesPick !== g.word) ui.charadesPick = null;
    if (ui.charadesPick) {
      const list = g.others.map(o => sendBtn(esc(o.name), "round", { action: "guessed", guesser: o.id }, "secondary")).join("");
      return `<h1>Hvem gjettet «${esc(g.word)}»?</h1><div class="col">${list}</div>${uiBtn("Avbryt", "charadesPick", {}, "secondary")}`;
    }
    return `<p class="center">${countdown(g.endsAt)} s · ${g.words} ord</p><div class="secret-word">${esc(g.word)}</div>
      ${uiBtn("✅ Gjettet!", "charadesPick", {}, "huge-btn good")}
      ${g.passesLeft > 0 ? roundBtn(`⏭ Pass (${g.passesLeft} igjen)`, "pass", {}, "secondary") : ""}`;
  }

  // Tydelig lagfarge øverst: «Lag Blå – med Kari»
  function teamBanner(g) {
    if (!g.colorName) return "";
    return `<div class="team-banner" style="--c:${g.color}"><span class="team-dot"></span>
      <div><b>Lag ${esc(g.colorName)}</b>${g.partner ? `<small>med ${esc(g.partner)}</small>` : ""}</div></div>`;
  }

  // Labyrint: navigatøren ser labyrinten og ballen, styreren vipper mobilen i blinde
  let lastBumpAt = 0;
  function roundLabyrint(g) {
    if (!g.role) return waiting("Labyrint", "Du er ikke med på et lag denne gangen.");
    const head = teamBanner(g) + (g.step === "play" ? `<p class="center muted">${countdown(g.endsAt)} s igjen</p>` : "");
    if (g.step === "done") return head + waiting(g.place ? `I mål som nr. ${g.place}! 🏁` : `${Math.round(g.progress * 100)} % av veien`, `+${g.points} poeng`);
    if (g.place) return head + waiting(`I mål som nr. ${g.place}! 🏁`, "Venter på de andre lagene …");
    const bump = g.bumpAt && GS.now() - g.bumpAt < 800;
    if (g.role === "navigator") {
      return head + `<h2 class="center">Du ser labyrinten – led ${esc(g.partner)} til det grønne feltet!</h2>
        <div class="maze-phone ${bump ? "bump" : ""}">${GS.tileMazeSvg(g.grid, g.goal, [g.ball && { ...g.ball, color: g.color }])}</div>
        <p class="center muted">${g.step === "ready" ? `${esc(g.partner)} kalibrerer … starter om ${countdown(g.endsAt)} s` : `${g.bumps} kræsj i veggen`}</p>`;
    }
    // Styreren: kjenn kræsjet i hånden
    if (g.bumpAt && g.bumpAt !== lastBumpAt) {
      lastBumpAt = g.bumpAt;
      if (navigator.vibrate) navigator.vibrate(120);
    }
    if (g.step === "ready") return head + calibrationScreen("Du styrer i blinde", `Vipp mobilen for å rulle ballen. Bare ${esc(g.partner)} ser labyrinten – lytt godt!`, g);
    return head + `<h1 class="center">Vipp – og lytt til ${esc(g.partner)}!</h1>
      ${bump ? `<p class="center bad-text">💥 Vegg!</p>` : `<p class="center muted">Du ser ingenting. Ta det rolig – ballen bremser nær veggene.</p>`}
      <div class="tilt-pad" data-tiltpad><div class="tilt-meter" id="tilt-meter" style="${g.color ? `background:${g.color}` : ""}"></div></div>
      ${motionButton()}`;
  }

  // ---------- Bevegelse (gyroskop) ----------

  const motion = { on: false, gamma: 0, beta: 0, beta0: null, gamma0: null, calibrated: false, touch: null };

  async function enableMotion() {
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") throw new Error("Ikke tillatt");
      }
      if (!motion.on) {
        window.addEventListener("deviceorientation", e => {
          if (e.gamma === null) return;
          motion.gamma = e.gamma;
          motion.beta = e.beta;
          if (motion.beta0 === null) motion.beta0 = e.beta;
          if (motion.gamma0 === null) motion.gamma0 = e.gamma;
        });
      }
      motion.on = true;
      toast("Bevegelse er på. Hold mobilen slik du vil ha den, og trykk «Kalibrer».");
    } catch (e) {
      toast("Fikk ikke bruke bevegelse. Bruk fingeren på feltet i stedet.", true);
    }
    draw();
  }

  // Vipping som -1 til 1. Uten gyroskop: dra fingeren fra midten av feltet.
  function tilt() {
    if (motion.touch) return motion.touch;
    if (!motion.on) return { x: 0, y: 0 };
    const clamp = v => Math.max(-1, Math.min(1, v));
    return {
      x: clamp((motion.gamma - (motion.gamma0 ?? motion.gamma)) / 25),
      y: clamp((motion.beta - (motion.beta0 ?? motion.beta)) / 25)
    };
  }

  // Kalibrering: slik mobilen holdes nå, regnes som «flatt»
  function calibrate() {
    motion.beta0 = motion.beta;
    motion.gamma0 = motion.gamma;
    motion.calibrated = true;
    toast("Kalibrert! ✓");
  }

  // Felles første steg for alle balansespillene: slå på bevegelse og kalibrer
  function calibrationScreen(titleText, intro, g) {
    const step1 = motion.on ? "✅ Bevegelse er på" : uiBtn("1. 📱 Slå på bevegelse", "motion", {}, "huge-btn");
    const step2 = motion.on
      ? uiBtn(motion.calibrated ? "✅ Kalibrert – trykk igjen for å kalibrere på nytt" : "2. 🎯 Hold mobilen slik du vil, og trykk her", "calibrate", {}, motion.calibrated ? "secondary" : "huge-btn")
      : `<p class="center muted">2. Kalibrer</p>`;
    return `<h1 class="center">${titleText}</h1><p class="center big">${intro}</p>
      <div class="col calib-steps">${step1}${step2}</div>
      <p class="center muted">Starter om ${countdown(g.endsAt)} s. Uten bevegelse: dra fingeren på feltet i stedet.</p>`;
  }

  function motionButton() {
    return motion.on
      ? uiBtn("🎯 Kalibrer på nytt", "calibrate", {}, "secondary")
      : uiBtn("📱 Slå på bevegelse", "motion", {}, "huge-btn");
  }

  // Fallback: dra fingeren på feltet for å «vippe»
  document.addEventListener("pointerdown", e => {
    const pad = e.target.closest("[data-tiltpad]");
    if (!pad) return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    touchTilt(e, pad);
  });
  document.addEventListener("pointermove", e => {
    const pad = e.target.closest("[data-tiltpad]");
    if (pad && motion.touch) touchTilt(e, pad);
  });
  document.addEventListener("pointerup", () => { motion.touch = null; });
  function touchTilt(e, pad) {
    const r = pad.getBoundingClientRect();
    const clamp = v => Math.max(-1, Math.min(1, v));
    motion.touch = { x: clamp(((e.clientX - r.left) / r.width - 0.5) * 2.5), y: clamp(((e.clientY - r.top) / r.height - 0.5) * 2.5) };
  }

  // Balanser ballen: ballen regnes ut her og tegnes på mobilen
  const bal = { x: 0, y: 0, vx: 0, vy: 0, last: null, sent: 0 };
  function roundBalanse(g) {
    if (g.step === "ready") {
      Object.assign(bal, { x: 0, y: 0, vx: 0, vy: 0, last: null });
      return calibrationScreen("Balanser ballen", "Vipp mobilen for å styre ballen. Hold den så nær punktet som mulig!", g);
    }
    if (g.step === "done") {
      const r = g.result;
      return waiting(r ? `Nr. ${r.place} – ${Math.round(r.share * 100)} % balanse` : "Ferdig!", r ? `+${r.points} poeng` : "");
    }
    return `<div class="bal-head"><span>${countdown(g.endsAt)} s</span><span>Poeng: <b id="bal-points">0</b></span></div>
      <canvas id="bal-canvas" class="bal-canvas" width="600" height="600" data-tiltpad></canvas>
      ${motionButton()}`;
  }

  function balTarget(g, t) {
    let target = g.targets[0];
    g.targets.forEach(tg => { if (tg.at <= t) target = tg; });
    return target;
  }

  GS.onFrame(t => {
    const g = view && view.phase === "round" && view.game;
    if (!g || g.type !== "balanse" || g.step !== "play" || !g.targets) return;
    const now = performance.now();
    const dt = bal.last === null ? 0 : Math.min(0.05, (now - bal.last) / 1000);
    bal.last = now;
    const tl = tilt();
    bal.vx = (bal.vx + tl.x * 2.2 * dt) * 0.985;
    bal.vy = (bal.vy + tl.y * 2.2 * dt) * 0.985;
    bal.x += bal.vx * dt;
    bal.y += bal.vy * dt;
    if (Math.abs(bal.x) > 1) { bal.x = Math.sign(bal.x); bal.vx *= -0.4; }
    if (Math.abs(bal.y) > 1) { bal.y = Math.sign(bal.y); bal.vy *= -0.4; }
    if (now - bal.sent > 150) {
      bal.sent = now;
      quiet("ball", { x: +bal.x.toFixed(3), y: +bal.y.toFixed(3) });
    }
    const canvas = document.getElementById("bal-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const P = v => 300 + v * 270;
    const tg = balTarget(g, t);
    ctx.fillStyle = "#22104a";
    ctx.fillRect(0, 0, 600, 600);
    ctx.fillStyle = "#2ee6a0";
    ctx.beginPath();
    ctx.arc(P(tg.x), P(tg.y), 14, 0, Math.PI * 2);
    ctx.fill();
    const pts = document.getElementById("bal-points");
    if (pts && pts.textContent !== String(g.points)) pts.textContent = g.points;
    ctx.fillStyle = "#ffd700";
    ctx.beginPath();
    ctx.arc(P(bal.x), P(bal.y), 26, 0, Math.PI * 2);
    ctx.fill();
  });

  // Ball gjennom labyrint: mobilen sender bare hvor mye den vippes langs sin akse
  let tiltSent = 0;
  function roundBallabyrint(g) {
    if (!g.axes) return waiting("Ball gjennom labyrint", "Du er ikke med på et lag denne gangen.");
    const axisText = g.axes.length === 2 ? "både sidelengs og forover/bakover" : g.axes[0] === "x" ? "VENSTRE ↔ HØYRE" : "FOROVER ↕ BAKOVER";
    const head = teamBanner(g) + (g.step === "play" ? `<p class="center muted">${countdown(g.endsAt)} s igjen</p>` : "");
    if (g.step === "done") return head + waiting(g.place ? `I mål som nr. ${g.place}! 🏁` : "Tiden er ute", `+${g.points} poeng`);
    if (g.place) return head + waiting(`I mål som nr. ${g.place}! 🏁`, "Venter på de andre lagene …");
    if (g.step === "ready") return head + calibrationScreen(`Du styrer ${axisText}`, "Se på ballen på hovedskjermen og vipp mobilen. Snakk sammen!", g);
    return head + `<h1 class="center">Du styrer ${axisText}</h1>
      <p class="center">Se på ballen på hovedskjermen og vipp mobilen. Snakk sammen!</p>
      <div class="tilt-pad" data-tiltpad><div class="tilt-meter" id="tilt-meter" style="${g.color ? `background:${g.color}` : ""}"></div></div>
      ${motionButton()}`;
  }

  GS.onFrame(() => {
    const g = view && view.phase === "round" && view.game;
    if (!g || (g.type !== "ballabyrint" && g.type !== "labyrint") || !g.axes || !g.axes.length) return;
    const tl = tilt();
    const meter = document.getElementById("tilt-meter");
    if (meter) {
      const mx = g.axes.includes("x") ? tl.x : 0, my = g.axes.includes("y") ? tl.y : 0;
      meter.style.left = `${50 + mx * 39}%`;
      meter.style.top = `${50 + my * 39}%`;
    }
    if (g.step !== "play" || g.place) return;
    const now = performance.now();
    if (now - tiltSent < 120) return;
    tiltSent = now;
    g.axes.forEach(axis => quiet("tilt", { axis, v: +(axis === "x" ? tl.x : tl.y).toFixed(2) }));
  });

  // Tikkende bombe: tallene og fargen oppdateres utenom HTML-en, så knappene står stille
  function roundBombe(g) {
    if (g.step === "skip") return waiting("For få spillere", "");
    const head = `<p class="muted">Runde ${g.roundNo} av ${g.rounds}</p>`;
    const mine = `<div class="bomb-mine"><span>Denne runden</span><b id="bomb-round"></b><span>Totalt ${g.myTotal}</span></div>`;
    if (g.step === "done") return waiting("Ferdig!", `Du fikk ${g.myTotal} poeng totalt.`);
    if (g.step === "boom") {
      return head + (g.exploded
        ? `<div class="waiting boom-me">${GS.bombSvg(1, { boom: true })}<h1>BOOM! Den sprengte hos deg</h1><p class="big">Du mistet ${g.lostPoints} poeng fra denne runden.</p></div>`
        : waiting(`💥 Den sprengte hos ${esc(g.explodedName)}!`, `Du beholder ${g.myRound} poeng fra denne runden.`));
    }
    if (g.holder) {
      const targets = g.targets.map(t => `<button class="bomb-target" data-send="${attr({ type: "round", data: { action: "pass", target: t.id } })}" ${g.canPass ? "" : "disabled"}>
          ${figureSvg(t.figure, {}, { size: 34 })}<span>${esc(t.name)}</span></button>`).join("");
      return head + `<div class="bomb-me">${GS.bombSvg(0).replace("data-bomb", "data-bomb data-heat-live")}
          <h1 class="center">Du har bomben!</h1>${mine}</div>
        ${g.step === "ready" ? `<p class="center big">Starter om ${countdown(g.endsAt)} s</p>` : `<p class="center">Send den til:</p><div class="bomb-targets">${targets}</div>`}`;
    }
    return head + `<div class="waiting">${GS.bombSvg(0)}<h1>${esc(g.holderName)} har bomben</h1>
      <p class="muted">Vær klar – du kan få den når som helst!</p></div>${mine}`;
  }

  GS.onFrame(() => {
    const g = view && view.phase === "round" && view.game;
    if (!g || g.type !== "bombe") return;
    const el = document.getElementById("bomb-round");
    if (el && el.textContent !== String(g.myRound)) el.textContent = g.myRound;
    const bomb = document.querySelector("[data-heat-live]");
    if (bomb) bomb.dataset.heatLive = g.heat;
  });

  // Bokstavspill: åpne ruter når det er lagets tur, og gjett hele frasen når som helst
  function bokstavBoard(g, clickable) {
    let i = 0;
    return `<div class="bk-board small">${g.board.map(word => `<div class="bk-word">${word.map(ch => {
      const index = i++;
      if (ch) return `<span class="bk-tile open">${esc(ch)}</span>`;
      return clickable ? `<button class="bk-tile" data-send="${attr({ type: "round", data: { action: "open", index } })}"></button>` : `<span class="bk-tile"></span>`;
    }).join("")}</div>`).join("")}</div>`;
  }

  let bokstavRedraw = null;
  function roundBokstav(g) {
    if (g.step === "skip") return waiting("For få spillere");
    const team = g.myTeam ? `<p class="center bk-myteam" style="--c:${g.myTeam.color}"><span class="team-dot"></span> Du er på lag <b>${esc(g.myTeam.name)}</b></p>` : "";
    const head = `<p class="muted center">Bokstavspill · frase ${g.phraseNo} av ${g.phrases}</p>${team}`;
    if (g.step === "done") {
      const best = Math.max(...g.teams.map(t => t.wins));
      const winners = g.teams.filter(t => t.wins === best && best > 0);
      const won = winners.some(t => g.myTeam && t.name === g.myTeam.name);
      return head + waiting(won ? "Laget ditt vant! 🏆" : winners.length ? `🏆 Lag ${winners.map(t => esc(t.name)).join(" og ")} vant` : "Ingen vant", g.teams.map(t => `${esc(t.name)}: ${t.wins}`).join(" · "));
    }
    if (g.step === "reveal") {
      const w = g.winner;
      const mine = w && g.myTeam && w.team === g.myTeam.name;
      return head + bokstavBoard(g, false) + waiting(w ? (mine ? "Laget ditt tok frasen! 🎉" : `Lag ${esc(w.team)} tok frasen`) : "Ingen gjettet", `«${esc(g.phrase)}»${w ? ` · ${esc(w.solver)} gjettet · +${w.points}` : ""}`);
    }
    const turn = g.teams.find(t => t.turn);
    const status = g.myTurn
      ? `<p class="center big good-text">Din tur! Trykk på en hvit rute. ${countdown(g.turnEndsAt)}</p>`
      : `<p class="center muted">Lag ${esc(turn ? turn.name : "")} velger rute … ${countdown(g.turnEndsAt)}</p>`;
    const locked = g.lockedUntil > GS.now();
    if (locked && !bokstavRedraw) bokstavRedraw = setTimeout(() => { bokstavRedraw = null; draw(); }, g.lockedUntil - GS.now() + 100);
    return head + status + bokstavBoard(g, g.myTurn) +
      (locked ? `<p class="center bad-text">Feil! Vent ${countdown(g.lockedUntil)} s</p>` : "") +
      textForm("bokstav-input", "guess", "phrase", "Skriv hele frasen", "Vet du frasen?", { button: "Gjett", maxlength: 80, disabled: locked });
  }

  // Rødt lys: hold inne for å gå. Mobilen viser ikke vakten – se på skjermen!
  function roundRodtlys(g) {
    if (g.step === "ready") return waiting("Rødt lys", `Hold inne knappen for å gå. Se på hovedskjermen! Starter om ${countdown(g.endsAt)} s`);
    if (g.step === "done") {
      const r = g.result;
      return waiting(r && r.place ? `I mål som nr. ${r.place}! 🏁` : "Tiden er ute!", r ? `+${r.points} poeng` : "");
    }
    if (g.place) return waiting(`I mål som nr. ${g.place}! 🏁`, "Venter på de andre …");
    const caught = g.caughtAt && GS.now() - g.caughtAt < 1800;
    return `<p class="center">${countdown(g.endsAt)} s · se på hovedskjermen!</p>
      ${caught ? `<p class="center bad-text">🚨 Tatt! Tilbake til start</p>` : `<p class="center muted">Slipp når vakten ser!</p>`}
      <div class="rl-progress"><div id="rl-pos"></div><span>MÅL</span></div>
      <button class="rl-hold" data-hold>HOLD FOR Å GÅ</button>`;
  }

  const rlHold = { on: false, timer: null };
  function rlSet(on) {
    if (rlHold.on === on) return;
    rlHold.on = on;
    clearInterval(rlHold.timer);
    quiet("hold", { on });
    if (on) rlHold.timer = setInterval(() => quiet("hold", { on: true }), 250);
    const btn = document.querySelector("[data-hold]");
    if (btn) btn.classList.toggle("held", on);
  }
  document.addEventListener("pointerdown", e => {
    if (!e.target.closest("[data-hold]")) return;
    e.preventDefault();
    rlSet(true);
  });
  ["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => rlHold.on && rlSet(false)));
  document.addEventListener("contextmenu", e => { if (e.target.closest("[data-hold]")) e.preventDefault(); });
  GS.onFrame(() => {
    const g = view && view.phase === "round" && view.game;
    if (!g || g.type !== "rodtlys" || g.step !== "play") {
      if (rlHold.on) rlSet(false);
      return;
    }
    const bar = document.getElementById("rl-pos");
    if (bar) bar.style.width = `${g.pos}%`;
    const btn = document.querySelector("[data-hold]");
    if (btn) btn.classList.toggle("held", rlHold.on);
  });

  function roundLyd(g) {
    if (g.step === "skip") return waiting("Ingen lydfiler", "");
    const head = `<p class="muted">Gjett dyrelyden · ${g.index} av ${g.total} ${g.endsAt ? `· ${countdown(g.endsAt)} s` : ""}</p>`;
    if (g.step === "reveal") return head + waiting(`Det var: ${esc(g.answer)}`, g.solved ? `Du fikk ${g.points} poeng!` : "Du gjettet ikke riktig.");
    if (g.solved) return head + waiting("✓ Riktig!", `+${g.points} poeng. Ikke si svaret høyt!`);
    const cooling = g.cooldownUntil && g.cooldownUntil > GS.now();
    if (cooling && ui.cooldownTimerFor !== g.cooldownUntil) {
      ui.cooldownTimerFor = g.cooldownUntil;
      setTimeout(draw, g.cooldownUntil - GS.now() + 50);
    }
    return head + `<h1>🔊 Hvilket dyr er det?</h1><p>Lytt til hovedskjermen.</p>
      ${cooling ? `<p class="center big">Feil! Vent litt …</p>` : ""}
      ${textForm("lyd-input", "guess", "text", "Dyret", "", { button: "Gjett", disabled: cooling })}`;
  }

  boot();
})();
