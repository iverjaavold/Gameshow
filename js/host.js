/*
  Hovedskjermen. Viser poengtavle (søyler uten tall), rundeinfo og avsløringer.
  Hosten skal gjøre minst mulig: bare «Start runde» og grønn/rød der et menneske må vurdere.
  Alt annet går av seg selv. Manuelle overstyringer ligger bak «⋯».
*/

(function() {
  const { esc, attr, api, connect, countdown, render, figureSvg, gridHtml, store, lightsHtml, mineHtml } = GS;
  const params = new URLSearchParams(location.search);
  const code = (params.get("kode") || "").toUpperCase();
  // Moduser: vanlig hovedskjerm, «visning» (bare viser, ingen knapper) og «kontroll» (hostens knapper på mobilen)
  const displayMode = params.has("visning");
  const controlMode = params.has("kontroll");
  let token = displayMode ? null : store(`gs-host-${code}`);
  const SETUPS_KEY = "gs-oppsett";

  const els = {
    code: document.getElementById("code"),
    shareButton: document.getElementById("share-button"),
    testBadge: document.getElementById("test-badge"),
    roundLabel: document.getElementById("round-label"),
    connection: document.getElementById("connection"),
    feed: document.getElementById("feed"),
    stage: document.getElementById("stage"),
    board: document.getElementById("board"),
    controls: document.getElementById("controls"),
    planner: document.getElementById("planner")
  };

  let view = null;
  let joinQr = "";
  let seenFeed = 0;
  let showMenu = false;
  let showPlanner = false;

  document.body.classList.toggle("display-mode", displayMode);
  document.body.classList.toggle("control-mode", controlMode);

  // GAMESHOW-bokstavene øverst tar deg til forsiden
  document.querySelector(".brand").addEventListener("click", e => {
    const running = view && view.phase !== "lobby" && view.phase !== "results" && !displayMode;
    if (running && !confirm("Gå til forsiden? Spillet fortsetter, og du kommer tilbake med «Tilbake» i nettleseren.")) e.preventDefault();
  });

  function showGone(heading, text) {
    document.body.classList.add("gone");
    els.stage.innerHTML = GS.goneHtml(heading, text);
    els.controls.innerHTML = "";
    els.board.innerHTML = "";
    els.planner.classList.add("hidden");
  }

  if (!code || (!token && !displayMode)) {
    showGone("Fant ikke spillet", "Lenken er gammel, eller spillet er laget på en annen enhet.");
    return;
  }

  (async function boot() {
    if (displayMode) {
      try {
        token = (await api("/api/display", { code })).displayToken;
      } catch (e) {
        showGone(/Fant ikke/.test(e.message) ? "Spillet finnes ikke lenger" : "Kan ikke bli hovedskjerm", e.message);
        return;
      }
    }
    init();
  })();

  function init() {
    els.code.textContent = code;
    joinQr = qrSvg(GS.joinUrl(code));
    els.shareButton.addEventListener("click", () => GS.shareGame(code, els.shareButton));
    document.getElementById("feedback-button").addEventListener("click", () => GS.openFeedback(`hovedskjerm ${code}`));
    GS.startCountdowns();
    connect(code, token, v => {
      view = v;
      draw();
    }, status => {
      els.connection.classList.toggle("off", status !== true);
      if (status === "gone") {
        view = null;
        showGone("Spillet finnes ikke lenger", "Lenken er gammel. Spill blir slettet etter en stund uten aktivitet.");
      }
    });
  }

  async function send(type, data) {
    try {
      await api("/api/action", { code, token, type, data });
    } catch (e) {
      flash(e.message);
    }
  }

  function flash(text) {
    const item = document.createElement("div");
    item.className = "item";
    item.style.background = "var(--bad)";
    item.textContent = text;
    els.feed.appendChild(item);
    setTimeout(() => item.remove(), 6000);
  }

  // ---------- Klikk ----------

  document.addEventListener("click", e => {
    if (displayMode || !view) return; // hovedskjermen i visningsmodus kan ikke styre noe
    const info = e.target.closest("[data-info]");
    if (info) {
      e.preventDefault();
      return showGameInfo(info.dataset.info);
    }
    if (e.target.closest("[data-info-close]") || e.target.classList.contains("info-overlay")) {
      infoId = null;
      closeGameInfo();
      return;
    }
    const shareBtn = e.target.closest("[data-share]");
    if (shareBtn) return GS.shareGame(code, shareBtn);
    const btn = e.target.closest("[data-send]");
    if (btn) {
      const { type, data } = JSON.parse(btn.dataset.send);
      if (btn.dataset.confirm && !confirm(btn.dataset.confirm)) return;
      if (btn.closest("#controls .menu")) showMenu = false;
      send(type, data || {});
      return;
    }
    if (e.target.closest("[data-menu]")) {
      showMenu = !showMenu;
      drawControls();
      return;
    }
    if (e.target.closest("[data-planner]")) {
      showPlanner = !showPlanner;
      drawPlanner();
      return;
    }
    const sel = e.target.closest("[data-select]");
    if (sel) {
      // Velg/fjern alle spillene som vises med filteret som er valgt
      const inGame = view.phase !== "lobby";
      const shown = visibleGames().map(g => g.id).filter(id => !inGame || !view.upcoming.locked.includes(id));
      const set = new Set(currentSelection());
      shown.forEach(id => (sel.dataset.select === "all" ? set.add(id) : set.delete(id)));
      setSelection([...set]);
      return;
    }
    if (e.target.closest("[data-save-setup]")) {
      const name = prompt("Navn på oppsettet:", "Mitt oppsett");
      if (!name) return;
      const setups = store(SETUPS_KEY) || {};
      setups[name] = currentSelection();
      store(SETUPS_KEY, setups);
      drawStage();
      drawPlanner();
      flashInfo(`Oppsettet «${name}» er lagret.`);
    }
  });

  document.addEventListener("change", e => {
    const box = e.target.closest("[data-pick]");
    if (box) {
      const set = new Set(currentSelection());
      if (box.checked) set.add(box.dataset.pick);
      else set.delete(box.dataset.pick);
      setSelection([...set]);
      return;
    }
    if (e.target.id === "picker-sort") {
      picker.sort = e.target.value;
      store(SORT_KEY, picker.sort);
      drawStage();
      drawPlanner();
      return;
    }
    if (e.target.id === "setup-select" && e.target.value) {
      const setups = store(SETUPS_KEY) || {};
      const ids = setups[e.target.value];
      if (ids) setSelection(ids.slice());
    }
  });

  // Forklaringen på et spill (i-knappen i spillvelgeren)
  let infoId = null;
  function showGameInfo(id) {
    infoId = id;
    const g = (view.games || []).find(x => x.id === id);
    if (!g) return;
    let el = document.querySelector(".info-overlay");
    if (el && el.dataset.id !== id) closeGameInfo();
    el = document.querySelector(".info-overlay");
    if (!el) {
      el = document.createElement("div");
      el.className = "info-overlay";
      el.dataset.id = id;
      el.innerHTML = `<div class="info-box"><div class="info-head"></div><div class="info-explainer"></div><div class="info-body"></div></div>`;
      document.body.appendChild(el);
      // Animert forklaring med stemme. Lages én gang, så den ikke starter på nytt.
      if (GS.explainer) GS.explainer.mount(el.querySelector(".info-explainer"), g);
    }
    const mine = g.myRating || 0;
    const stars = [1, 2, 3, 4, 5].map(n =>
      `<button class="star ${n <= mine ? "on" : ""}" data-send="${attr({ type: "rate", data: { id: g.id, stars: n } })}" aria-label="${n} stjerner">★</button>`).join("");
    render(el.querySelector(".info-head"), `
      <div class="row" style="justify-content:space-between"><h2>${esc(g.title)}</h2><button class="secondary small" data-info-close>Lukk</button></div>
      <p class="info-meta">${g.big ? "Stor runde" : "Minirunde"} · ${g.format === "lag" ? "👥 Lag" : "🙋 Individuelt"} · ca. ${g.minutes} min${g.recommended ? ` · anbefalt ${g.recommended}+ spillere` : ""}</p>
      <p>${esc(g.desc)}</p>`);
    render(el.querySelector(".info-body"), `
      ${g.rules && g.rules.length ? `<ul class="rules">${g.rules.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
      <div class="rate-box"><p><b>Din rating</b> ${g.rating !== null ? `<span class="muted">· snitt ★ ${g.rating.toFixed(1)} (${g.ratingCount} ${g.ratingCount === 1 ? "stemme" : "stemmer"})</span>` : `<span class="muted">· ingen har ratet ennå</span>`}</p>
        <div class="stars">${stars}</div></div>`);
  }

  function closeGameInfo() {
    if (GS.explainer) GS.explainer.stop();
    document.querySelectorAll(".info-overlay").forEach(el => el.remove());
  }

  function flashInfo(text) {
    const item = document.createElement("div");
    item.className = "item";
    item.textContent = text;
    els.feed.appendChild(item);
    setTimeout(() => item.remove(), 4000);
  }

  function button(label, type, data, cls = "", confirmText = "") {
    return `<button class="${cls}" data-send="${attr({ type, data })}" ${confirmText ? `data-confirm="${esc(confirmText)}"` : ""}>${esc(label)}</button>`;
  }

  function roundButton(a, cls = "") {
    const { label, style, ...data } = a;
    return button(label, "round", data, `${cls} ${style || ""} big-control`);
  }

  // QR-kode (SVG) som lenker rett til innloggingen for dette spillet
  function qrSvg(url) {
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true, alt: "QR-kode for å bli med" });
  }

  // ---------- Tegning ----------

  let lastPhase = null;
  function draw() {
    if (!view) return;
    if (view.phase !== lastPhase) {
      if (lastPhase === "results") { showPlanner = false; pendingSelection = null; }
      lastPhase = view.phase;
    }
    els.shareButton.classList.toggle("hidden", !view.joinOpen);
    els.roundLabel.textContent = view.round ? `Spill ${view.round.number} av ${view.round.total} · ${view.round.title}` : "Lobby";
    document.body.classList.toggle("compact", view.phase === "round");
    document.body.classList.toggle("in-lobby", view.phase === "lobby");
    document.body.classList.toggle("test-mode", !!view.testMode);
    els.testBadge.classList.toggle("hidden", !view.testMode);
    drawFeed();
    drawBoard();
    drawStage();
    drawControls();
    drawPlanner();
    if (infoId) showGameInfo(infoId);
  }

  function drawFeed() {
    view.feed.forEach(item => {
      if (item.id <= seenFeed) return;
      seenFeed = item.id;
      if (GS.now() - item.at > 8000) return;
      const el = document.createElement("div");
      el.className = "item";
      el.textContent = item.text;
      els.feed.appendChild(el);
      setTimeout(() => el.remove(), 6200);
    });
  }

  function drawBoard() {
    if (view.phase === "lobby" || view.phase === "results") {
      render(els.board, "");
      els.board.classList.add("hidden");
      return;
    }
    els.board.classList.remove("hidden");
    const maxPx = els.board.clientHeight - 140;
    const html = view.players.map(p => {
      const h = Math.round(8 + p.height * Math.max(20, maxPx));
      return `<div class="slot ${p.connected ? "" : "offline"}">
        <div class="fig">${figureSvg(p.figure, p.upgrades, { size: 64, crown: p.crown })}</div>
        <div class="pillar" style="height:${h}px;background:${esc((p.figure && p.figure.color) || "")}"></div>
        <div class="name">${esc(p.name)}</div>
      </div>`;
    }).join("");
    render(els.board, html);
  }

  // Knapper: bare det hosten MÅ trykke. Overstyringer ligger i menyen bak «⋯».
  function drawControls() {
    if (displayMode) return render(els.controls, "");
    const buttons = [];
    const menu = [];
    const p = view.phase;
    let autoAt = view.autoAt;

    if (p === "lobby") {
      // «Start spillet» ligger i spillerfeltet
    } else if (p === "results" && !view.testMode) {
      buttons.push(`<button class="big-control" data-planner="1">➕ Spill flere spill</button>`);
    } else if (p === "intro") {
      buttons.push(button("Start runde", "startRound", {}, "big-control"));
    } else if (p === "betting") {
      menu.push(button("Lås innsatsene nå", "closeBetting"));
    } else if (p === "buyTeammate") {
      if (view.buy.step === "bidding") menu.push(button("Avslutt budrunden nå", "closeBids"));
      if (view.buy.step === "picking") menu.push(button("Hopp over velger", "skipPicker"));
    } else if (p === "leaderPower") {
      menu.push(button("Hopp over lederens valg", "skipLeaderPower"));
    } else if (p === "roundEnd") {
      menu.push(button("Gå videre nå", "continue"));
    } else if (p === "round" && view.game) {
      autoAt = view.game.autoAt;
      (view.game.actions || []).forEach(a => buttons.push(roundButton(a)));
      (view.game.menu || []).forEach(a => menu.push(roundButton(a)));
      menu.push(button("Avslutt runden", "endRound", {}, "bad", "Avslutte runden nå?"));
    }

    const pill = autoAt ? `<span class="auto-pill">${view.paused ? "På pause" : `Går videre om ${countdown(autoAt)} s`}</span>` : "";
    if (p !== "lobby" && p !== "results") {
      buttons.unshift(`<button class="secondary planner-toggle" data-planner="1">📋 Velg spill videre</button>`);
      buttons.unshift(view.paused ? button("▶ Fortsett", "resume", {}, "good") : button("⏸ Pause", "pause", {}, "secondary"));
    }
    if (view.testMode && p !== "lobby" && p !== "results") buttons.unshift(button("↩ Avslutt test", "backToLobby", {}, "secondary"));
    const menuHtml = menu.length
      ? `<div class="menu ${showMenu ? "" : "hidden"}">${menu.join("")}</div><button class="menu-toggle" data-menu="1" title="Manuelle valg">⋯</button>`
      : "";
    render(els.controls, pill + buttons.join("") + menuHtml);
  }

  let lastStagePhase = null;
  function drawStage() {
    const fn = {
      lobby: stageLobby,
      intro: stageIntro,
      betting: stageBetting,
      buyTeammate: stageBuy,
      leaderPower: stageLeaderPower,
      round: stageRound,
      roundEnd: stageRoundEnd,
      results: stageResults
    }[view.phase];
    render(els.stage, fn ? fn() : "");
    if (view.phase === "lobby") fitLobbyFigs();
    // Forklaringsvideoen på introsiden. Stoppes når spillet starter.
    if (view.phase === "intro" && GS.explainer) GS.explainer.attach(document.getElementById("intro-explainer"), view.round);
    else if (lastStagePhase === "intro" && GS.explainer) GS.explainer.stop();
    lastStagePhase = view.phase;
  }

  // ---------- Faser ----------

  // QR-koden for å bli med (uten forklaringstekst)
  function joinCard(withButtons) {
    const buttons = withButtons
      ? `<div class="row"><button class="secondary small" data-share>🔗 Del lenke</button>
          ${controlMode ? "" : `<a class="btn-link secondary small" href="${esc(GS.joinUrl(code))}" target="_blank" rel="noopener">📱 Åpne mobilvisning</a>`}</div>`
      : "";
    return `<div class="card join-card">
      <div class="join-qr">${joinQr}</div>
      <div class="join-text"><div class="eyebrow">Bli med</div>${buttons}</div>
    </div>`;
  }

  // Bare spillerne: figurene fyller hele feltet og blir mindre for hver ny spiller (se fitLobbyFigs)
  function playersCard(canEdit) {
    const figs = view.players.map(p => `
      <div class="lobby-fig">
        ${figureSvg(p.figure, p.upgrades, { size: 64 })}
        <span>${esc(p.name)}${p.bot ? " 🤖" : ""}</span>
        ${canEdit ? `<button class="kick" data-send="${attr({ type: "kick", data: { playerId: p.id } })}" data-confirm="Fjerne ${esc(p.name)}?" title="Fjern">✕</button>` : ""}
      </div>`).join("");
    return `<div class="card players-card">
      ${canEdit ? button("+ Bot", "addBot", {}, "secondary small add-bot") : ""}
      <div class="lobby-figs" data-count="${view.players.length}">${figs || `<p class="muted lobby-empty">Venter på spillere …</p>`}</div>
      ${canEdit ? button("Start spillet", "startGame", {}, "big-control start-in-card") : ""}
    </div>`;
  }

  function fitLobbyFigs() {
    const box = els.stage.querySelector(".lobby-figs");
    if (!box) return;
    const n = box.querySelectorAll(".lobby-fig").length;
    if (!n) return;
    const narrow = window.innerWidth <= 760;
    const gap = narrow ? 8 : 12, ratio = 1.6; // høyde / bredde for figur + navn
    const W = box.clientWidth;
    const H = narrow ? Math.max(260, W * 0.9) : box.clientHeight;
    let best = { size: 0, cols: 1 };
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const size = Math.min((W - gap * (cols - 1)) / cols, ((H - gap * (rows - 1)) / rows) / ratio);
      if (size > best.size) best = { size, cols };
    }
    // Mange spillere på mobil: figurene blir ikke mindre enn dette, feltet blir heller høyere
    const min = narrow ? 80 : 40;
    if (best.size < min) best = { size: min, cols: Math.max(1, Math.floor((W + gap) / (min + gap))) };
    const size = Math.min(320, Math.floor(best.size));
    box.style.setProperty("--fig", `${size}px`);
    box.style.gridTemplateColumns = `repeat(${best.cols}, ${size}px)`;
  }
  window.addEventListener("resize", () => view && view.phase === "lobby" && fitLobbyFigs());

  function displayLobby() {
    const chosen = view.games.filter(g => view.selection.includes(g.id));
    const chips = chosen.map(g => `<span class="${g.big ? "" : "mini"}">${esc(g.title)}</span>`).join("");
    return `<div class="lobby">
      <div class="col lobby-left">
        ${joinCard(false)}
        ${playersCard(false)}
      </div>
      <div class="card col lobby-right">
        <div class="row" style="justify-content:space-between">
          <div><div class="eyebrow">Hovedskjerm</div><h2>Spillene som er valgt</h2></div>
          <span class="tag yellow">ca. ${view.estimatedMinutes} min</span>
        </div>
        <p class="muted" style="margin:0">Hosten velger spill og starter fra mobilen.</p>
        <div class="display-games">${chips || `<p class="muted">Ingen spill valgt ennå.</p>`}</div>
      </div>
    </div>`;
  }

  // Hosten spiller selv: vis om en hovedskjerm er koblet til, og del lenken til den
  function displayNote() {
    if (!view.hostPlays) return "";
    const url = `${location.origin}/host.html?kode=${encodeURIComponent(code)}&visning=1`;
    const status = view.displays
      ? `📺 Hovedskjermen er koblet til.`
      : `📺 Ingen hovedskjerm ennå. Åpne lenken på en TV/PC, eller la noen trykke «Bli hovedskjermen» når de blir med.`;
    return `<p class="host-note">${status} <a href="${esc(url)}" target="_blank" rel="noopener" style="color:var(--accent)">Lenke til hovedskjermen</a></p>`;
  }

  function stageLobby() {
    if (displayMode) return displayLobby();
    return `<div class="lobby">
      <div class="col lobby-left">
        ${joinCard(true)}
        ${displayNote()}
        ${playersCard(true)}
      </div>
      <div class="card col lobby-right">
        <div class="pick-head">
          <div class="eyebrow">Velg spill</div>
          <div class="pick-head-side"><span class="tag yellow">ca. ${view.estimatedMinutes} min</span>${sortSelect()}</div>
        </div>
        ${pickerButtons()}
        ${gamePicker([], { test: true })}
      </div>
    </div>`;
  }

  // ---------- Spillvalg ----------

  // Filtre og sortering er fjernet fra skjermen: alltid alle spill i standard rekkefølge
  const SORT_KEY = "gs-sortering";
  const picker = { filter: "alle", sort: store(SORT_KEY) || "standard" };
  let pendingSelection = null; // valg som er sendt, men ikke bekreftet av serveren ennå

  const TAG_LABELS = { quiz: "Quiz", kreativ: "Kreativt", fysisk: "I rommet", reaksjon: "Reaksjon", strategi: "Strategi", bevegelse: "Vipp mobilen" };

  function serverSelection() {
    return view.phase === "lobby" ? view.selection : view.upcoming.selected;
  }

  // Når spillet er over, velges nye spill her lokalt og sendes først når hosten trykker «Start».
  const pickingMore = () => view.phase === "results";

  function currentSelection() {
    const server = serverSelection();
    if (pendingSelection && pendingSelection.slice().sort().join() === server.slice().sort().join()) pendingSelection = null;
    return pendingSelection || server;
  }

  function setSelection(ids) {
    const final = view.games && view.games.find(g => g.final && !g.missing);
    if (final && !ids.includes(final.id)) ids = ids.concat(final.id);
    pendingSelection = ids;
    drawStage();
    drawPlanner();
    if (pickingMore()) return;
    send(view.phase === "lobby" ? "setSelection" : "setUpcoming", { ids });
  }

  function matchesFilter(g) {
    const f = picker.filter;
    if (f === "alle") return true;
    if (f === "lag" || f === "individuell") return g.format === f;
    if (f === "store") return g.big;
    if (f === "mini") return !g.big;
    if (f === "kort") return g.minutes <= 3;
    return g.tags.includes(f);
  }

  function visibleGames() {
    const list = view.games.filter(matchesFilter);
    const by = {
      kortest: (a, b) => a.minutes - b.minutes,
      lengst: (a, b) => b.minutes - a.minutes,
      navn: (a, b) => a.title.localeCompare(b.title, "no"),
      rating: (a, b) => (b.rating || 0) - (a.rating || 0) || b.ratingCount - a.ratingCount || a.title.localeCompare(b.title, "no")
    }[picker.sort];
    return by ? list.slice().sort(by) : list;
  }

  // Liste over spill med avkryssing, merkelapper og testknapp (lobbyen og «Velg spill videre»)
  function gamePicker(lockedIds, opts = {}) {
    const selected = new Set(currentSelection());
    const locked = new Set(lockedIds);
    const card = g => {
      const isLocked = locked.has(g.id) || !!g.missing || g.final;
      const on = selected.has(g.id) || g.final;
      const badges = [
        `<span class="badge ${g.format === "lag" ? "team" : ""}">${g.format === "lag" ? "👥 Lag" : "🙋 Individuelt"}</span>`,
        ...g.tags.map(t => `<span class="badge">${TAG_LABELS[t] || t}</span>`),
        g.recommended ? `<span class="badge ${view.players.length < g.recommended ? "warn" : ""}">Anbefalt ${g.recommended}+</span>` : ""
      ].join("");
      return `<div class="game-pick ${on ? "on" : ""} ${isLocked ? "locked" : ""}">
        <label class="pick-main">
          <input type="checkbox" data-pick="${g.id}" ${on ? "checked" : ""} ${isLocked ? "disabled" : ""}>
          <span class="grow"><b>${esc(g.title)}</b>${g.rating !== null ? ` <span class="rating-num" title="Snitt av ${g.ratingCount} stemmer">★ ${g.rating.toFixed(1)}</span>` : ""}
            ${g.missing ? `<small>Mangler ${esc(g.missing)} – se README</small>` : g.final ? `<small>Finalen er alltid med og kommer alltid sist</small>` : isLocked ? `<small>Spilt eller pågår nå</small>` : ""}
            <span class="badges">${badges}</span></span>
        </label>
        <div class="pick-side">
          <button class="info-btn" data-info="${g.id}" title="Om spillet" aria-label="Om ${esc(g.title)}">i</button>
          <span class="minutes">${g.minutes} min</span>
          ${opts.test && !g.missing ? `<button class="test-btn" data-send="${attr({ type: "testGame", data: { id: g.id } })}" title="Spill bare dette spillet nå, med bots">▶ Test</button>` : ""}</div>
      </div>`;
    };
    const games = visibleGames();
    let body;
    if (!games.length) body = `<p class="muted center">Ingen spill i denne kategorien.</p>`;
    else if (picker.sort === "standard") {
      const big = games.filter(g => g.big), mini = games.filter(g => !g.big);
      body = (big.length ? `<h3>Store runder</h3>${big.map(card).join("")}` : "") + (mini.length ? `<h3>Minirunder</h3>${mini.map(card).join("")}` : "");
    } else body = games.map(card).join("");
    return `<div class="pick-scroll">${body}</div>`;
  }

  function sortSelect() {
    const sorts = [["standard", "Standard rekkefølge"], ["navn", "A–Å"], ["kortest", "Kortest til lengst"], ["lengst", "Lengst til kortest"], ["rating", "Høyest rating"]]
      .map(([v, l]) => `<option value="${v}" ${picker.sort === v ? "selected" : ""}>${l}</option>`).join("");
    return `<select id="picker-sort" class="sort-select" aria-label="Sorter spillene">${sorts}</select>`;
  }

  function pickerButtons() {
    const setups = Object.keys(store(SETUPS_KEY) || {});
    const setupSelect = setups.length
      ? `<select id="setup-select"><option value="">Bruk et lagret oppsett …</option>${setups.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select>`
      : "";
    return `<div class="row picker-tools">
        <button class="secondary small" data-select="all">Velg alle</button>
        <button class="secondary small" data-select="none">Fjern alle</button>
        <button class="secondary small" data-save-setup="1">Lagre oppsett</button>
        ${setupSelect}
      </div>`;
  }

  // Menyen «Velg spill videre» under spillet
  function drawPlanner() {
    const available = view && view.upcoming && view.phase !== "lobby";
    if (!available || !showPlanner) {
      els.planner.classList.add("hidden");
      render(els.planner, "");
      return;
    }
    els.planner.classList.remove("hidden");
    const u = view.upcoming;
    if (pickingMore()) {
      const chosen = currentSelection();
      render(els.planner, `<div class="panel col planner-panel">
        <div class="row" style="justify-content:space-between">
          <h2 style="margin:0">Spill flere spill</h2>
          <button class="secondary small" data-planner="1">Lukk</button>
        </div>
        <p class="muted" style="margin:0">Velg spillene dere vil fortsette med. Poengene beholdes. Store runder som er spilt, kan ikke velges igjen.</p>
        ${pickerButtons()}
        ${gamePicker(u.locked)}
        <div class="row" style="justify-content:flex-end">
          <button class="big-control" ${chosen.some(id => id !== "r10") ? "" : "disabled"} data-send="${attr({ type: "setUpcoming", data: { ids: chosen } })}">▶ Fortsett med ${chosen.filter(id => id !== "r10").length} spill + finalen</button>
        </div>
      </div>`);
      return;
    }
    const next = view.plan.slice(view.round ? view.round.number : 0);
    const order = next.length
      ? `<div class="plan-strip" style="justify-content:flex-start">${next.map(g => `<span class="${g.mini ? "mini" : ""}">${esc(g.title)}</span>`).join("")}</div>`
      : `<p class="muted">Ingen flere spill etter dette. Spillet avsluttes etterpå.</p>`;
    render(els.planner, `<div class="panel col planner-panel">
      <div class="row" style="justify-content:space-between">
        <h2 style="margin:0">Velg spill videre</h2>
        <span class="pick-head-side"><span class="tag yellow">ca. ${u.remainingMinutes} min igjen</span>${sortSelect()}</span>
        <button class="secondary small" data-planner="1">Lukk</button>
      </div>
      <p class="muted" style="margin:0">Gjelder spillene etter «${esc(view.round ? view.round.title : "")}». Endringer lagres med en gang, og appen setter opp rekkefølgen på nytt.</p>
      ${pickerButtons()}
      ${gamePicker(u.locked)}
      <div><b>Rekkefølgen videre:</b>${order}</div>
    </div>`);
  }

  function planStrip() {
    if (!view.plan || !view.plan.length) return "";
    const current = view.round ? view.round.number - 1 : -1;
    return `<div class="plan-strip">${view.plan.map((g, i) =>
      `<span class="${i < current ? "done" : i === current ? "now" : ""} ${g.mini ? "mini" : ""}">${esc(g.title)}</span>`).join("")}</div>`;
  }

  function stageIntro() {
    const r = view.round;
    return `<div class="hero">
      <div class="round-no">Spill ${r.number} av ${r.total}${r.mini ? " · Minirunde" : ""}</div>
      <h1>${esc(r.title)}</h1>
      <span class="tag pink">${esc(r.tag)}</span>
      <div class="intro-body"><div class="intro-explainer" id="intro-explainer"></div>
      <ul class="rules">${r.rules.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
    </div>${planStrip()}`;
  }

  function stageBetting() {
    return `<div class="hero">
      <div class="round-no">Bettingpause!</div>
      <h1>Sats poeng</h1>
      <p style="font-size:1.4em">Sats i hemmelighet på mobilen – <b>før</b> dere vet hva neste spill går ut på.<br>
      Gjør du det bra, vinner du innsatsen. Gjør du det dårlig, taper du den.</p>
      <p class="big-number">${view.betting.placed} / ${view.betting.total}</p>
      <p class="muted">har satset</p>
    </div>`;
  }

  function stageBuy() {
    const b = view.buy;
    let body;
    if (b.step === "bidding") {
      body = `<p style="font-size:1.4em">Vil du velge medspiller selv i neste runde? By poeng i hemmelighet!<br>Høyeste bud velger først.</p>
        <p class="big-number">${b.bidsPlaced} / ${b.total}</p><p class="muted">har budt</p>`;
    } else {
      body = `<p style="font-size:1.6em"><b>${esc(b.pickerName || "")}</b> velger medspiller … ${countdown(b.endsAt)}</p>`;
    }
    const teams = b.teams.length
      ? `<div class="cards">${b.teams.map(t => `<div class="panel center"><b>${t.map(esc).join(" + ")}</b></div>`).join("")}</div>`
      : "";
    return `<div class="hero"><div class="round-no">Før ${esc(view.round.title)}</div><h1>Kjøp en medspiller</h1>${body}</div>${teams}`;
  }

  function stageLeaderPower() {
    return `<div class="hero">
      <div class="round-no">Lederens makt</div>
      <h1>Lederen bestemmer</h1>
      <p style="font-size:1.4em">${esc(view.leaderPower.prompt)} …</p>
      <p class="muted">Valget tas i hemmelighet på lederens mobil.</p>
    </div>`;
  }

  // Stor, tydelig vinner-linje
  function winnerBanner(names) {
    if (!names || !names.length) return "";
    const label = names.length > 1 ? "Vinnere" : "Vinner";
    return `<div class="winner-banner"><span class="trophy">🏆</span><span><small>${label}</small><b>${names.map(esc).join(" og ")}</b></span></div>`;
  }

  function stageRoundEnd() {
    const lines = view.summary && view.summary.length
      ? `<ul class="rules">${view.summary.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`
      : "";
    return `<div class="hero">
      <div class="round-no">Spill ${view.round.number} av ${view.round.total} er ferdig</div>
      <h1>${esc(view.round.title)}</h1>
      ${winnerBanner((view.winners || []).map(w => w.name))}
      ${lines}
      <p class="muted" style="margin-top:20px">Søylene viser stillingen. Lederrente og catch-up er regnet ut i bakgrunnen.</p>
    </div>${planStrip()}`;
  }

  function stageResults() {
    const res = view.results;
    const byId = Object.fromEntries(view.players.map(p => [p.id, p]));
    const step = (r, height) => r ? `<div class="step">
        ${figureSvg(byId[r.id].figure, byId[r.id].upgrades, { size: 110, crown: r.place === 1 })}
        <b style="font-size:1.4em">${esc(r.name)}</b>
        <div class="block" style="height:${height}px">${r.place}</div>
      </div>` : "";
    const rest = res.slice(3).map(r => `<li>${r.place}. ${esc(r.name)}</li>`).join("");
    const back = view.testMode
      ? `<div class="center host-only">${button("↩ Tilbake til lobbyen – test et annet spill", "backToLobby", {}, "big-control")}</div>` : "";
    return `<div class="hero">
      <div class="round-no">${view.testMode ? "Testen er ferdig" : "Spillet er over"}</div>
      ${winnerBanner([res[0].name])}
    </div>${back}
    <div class="podium">${step(res[1], 120)}${step(res[0], 180)}${step(res[2], 80)}</div>
    ${rest ? `<ul class="rules" style="max-width:500px;margin:0 auto">${rest}</ul>` : ""}`;
  }

  // ---------- Runder ----------

  function stageRound() {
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
      rute: roundRute,
      labyrint: roundLabyrint,
      balanse: roundBalanse,
      ballabyrint: roundBallabyrint,
      lyd: roundLyd,
      bombe: roundBombe,
      rodtlys: roundRodtlys,
      bokstav: roundBokstav
    }[g.type];
    return fn ? fn(g) : "";
  }

  function title(text, sub = "") {
    return `<div class="hero"><div class="round-no">${sub}</div><h1 class="mid-title">${esc(text)}</h1></div>`;
  }

  function questionBlock(q, opts = {}) {
    const letters = ["A", "B", "C", "D"];
    const options = q.options.map((o, i) => {
      const cls = q.revealed ? (i === q.correct ? "correct" : "dim") : "";
      return `<div class="option ${cls}"><span class="letter">${letters[i]}</span>${esc(o)}</div>`;
    }).join("");
    return `<div class="quiz-meta">
        <span class="tag">${esc(q.category)}${opts.counter ? ` · ${opts.counter}` : ""}</span>
        ${opts.banner ? `<span class="tag yellow">${esc(opts.banner)}</span>` : ""}
        <span>${q.revealed ? "" : countdown(q.endsAt)}</span>
      </div>
      <div class="quiz-q">${esc(q.text)}</div>
      <div class="options">${options}</div>`;
  }

  function roundQuiz(g) {
    let info = "";
    if (g.question.revealed) {
      if (g.event) info = `<div class="event">${esc(g.event)}</div>`;
      if (g.fastest) info += `<p class="center muted">Raskest: ${esc(g.fastest.name)} (${g.fastest.seconds} s)</p>`;
    } else {
      info = `<p class="center muted">${g.answered} / ${g.totalPlayers} har svart${g.kingName ? ` · Konge: <b style="color:var(--accent)">${esc(g.kingName)}</b>` : ""}</p>`;
    }
    return `<div class="col" style="gap:18px">${questionBlock(g.question, { counter: `${g.index}/${g.total}` })}${info}</div>`;
  }

  function roundStand(g) {
    let body = "";
    if (g.step === "guess") {
      body = `<p style="font-size:1.4em">Gjett på mobilen hvor mange som kommer til å reise seg.</p>
        <p class="big-number">${g.guessed} / ${g.totalPlayers}</p><p class="muted">har gjettet</p>`;
    } else if (g.step === "stand") {
      body = `<p style="font-size:1.6em">Velg <b>«Stå»</b> eller <b>«Sitt»</b> på mobilen!</p>
        <div class="big-number" style="font-size:9rem">${countdown(g.endsAt)}</div>`;
    } else {
      const rows = g.result.rows.map(r => `<tr>
          <td><b>${esc(r.name)}</b></td>
          <td>${r.guess === null ? "–" : r.guess}</td>
          <td>${r.stood ? "Sto" : "Satt"}</td>
          <td>${r.hit === "exact" ? "🎯 Riktig!" : r.hit === "close" ? "Én unna" : ""}</td>
        </tr>`).join("");
      body = `<p style="font-size:1.6em">REIS DERE NÅ!</p>
        <div class="big-number" style="font-size:7rem">${g.result.standing}</div>
        <p class="muted">reiste seg</p>
        <table class="reveal-table"><tr><th>Spiller</th><th>Gjetning</th><th>Valg</th><th></th></tr>${rows}</table>`;
    }
    return `<div class="hero"><div class="round-no">Omgang ${g.index} av ${g.total}</div><h1 class="mid-title">Hvor mange reiser seg?</h1>${body}</div>`;
  }

  function vaultSlot(name, values, rule) {
    const dice = values.map(v => `<div class="die ${v === null ? "empty" : ""}">${v === null ? "?" : v}</div>`).join(" ");
    return `<div class="slot-box"><h3>${esc(name)}</h3><div class="row" style="justify-content:center">${dice}</div><div class="rule">${esc(rule)}</div></div>`;
  }

  function roundVault(g) {
    if (!g.members) return "";
    const s = g.slots;
    const lamps = Array.from({ length: g.levels }, (_, i) => `<div class="lamp ${i < g.level ? "on" : ""}"></div>`).join("");
    const alarms = Array.from({ length: g.alarmMax }, (_, i) => `<div class="lamp alarm ${i < g.alarm ? "on" : ""}"></div>`).join("");
    const [a, b] = g.members;
    const stepText = {
      talk: "Snakk om strategi nå! Når terningene er kastet, er det helt stille.",
      place: `🤫 Stille! Tur: <b>${esc(g.turnName || "")}</b>`,
      levelResult: "",
      runDone: ""
    }[g.step];
    const tokens = Array.from({ length: g.tokens }, () => "🔷").join(" ") || "–";
    const results = g.results.length
      ? `<p class="muted center">Hittil: ${g.results.map(r => `${r.names.map(esc).join(" og ")}: ${r.cleared} nivå`).join(" · ")}</p>`
      : "";
    return `
      <div class="center"><span class="tag">Par ${g.runIndex + 1} av ${g.runCount}</span> <span class="tag yellow">Nivå ${Math.min(g.level + 1, g.levels)} av ${g.levels}</span></div>
      <div class="vault">
        <div class="col" style="align-items:center">${figureSvg(a.figure, a.upgrades, { size: 90 })}<b>${esc(a.name)}</b><span class="muted">${g.diceLeft[0]} terninger igjen</span></div>
        <div class="col">
          <div class="row" style="justify-content:space-between">
            <div><div class="muted">Nivåer</div><div class="lamps">${lamps}</div></div>
            <div><div class="muted">Alarm</div><div class="lamps">${alarms}</div></div>
          </div>
          <div class="slots">
            ${vaultSlot("Balanse", s.balance, `Forskjell maks ${s.balanceMaxDiff}`)}
            ${vaultSlot("Kode", s.code, `Summen må bli ${s.codeTarget}`)}
            ${vaultSlot("Lås", [s.lock], `Må være ${s.lockValue}`)}
            <div class="slot-box"><h3>Fokus</h3><div style="font-size:1.6em">${tokens}</div><div class="rule">Poletter: juster en terning ±1</div></div>
          </div>
        </div>
        <div class="col" style="align-items:center">${figureSvg(b.figure, b.upgrades, { size: 90 })}<b>${esc(b.name)}</b><span class="muted">${g.diceLeft[1]} terninger igjen</span></div>
      </div>
      <p class="center" style="font-size:1.3em">${stepText}</p>
      ${g.event ? `<div class="event">${esc(g.event)}</div>` : ""}
      ${g.upcoming.length ? `<p class="center muted">Neste: ${g.upcoming.map(n => n.map(esc).join(" og ")).join(" · ")}</p>` : ""}
      ${results}`;
  }

  function roundDraw(g) {
    const cards = g.teams.map(t => {
      let status;
      if (t.status === "done") status = `<p><b>Ferdig!</b> ${t.solved} av ${g.figures} riktige</p>`;
      else status = `<p>Figur ${t.level} av ${g.figures} · ${countdown(t.endsAt)} s</p><p class="muted">Forklarer: ${esc(t.explainer)}</p>`;
      let fb = "";
      if (t.feedback && GS.now() - t.feedback.at < 4000) {
        fb = { correct: "✅ Riktig!", wrong: "❌ Ikke helt …", timeout: "⏰ Tiden ute" }[t.feedback.kind] || "";
      }
      return `<div class="panel center">
        <h3>${t.names.map(esc).join(" + ")}</h3>
        ${status}
        ${t.grid ? `<div style="max-width:220px;margin:0 auto">${gridHtml(t.grid, g.grid)}</div>` : ""}
        <p class="event" style="font-size:1.2em;min-height:1.4em">${fb}</p>
      </div>`;
    }).join("");
    return `<div class="hero"><h1 class="mid-title">Tegn etter beskrivelse</h1>
      <p>Forklar med ord – ikke vis skjermen!</p></div>
      <div class="cards">${cards}</div>`;
  }

  function teamFigs(players) {
    return players.map(p => `<div class="col" style="align-items:center;gap:2px">${figureSvg(p.figure, p.upgrades, { size: 54 })}<small>${esc(p.name)}</small></div>`).join("");
  }

  function roundMime(g) {
    const teams = g.teams.map((t, i) => `
      <div class="team ${g.currentTeam === i ? "active" : ""}">
        <div class="row" style="justify-content:space-between"><h2>Lag ${i + 1}</h2><span class="big-number" style="font-size:3rem">${g.teamWords[i]}</span></div>
        <div class="figs">${teamFigs(t)}</div>
      </div>`).join("");
    let body;
    if (g.step === "ready") {
      body = `<p style="font-size:1.5em">Lag ${g.currentTeam + 1} sin tur! Forklarer: <b>${esc(g.explainerName)}</b> · Mimer: <b>${esc(g.mimerName)}</b></p>
        <p class="muted">Forklareren starter turen på mobilen.</p>`;
    } else if (g.step === "playing") {
      body = `<div class="big-number" style="font-size:8rem">${countdown(g.endsAt)}</div>
        <p style="font-size:1.4em">Forklarer: <b>${esc(g.explainerName)}</b> · Mimer: <b>${esc(g.mimerName)}</b> · ${g.wordsThisTurn} ord</p>`;
    } else if (g.step === "turnOver") {
      body = `<p class="event">Tiden er ute! Lag ${g.lastTurn.team + 1} klarte ${g.lastTurn.words} ord.</p>`;
    } else {
      body = `<p class="event">Runden er ferdig!</p>`;
    }
    return `<div class="hero"><div class="round-no">Tur ${g.turn} av ${g.turns}</div>${body}</div><div class="teams">${teams}</div>`;
  }

  function roundTeamDuel(g) {
    const teams = g.teams.map((t, i) => `
      <div class="team ${g.step === "duel" ? "active" : ""}">
        <div class="row" style="justify-content:space-between">
          <h2>Lag ${i + 1}</h2>
          ${g.step !== "qual" ? `<span style="font-size:1.6em">${"🟡".repeat(g.wins[i])}${"⚪".repeat(Math.max(0, g.winsNeeded - g.wins[i]))}</span>` : ""}
        </div>
        <p>Mester: <b style="color:var(--accent)">${g.champions[i] ? esc(g.champions[i]) : "–"}</b></p>
        <div class="figs">${teamFigs(t)}</div>
      </div>`).join("");
    let middle = "";
    if (g.question) {
      const info = g.question.revealed
        ? (g.event ? `<div class="event">${esc(g.event)}</div>` : "")
        : `<p class="center muted">${g.step === "duel" ? (g.firstName ? `${esc(g.firstName)} var først!` : "Hvem er raskest?") : `${g.answered} / ${g.totalPlayers} har svart`}</p>`;
      middle = questionBlock(g.question, { banner: g.step === "qual" ? "Kvalifisering" : "DUELL" }) + info;
    } else if (g.event) {
      middle = `<div class="event" style="font-size:2.4em">${esc(g.event)}</div>`;
    }
    return `<div class="teams">${teams}</div><div class="col" style="gap:14px">${middle}</div>`;
  }

  function roundAlliance(g) {
    if (g.step === "play") {
      const current = g.teams.find(t => t.current);
      const others = g.teams.map(t => `<span class="tag ${t.current ? "yellow" : ""}">${t.names.map(esc).join(" + ")}${t.status === "stopped" ? ` · ${t.pot}` : ""}</span>`).join(" ");
      const history = current.history.map(h => h.ok ? "✅" : "❌").join(" ");
      const guessText = current.sub === "result"
        ? `<p style="font-size:1.6em">${esc(current.guesserName)} sa <b>${current.lastGuess === "higher" ? "HØYERE" : "LAVERE"}</b> – snu kortet!</p>`
        : `<p style="font-size:1.4em"><b>${esc(current.guesserName)}</b> gjetter: høyere eller lavere?</p>`;
      return `<div class="hero">
          <div class="round-no">Høyere eller lavere</div>
          <div class="figs row" style="justify-content:center">${teamFigs(current.members)}</div>
          <p class="muted">Potten</p>
          <div class="big-number" style="font-size:7rem">${current.pot}</div>
          ${guessText}
          <p style="font-size:1.4em">${history}</p>
          <p class="muted">Riktig: +${g.potPerCorrect} · Feil: potten halveres · Maks ${g.maxGuesses} gjetninger</p>
        </div>
        <div class="center">${others}</div>`;
    }
    if (g.step === "choice") {
      return `<div class="hero">
        <div class="round-no">Allianse eller svik?</div>
        <h1>Del eller ta alt selv</h1>
        <p style="font-size:1.4em">Velg i hemmelighet på mobilen.</p>
        <p class="big-number">${g.chosen} / ${g.totalPlayers}</p><p class="muted">har valgt</p>
      </div>`;
    }
    const cards = g.outcomes.map(o => `<div class="panel center">
        <p class="muted">Pott: ${o.pot}</p>
        ${o.picks.map(p => `<p><b>${esc(p.name)}</b> <span class="choice-chip ${p.take ? "take" : "share"}">${p.take ? "TA ALT" : "DEL"}</span></p>`).join("")}
        <p class="event" style="font-size:1.2em">${esc(o.text)}</p>
      </div>`).join("");
    return `<div class="hero"><h1>Avsløring!</h1></div><div class="cards">${cards}</div>`;
  }

  function roundFight(g) {
    const duels = g.duels.map(d => {
      const fighters = d.fighters.map(f => {
        const pct = Math.max(0, f.hp) / f.maxHp * 100;
        const won = d.done && d.winnerName === f.name;
        return `<div class="col grow" style="align-items:center;gap:4px">
          ${figureSvg(f.figure, f.upgrades, { size: 70, crown: won })}
          <b>${esc(f.name)}</b>
          <div class="hpbar ${pct < 30 ? "low" : ""}" style="width:100%"><div style="width:${pct}%"></div></div>
          <small class="muted">⚔️ ${f.atk} · 🛡️ ${f.def}</small>
        </div>`;
      }).join(`<div style="font-size:2em;font-weight:900;color:var(--red)">VS</div>`);
      return `<div class="panel">
        <div class="row" style="flex-wrap:nowrap">${fighters}</div>
        <p class="center" style="min-height:2.6em">${d.done ? `<b style="color:var(--accent)">${esc(d.winnerName)} vinner!</b>` : esc(d.last ? d.last.text : "Klar til kamp!")}</p>
      </div>`;
    }).join("");
    const status = g.step === "choose"
      ? `Velg «Angrip» eller «Forsvar»! ${countdown(g.endsAt)} · ${g.chosen}/${g.totalFighters} har valgt`
      : g.step === "result" ? "…" : "Kampene er over!";
    return `<div class="hero"><div class="round-no">Slag ${g.exchange} av ${g.exchanges}</div><p style="font-size:1.4em">${status}</p></div>
      <div class="cards">${duels}</div>`;
  }

  function roundFinal(g) {
    const [a, b] = g.finalists;
    const fig = (p, choice) => `<div class="col" style="align-items:center">
        ${figureSvg(p.figure, p.upgrades, { size: 120 })}
        <b style="font-size:1.5em">${esc(p.name)}</b>
        ${choice ? `<span class="choice-chip ${choice === "steal" ? "take" : "share"}" style="font-size:1.6em">${choice === "steal" ? "STJEL" : "DEL"}</span>` : ""}
      </div>`;
    const choices = g.reveal ? g.reveal.choices : [null, null];
    let middle = "";
    if (g.step === "talk") {
      middle = `<p class="event" style="font-size:2em">Prat sammen – del eller stjel?</p>
        <p class="center">Overbevis hverandre! Valget kommer om ${countdown(g.endsAt)} s</p>
        <p class="center muted">${g.betsPlaced} av ${g.spectators} tilskuere har satset</p>`;
    } else if (g.step === "choice") {
      middle = `<p class="event" style="font-size:2em">Del eller stjel?</p><p class="center">${g.chosen} / 2 har valgt · ${countdown(g.endsAt)}</p>`;
    } else if (g.reveal) {
      middle = `<p class="event" style="font-size:3em">${esc(g.reveal.outcome)}!</p>`;
    }
    return `<div class="row" style="justify-content:space-around;align-items:center">
        ${fig(a, choices[0])}
        <div class="center"><div class="muted">POTTEN</div><div class="big-number" style="font-size:6rem">${g.pot}</div></div>
        ${fig(b, choices[1])}
      </div>
      <div class="col" style="gap:14px">${middle}</div>`;
  }

  // ---------- Lynrunden ----------

  function roundLyn(g) {
    const head = `<div class="round-no center">Spørsmål ${g.index} av ${g.total}</div>`;
    if (g.step === "countdown") {
      return `<div class="hero"><div class="round-no">Lynrunden</div><h1>Gjør dere klare!</h1>
        <div class="big-number" style="font-size:10rem">${countdown(g.countdownEndsAt)}</div>
        <p style="font-size:1.4em">Første på den røde buzzeren svarer høyt.</p></div>`;
    }
    let body = "";
    if (g.step === "question") {
      body = `<p class="center" style="font-size:1.6em">🔴 Trykk på buzzeren! ${countdown(g.buzzEndsAt)}</p>`;
    } else if (g.step === "answering") {
      body = `<div class="row" style="justify-content:center;gap:24px">
          ${figureSvg(g.buzzer.figure, g.buzzer.upgrades, { size: 110 })}
          <div><div class="event" style="font-size:2.4em">${esc(g.buzzer.name)} svarer!</div>
          ${g.timeUp ? `<div class="event" style="font-size:1.6em">Tiden er ute!</div>` : `<div class="big-number">${countdown(g.answerEndsAt)}</div>`}</div>
        </div>
        ${g.timeUp
          ? `<p class="center" style="font-size:1.6em">Riktig svar: <b>${esc(g.answer)}</b></p>`
          : `<p class="center"><span class="spoiler" title="Hold musen over for å se fasiten">Fasit: ${esc(g.answer)}</span></p>`}`;
    } else {
      body = `<div class="event">${esc(g.result || "")}</div><p class="center" style="font-size:1.6em">Riktig svar: <b>${esc(g.answer)}</b></p>`;
    }
    return `${head}<div class="quiz-q lyn-q">${esc(g.question)}</div>${body}`;
  }

  // ---------- Minirunder ----------

  function roundMafia(g) {
    const figs = g.players.map(p => `<div class="mafia-fig ${p.dead ? "dead" : ""} ${g.mafia && g.mafia.id === p.id ? "is-mafia" : ""}">
        ${figureSvg(p.figure, p.upgrades, { size: 90 })}<b>${esc(p.name)}</b>
        ${p.dead ? `<span>${p.dead === "wrong" ? "☝️ Feil anklage" : "💀 Drept"}</span>` : ""}
        ${g.mafia && g.mafia.id === p.id ? `<span class="tag pink">MAFIA</span>` : ""}
      </div>`).join("");
    const events = g.events.length ? `<div class="mafia-events">${g.events.map(e => `<div>${esc(e)}</div>`).join("")}</div>` : "";
    let head = "";
    if (g.step === "roles") {
      head = title("Se på mobilen – i hemmelighet!", "Blunke-mafia") + `<p class="center" style="font-size:1.4em">Én av dere er mafia. Starter om ${countdown(g.endsAt)} s</p>`;
    } else if (g.step === "play") {
      head = title("Mafiaen er blant oss …", "Blunke-mafia") + `<p class="center" style="font-size:1.4em">Se hverandre i øynene. Blir du blunket til, dør du. ${countdown(g.endsAt)} s</p>`;
    } else {
      head = title(g.result || "", g.mafiaWon ? "Mafiaen vant!" : "Borgerne vant!");
    }
    return `${head}<div class="mafia-figs">${figs}</div>${events}`;
  }

  function progress(done, total, word) {
    return `<p class="center muted" style="font-size:1.2em">${done} / ${total} ${word}</p>`;
  }

  function resultTable(headers, rows) {
    return `<table class="reveal-table"><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  }

  function roundDyr(g) {
    const list = `<div class="animal-list">${g.items.map(it => `<span>${esc(it.label)}</span>`).join("")}</div>`;
    if (g.step === "write") {
      return title("Hvem er hvilket dyr?", "Minirunde") +
        `<p class="center" style="font-size:1.5em">Skriv et dyr i hemmelighet på mobilen. ${countdown(g.endsAt)}</p>` + progress(g.written, g.totalPlayers, "har skrevet");
    }
    if (g.step === "show") {
      return title("Her er dyrene!", "Ett av dem er falskt") + list +
        `<p class="center muted">Koblingen starter om ${countdown(g.endsAt)} s. Se godt på listen!</p>`;
    }
    if (g.step === "match") {
      return title("Hvem skrev hva?", "Koble på mobilen") + list +
        `<p class="center">${countdown(g.endsAt)} s</p>` + progress(g.matched, g.totalPlayers, "er ferdige");
    }
    const answers = g.answers.map(a => `<div class="panel center ${a.decoy ? "decoy" : ""}">
        <b style="font-size:1.4em">${esc(a.label)}</b>
        <p>${a.decoy ? "🎭 Ekstra dyr – ingen skrev dette!" : a.names.map(esc).join(", ")}</p>
      </div>`).join("");
    const scores = g.scores.map(s => `${esc(s.name)}: ${s.correct} riktige`).join(" · ");
    return title("Fasit!", "Hvem er hvilket dyr?") + `<div class="cards">${answers}</div><p class="center" style="font-size:1.2em">${scores}</p>`;
  }

  function roundTretti(g) {
    if (g.step === "running") {
      return `<div class="hero"><div class="round-no">Gjett 30 sekunder</div><h1 class="mid-title">Start når du vil!</h1>
        <p style="font-size:1.6em">Trykk START på mobilen når du er klar, og STOPP når du tror det har gått nøyaktig 30 sekunder.</p>
        <p class="muted">Ingen klokke. Ingen hjelp. Lykke til!</p></div>`;
    }
    const rows = g.rows.map(r => [`<b>${esc(r.name)}</b>`, r.seconds === null ? "Trykket ikke" : `${r.seconds} s`, `${r.off} s unna`, r.points ? `${r.points}` : "0"]);
    return title("Hvor nær kom dere?", "Gjett 30 sekunder") + resultTable(["Spiller", "Tid", "Bom", "Poeng"], rows);
  }

  function roundTenk(g) {
    const head = `<div class="hero"><div class="round-no">Tenk likt · ${g.index} av ${g.total}</div><h1 class="mid-title">${esc(g.prompt)}</h1></div>`;
    if (g.step === "answer") {
      return head + `<p class="center" style="font-size:1.4em">Skriv det du tror FLEST andre skriver! ${countdown(g.endsAt)}</p>` + progress(g.answered, g.totalPlayers, "har svart");
    }
    const groups = g.groups.map(gr => `<div class="panel center ${gr.count > 1 ? "match" : ""}">
        <b style="font-size:1.5em">${esc(gr.label)}</b>
        <p>${gr.names.map(esc).join(", ")}</p>
        ${gr.count > 1 ? `<span class="tag yellow">+${(gr.count - 1) * 100} hver</span>` : ""}
      </div>`).join("");
    return head + `<div class="cards">${groups || `<p class="center muted">Ingen svarte.</p>`}</div>`;
  }

  function roundAuksjon(g) {
    if (g.step === "bid") {
      return `<div class="hero"><div class="round-no">Auksjonen</div>
        <div class="gift">🎁</div>
        <h1 class="mid-title">En hemmelig pakke</h1>
        <p style="font-size:1.4em">Poeng eller et kort fra shopen – alltid noe positivt. By i hemmelighet på mobilen!</p>
        <div class="big-number">${countdown(g.endsAt)}</div>
        ${progress(g.bidsPlaced, g.totalPlayers, "har budt")}</div>`;
    }
    const r = g.result || {};
    if (!r.winner) {
      return `<div class="hero"><div class="gift">🔨</div><h1 class="mid-title">Ingen bød!</h1>
        <p style="font-size:1.5em">Pakken inneholdt <b>${esc(r.prize || "")}</b>.</p></div>`;
    }
    const p = view.players.find(x => x.id === r.winnerId);
    return `<div class="hero"><div class="round-no">Auksjonen er avgjort</div>
      ${winnerBanner([r.winner])}
      ${p ? `<div class="winner-fig">${figureSvg(p.figure, p.upgrades, { size: 130 })}</div>` : ""}
      <div class="auction-facts">
        <div><span class="muted">Pakken inneholdt</span><b>🎁 ${esc(r.prize)}</b></div>
        <div><span class="muted">Kjøpt for</span><b>🔨 ${r.paid} poeng</b></div>
        <div><span class="muted">Gevinst</span><b class="${r.net >= 0 ? "good-text" : "bad-text"}">${r.net >= 0 ? "+" : ""}${r.net} poeng</b></div>
      </div></div>`;
  }

  function roundReaksjon(g) {
    if (g.step === "running") {
      return `<div class="hero f1-hero"><div class="round-no">Reaksjonstest</div>
        ${lightsHtml(g.timing)}
        <p style="font-size:1.6em">Trykk på mobilen når lysene slukker!</p>
        <p class="muted">Tyvstart gir −100 poeng.</p></div>`;
    }
    const rows = g.rows.map((r, i) => [
      r.falseStart ? "–" : r.ms === null ? "–" : `${i + 1}.`,
      `<b>${esc(r.name)}</b>`,
      r.falseStart ? "TYVSTART" : r.ms === null ? "Trykket ikke" : `${r.ms} ms`,
      r.points ? `${r.points > 0 ? "+" : ""}${r.points}` : ""
    ]);
    const fastest = g.rows.find(r => !r.falseStart && r.ms !== null);
    return title("Reaksjonstider", "Reaksjonstest") + (fastest ? winnerBanner([fastest.name]) : "") + resultTable(["", "Spiller", "Tid", "Poeng"], rows);
  }

  function roundEstimat(g) {
    const head = `<div class="hero"><div class="round-no">Estimering · ${g.index} av ${g.total}</div>
      <h1 class="mid-title">${esc(g.question)}</h1><span class="tag pink">Svar i ${esc(g.unit)}</span></div>`;
    if (g.step === "answer") {
      return head + `<div class="big-number center">${countdown(g.endsAt)}</div>` + progress(g.answered, g.totalPlayers, "har svart");
    }
    const rows = g.rows.map(r => [`${r.place}.`, `<b>${esc(r.name)}</b>`, formatNumber(r.value), r.points ? `+${r.points}` : ""]);
    return head + `<p class="center" style="font-size:1.6em">Fasit: <b style="color:var(--accent)">${formatNumber(g.answer)} ${esc(g.unit)}</b></p>` +
      (rows.length ? resultTable(["", "Spiller", "Gjetning", "Poeng"], rows) : `<p class="center muted">Ingen svarte.</p>`);
  }

  function formatNumber(n) {
    return Number(n).toLocaleString("nb-NO");
  }

  function roundGruva(g) {
    const inside = g.players.filter(p => !p.out);
    const outside = g.players.filter(p => p.out);
    const figs = list => list.map(p => `<div class="col" style="align-items:center;gap:2px">${figureSvg(p.figure, p.upgrades, { size: 56 })}<small>${esc(p.name)}</small></div>`).join("");
    let top;
    if (g.step === "running") {
      top = `<div class="mine-big">${mineHtml(g)}</div><p class="center" style="font-size:1.3em">Trykk «Ta poengene» på mobilen før gruva raser!</p>`;
    } else if (g.crashed) {
      top = `<div class="mine-big crash">RAS! −500</div><p class="center" style="font-size:1.3em">Gruva raste etter ${g.crashSeconds} sekunder.</p>`;
    } else {
      top = `<div class="mine-big">Alle kom seg ut!</div><p class="center" style="font-size:1.3em">Gruva ville rast etter ${g.crashSeconds} sekunder.</p>`;
    }
    return `<div class="round-no center">Gruva</div>${top}
      <div class="teams">
        <div class="team ${g.step === "running" ? "active" : ""}"><h2>⛏️ I gruva</h2><div class="figs">${figs(inside) || `<span class="muted">Tom</span>`}</div></div>
        <div class="team"><h2>☀️ Ute</h2><div class="figs">${figs(outside) || `<span class="muted">Ingen ennå</span>`}</div></div>
      </div>`;
  }

  function roundBilde(g) {
    const img = g.image.src
      ? `<img src="${esc(g.image.src)}" alt="">`
      : `<span class="zoom-emoji">${g.image.emoji}</span>`;
    const done = g.step === "reveal" ? `data-done="1"` : "";
    const figs = g.players.map(p => `<div class="col zoom-player" style="align-items:center;gap:2px">
        ${figureSvg(p.figure, p.upgrades, { size: 46 })}<small>${esc(p.name)}</small>${p.solved ? `<span class="check">✓</span>` : ""}
      </div>`).join("");
    return `<div class="round-no center">Bildezoom · ${g.index} av ${g.total} ${g.step === "zoom" ? `· ${countdown(g.endsAt)} s` : ""}</div>
      <div class="zoom-frame">
        <div class="zoom-inner" data-zoom data-start="${g.startedAt}" data-dur="${g.zoomMs}" data-z="${g.startZoom}" ${done}
          style="transform-origin:${g.focus.x}% ${g.focus.y}%">${img}</div>
      </div>
      ${g.step === "reveal" ? `<div class="event" style="font-size:2em">Det var: ${esc(g.answer)}!</div>` : `<p class="center">Gjett på mobilen – jo tidligere, jo flere poeng!</p>`}
      <div class="row" style="justify-content:center;gap:14px">${figs}</div>`;
  }

  // ---------- Nye minispill ----------

  const SEQ_COLORS = ["#ff6347", "#00bfff", "#ffd700", "#ff69b4"];

  function guessFigs(players) {
    return `<div class="row" style="justify-content:center;gap:14px">${players.map(p => `<div class="col zoom-player" style="align-items:center;gap:2px">
        ${figureSvg(p.figure, p.upgrades, { size: 46 })}<small>${esc(p.name)}</small>${p.solved ? `<span class="check">✓</span>` : ""}
      </div>`).join("")}</div>`;
  }

  function outFigs(players, mark) {
    return `<div class="row" style="justify-content:center;gap:14px">${players.map(p => `<div class="col zoom-player ${p.out ? "seq-out" : ""}" style="align-items:center;gap:2px">
        ${figureSvg(p.figure, p.upgrades, { size: 46 })}<small>${esc(p.name)}</small>${mark(p)}
      </div>`).join("")}</div>`;
  }

  // Tegn ordet og Nynn sangen
  function roundGuessTurn(g) {
    const what = g.type === "tegn" ? "Tegn ordet" : "Nynn sangen";
    const verb = g.type === "tegn" ? "tegner" : "nynner";
    if (g.step === "skip") return title("For få spillere", what);
    const head = `<div class="round-no center">${what} · ${g.turn} av ${g.turns}${g.step !== "reveal" ? ` · ${countdown(g.endsAt)} s` : ""}</div>`;
    if (g.step === "ready") {
      return head + `<div class="hero"><div class="row" style="justify-content:center;gap:20px">${figureSvg(g.performer.figure, g.performer.upgrades, { size: 110 })}
        <h1 class="mid-title">${esc(g.performer.name)} ${verb}!</h1></div><p style="font-size:1.4em">Se på mobilen – du har fått ${g.type === "tegn" ? "et ord" : "en sang"}.</p></div>`;
    }
    let middle;
    if (g.type === "tegn") {
      const lines = (g.strokes || []).map(s => `<polyline points="${s.p.map(p => p.join(",")).join(" ")}" stroke="${esc(s.c)}" />`).join("");
      middle = `<svg class="tegn-board" viewBox="0 0 1000 1000">${lines}</svg>`;
    } else {
      middle = `<div class="hero"><div class="row" style="justify-content:center;gap:20px">${figureSvg(g.performer.figure, g.performer.upgrades, { size: 130 })}
        <div class="nynn-note">🎵</div></div><h1 class="mid-title">${esc(g.performer.name)} nynner …</h1></div>`;
    }
    const foot = g.step === "reveal"
      ? `<div class="event" style="font-size:2em">${g.type === "tegn" ? "Ordet" : "Sangen"} var: ${esc(g.answer)}!</div>`
      : `<p class="center">Skriv svaret på mobilen – først riktig får mest!</p>`;
    return head + middle + foot + guessFigs(g.players);
  }

  function roundSekvens(g) {
    const head = `<div class="round-no center">Husk sekvensen · runde ${g.level}</div>`;
    const figs = outFigs(g.players, p => p.winner ? `<span class="check">🏆</span>` : p.done ? `<span class="check">✓</span>` : p.out ? "❌" : "");
    const pads = SEQ_COLORS.map((c, i) => `<div class="seq-pad" data-seq-pad="${i}" style="--c:${c}"></div>`).join("");
    if (g.step === "show") {
      return head + `<h1 class="center mid-title">Følg med!</h1>
        <div class="seq-pads" data-seq="${attr(g.seq)}" data-seq-start="${g.showAt}" data-seq-step="${g.stepMs}">${pads}</div>${figs}`;
    }
    if (g.step === "input") {
      return head + `<h1 class="center mid-title">Gjenta på mobilen! ${countdown(g.endsAt)}</h1>
        <div class="seq-pads">${pads}</div>${figs}`;
    }
    const seq = `<div class="seq-row">${(g.seq || []).map(i => `<span class="seq-dot" style="background:${SEQ_COLORS[i]}"></span>`).join("")}</div>`;
    if (g.step === "result") {
      return head + `<div class="event">${g.failed.length ? `Ute: ${g.failed.map(esc).join(", ")}` : "Alle klarte det!"}</div>${seq}${figs}`;
    }
    return title(`Vinner: ${(g.winners || []).map(esc).join(", ")}!`, `Husk sekvensen · ${(g.seq || []).length} farger`) + seq + figs;
  }

  function roundGale(g) {
    const figs = outFigs(g.players, p => p.out ? "❌" : "");
    if (g.step === "ready") return title("Svar FEIL!", "Kun gale svar") + `<p class="center" style="font-size:1.4em">Første spørsmål kommer om ${countdown(g.endsAt)} s</p>${figs}`;
    if (g.step === "done") return title(`Vinner: ${(g.winners || []).map(esc).join(", ")}!`, "Kun gale svar") + figs;
    return `<div class="round-no center">Kun gale svar</div>
      <div class="row" style="justify-content:center;gap:24px">
        ${figureSvg(g.current.figure, g.current.upgrades, { size: 110 })}
        <div><div class="event" style="font-size:2.2em">${esc(g.current.name)}</div><div class="big-number">${countdown(g.endsAt)}</div></div>
      </div>
      <div class="quiz-q">${esc(g.question)}</div>
      <p class="center muted">Riktig svar (ikke lov å si): ${esc(g.answer)}</p>
      ${g.lastOut ? `<p class="center">${esc(g.lastOut)}</p>` : ""}${figs}`;
  }

  function roundCharades(g) {
    if (g.step === "skip") return title("For få spillere", "Charades");
    const head = `<div class="round-no center">Charades · ${g.turn} av ${g.turns}</div>`;
    const fig = g.performer ? figureSvg(g.performer.figure, g.performer.upgrades, { size: 120 }) : "";
    if (g.step === "ready") {
      return head + `<div class="hero"><div class="row" style="justify-content:center;gap:20px">${fig}<h1 class="mid-title">${esc(g.performer.name)} fremfører!</h1></div>
        <p style="font-size:1.4em">Ingen lyd – bare kroppen! Starter om ${countdown(g.endsAt)} s</p></div>`;
    }
    if (g.step === "play") {
      return head + `<div class="hero"><div class="row" style="justify-content:center;gap:24px">${fig}
          <div class="big-number" style="font-size:8rem">${countdown(g.endsAt)}</div></div>
        <h1 class="mid-title">Rop ut hva ${esc(g.performer.name)} fremfører!</h1>
        <p style="font-size:1.6em">Ord gjettet: <b>${g.words}</b></p>
        ${g.lastGuess ? `<p class="event">${esc(g.lastGuess)}</p>` : ""}</div>`;
    }
    const rows = g.results.map(r => [`<b>${esc(r.name)}</b>`, `${r.words} ord`]);
    return head + title(g.step === "done" ? "Ferdig!" : `Tiden er ute! ${g.words} ord`, "Charades") + resultTable(["Fremfører", "Ord"], rows);
  }

  // Rute-avsløring: bildet med ruter som tas bort én og én (se onFrame nederst)
  function roundRute(g) {
    const img = g.image.src ? `<img src="${esc(g.image.src)}" alt="">` : `<span class="zoom-emoji">${g.image.emoji}</span>`;
    const n = g.tileGrid;
    const rank = new Array(n * n);
    g.tileOrder.forEach((tile, i) => { rank[tile] = i; });
    const covers = rank.map(r => `<div class="rute-cover" data-rank="${r}"></div>`).join("");
    const done = g.step === "reveal" ? `data-done="1"` : "";
    return `<div class="round-no center">Rute-avsløring · ${g.index} av ${g.total} ${g.step === "zoom" ? `· ${countdown(g.endsAt)} s` : ""}</div>
      <div class="zoom-frame rute-frame">
        <div class="zoom-inner">${img}</div>
        <div class="rute-grid" style="--n:${n}" data-rute data-start="${g.startedAt}" data-dur="${g.zoomMs}" data-count="${n * n}" ${done}>${covers}</div>
      </div>
      ${g.step === "reveal" ? `<div class="event" style="font-size:2em">Det var: ${esc(g.answer)}!</div>` : `<p class="center">Gjett på mobilen – jo tidligere, jo flere poeng!</p>`}
      ${guessFigs(g.players)}`;
  }

  function roundLabyrint(g) {
    const bars = g.teams.map(t => `<div class="maze-team">
        <div class="maze-team-head"><span>${t.figures.map(p => figureSvg(p.figure, p.upgrades, { size: 34 })).join("")}</span>
          <b><span class="team-dot" style="--c:${t.color}"></span> Lag ${esc(t.colorName)}: ${t.names.map(esc).join(" + ")}</b>
          <span class="muted">${t.place ? `🏁 nr. ${t.place}` : `${t.bumps} kræsj`}${t.points !== null ? ` · +${t.points}` : ""}</span></div>
        <div class="maze-bar"><div style="width:${Math.round(t.progress * 100)}%;background:${t.color}"></div></div>
      </div>`).join("");
    const head = g.step === "ready"
      ? title("Kalibrer mobilen!", "Labyrint") + `<p class="center" style="font-size:1.3em">Navigatøren ser labyrinten, styreren vipper mobilen i blinde. Starter om ${countdown(g.endsAt)} s</p>`
      : `<div class="round-no center">Labyrint ${g.step === "play" ? `· ${countdown(g.endsAt)} s` : "– ferdig!"}</div>`;
    return head + `<div class="maze-teams">${bars}</div>${g.grid ? `<div class="maze-reveal">${GS.tileMazeSvg(g.grid, g.goal)}</div>` : ""}`;
  }

  function roundBalanse(g) {
    if (g.step === "ready") {
      return title("Kalibrer mobilen!", "Balanser ballen") + `<p class="center" style="font-size:1.3em">Slå på bevegelse, hold mobilen slik du vil og trykk «Kalibrer». Starter om ${countdown(g.endsAt)} s</p>`;
    }
    if (g.step === "done" && g.results) {
      const rows = g.results.map((r, i) => [`${i + 1}. <b>${esc(r.name)}</b>`, `${Math.round(r.share * 100)} %`, `+${r.points}`]);
      return title("Hvem holdt balansen?", "Balanser ballen") + resultTable(["Spiller", "Balanse", "Poeng"], rows);
    }
    const pos = v => 50 + v * 45;
    const balls = g.balls.map(b => `<div class="bal-ball" style="left:${pos(b.x)}%;top:${pos(b.y)}%">${figureSvg(b.figure, b.upgrades, { size: 40 })}<small>${esc(b.name)} · ${b.points}</small></div>`).join("");
    const scores = g.balls.slice().sort((a, b) => b.points - a.points)
      .map(b => `<div class="bal-score"><span>${esc(b.name)}</span><b>${b.points}</b></div>`).join("");
    return `<div class="round-no center">Balanser ballen · ${countdown(g.endsAt)} s</div>
      <div class="bal-layout">
        <div class="bal-arena"><div class="bal-dot" style="left:${pos(g.target.x)}%;top:${pos(g.target.y)}%"></div>${balls}</div>
        <div class="bal-scores"><h3>Poeng</h3>${scores}</div>
      </div>`;
  }

  // Laglisten med farger (Ball gjennom labyrint og Labyrint)
  function teamLegend(teams) {
    return `<div class="team-legend">${teams.map(t => `<div class="team-row" style="--c:${t.color}">
        <span class="team-dot"></span>
        <div class="team-info"><b>Lag ${esc(t.colorName)}</b><small>${t.names.map(esc).join(" + ")}</small></div>
        <span class="team-status">${t.place ? `🏁 nr. ${t.place}` : `${Math.round(t.progress * 100)} %`}${t.points !== null && t.points !== undefined ? ` · +${t.points}` : ""}</span>
      </div>`).join("")}</div>`;
  }

  function roundBokstav(g) {
    if (g.step === "skip") return title("For få spillere", "Bokstavspill");
    const teams = `<div class="bk-teams">${g.teams.map(t => `<div class="bk-team ${t.turn ? "turn" : ""}" style="--c:${t.color}">
        <span class="team-dot"></span>
        <div class="team-info"><b>Lag ${esc(t.name)}</b><small>${t.names.map(esc).join(", ")}</small></div>
        <span class="bk-wins">${t.wins}</span>
        ${t.turn ? `<span class="bk-turn">Velger rute · ${countdown(g.turnEndsAt)} s</span>` : ""}
      </div>`).join("")}</div>`;
    const board = `<div class="bk-board">${g.board.map(word => `<div class="bk-word">${word.map(ch =>
      `<span class="bk-tile ${ch ? "open" : ""}">${ch ? esc(ch) : ""}</span>`).join("")}</div>`).join("")}</div>`;
    const head = `<div class="round-no center">Bokstavspill · frase ${g.phraseNo} av ${g.phrases}${g.step === "play" ? ` · ${countdown(g.phraseEndsAt)} s igjen` : ""}</div>`;
    if (g.step === "done") {
      const best = Math.max(...g.teams.map(t => t.wins));
      const winners = g.teams.filter(t => t.wins === best && best > 0).map(t => `Lag ${t.name}`);
      return `<div class="hero"><div class="round-no">Bokstavspill er ferdig</div>${winners.length ? winnerBanner(winners) : `<h1 class="mid-title">Ingen vant</h1>`}</div>${teams}`;
    }
    let bottom = "";
    if (g.step === "reveal") {
      bottom = g.winner
        ? `<div class="center">${winnerBanner([`Lag ${g.winner.team}`])}<p style="font-size:1.3em">${esc(g.winner.solver)} skrev riktig frase · +${g.winner.points} poeng til hver på laget</p></div>`
        : `<p class="event center">Ingen gjettet frasen!</p>`;
    } else {
      bottom = `<p class="center" style="font-size:1.3em">Skriv hele frasen på mobilen når dere vet den!</p>${g.event ? `<p class="center muted">${esc(g.event)}</p>` : ""}`;
    }
    return head + teams + board + bottom;
  }

  function roundBallabyrint(g) {
    const balls = g.teams.map(t => ({ x: t.x, y: t.y, color: t.color }));
    const board = `<div class="bm-board">${GS.tileMazeSvg(g.grid, g.goal, balls)}</div>`;
    if (g.step === "ready") {
      return title("Kalibrer mobilen!", "Ball gjennom labyrint") +
        `<p class="center" style="font-size:1.2em">Alle lagene ruller gjennom samme labyrint. Én vipper sidelengs, én forover. Starter om ${countdown(g.endsAt)} s</p>
        <div class="bm-layout">${board}${teamLegend(g.teams)}</div>`;
    }
    return `<div class="round-no center">Ball gjennom labyrint ${g.step === "play" ? `· ${countdown(g.endsAt)} s` : "– ferdig!"}</div>
      <div class="bm-layout">${board}${teamLegend(g.teams)}</div>`;
  }

  function roundBombe(g) {
    if (g.step === "skip") return title("For få spillere", "Tikkende bombe");
    const list = g.players.slice().sort((a, b) => (b.total + b.round) - (a.total + a.round)).map(p => `
      <div class="bomb-row ${p.holder && g.step === "play" ? "holder" : ""} ${p.exploded && g.step === "boom" ? "exploded" : ""}">
        ${figureSvg(p.figure, p.upgrades, { size: 34 })}<span class="grow">${esc(p.name)}</span>
        <span class="muted">${p.total}</span><b>+${p.round}</b>
      </div>`).join("");
    const head = `<div class="round-no center">Tikkende bombe · runde ${g.roundNo} av ${g.rounds}</div>`;
    if (g.step === "done") {
      const rows = g.players.slice().sort((a, b) => b.total - a.total).map(p => [`<b>${esc(p.name)}</b>`, `${p.total}`]);
      return title("Ferdig!", "Tikkende bombe") + resultTable(["Spiller", "Poeng"], rows);
    }
    let middle;
    if (g.step === "ready") {
      middle = `<div class="hero">${GS.bombSvg(0)}<h1 class="mid-title">${esc(g.holder.name)} starter med bomben</h1>
        <p style="font-size:1.3em">Starter om ${countdown(g.endsAt)} s</p></div>`;
    } else if (g.step === "boom") {
      middle = `<div class="hero">${GS.bombSvg(1, { boom: true })}<h1 class="mid-title boom-title">BOOM! Den sprengte hos ${esc(g.holder.name)}</h1>
        <p style="font-size:1.3em">${esc(g.holder.name)} mistet ${g.lostPoints} poeng fra denne runden.</p></div>`;
    } else {
      middle = `<div class="hero"><div class="bomb-holder">${figureSvg(g.holder.figure, g.holder.upgrades, { size: 120 })}${GS.bombSvg(g.heat)}</div>
        <h1 class="mid-title">${esc(g.holder.name)} har bomben!</h1></div>`;
    }
    return head + `<div class="bomb-layout"><div>${middle}</div><div class="bomb-list"><h3>Poeng (totalt · denne runden)</h3>${list}</div></div>`;
  }

  function roundRodtlys(g) {
    const watcher = { covered: "🙈", peek: "🫣", looking: "👀" }[g.watcher];
    const banner = g.step !== "play" ? "" : g.watcher === "looking"
      ? `<div class="rl-banner red">RØDT LYS – stå stille!</div>`
      : `<div class="rl-banner green">GRØNT LYS – gå!</div>`;
    if (g.step === "done" && g.results) {
      const rows = g.results.map((r, i) => [`${i + 1}. <b>${esc(r.name)}</b>`, r.place ? `🏁 nr. ${r.place}` : `${Math.round(r.pos)} %`, `${r.caught} ganger tatt`, `+${r.points}`]);
      return title("Hvem kom først?", "Rødt lys") + resultTable(["Spiller", "Mål", "Tatt", "Poeng"], rows);
    }
    const lanes = g.runners.map(r => `<div class="rl-lane ${r.justCaught ? "caught" : ""}">
        <span class="rl-name">${esc(r.name)}</span>
        <div class="rl-track"><div class="rl-runner ${r.walking ? "walking" : ""}" style="left:${r.pos}%">${figureSvg(r.figure, r.upgrades, { size: 40 })}</div>
          ${r.place ? `<span class="rl-place">🏁 ${r.place}</span>` : ""}</div>
      </div>`).join("");
    const head = g.step === "ready"
      ? title("Gjør dere klare!", "Rødt lys") + `<p class="center" style="font-size:1.2em">Hold inne knappen på mobilen for å gå. Starter om ${countdown(g.endsAt)} s</p>`
      : `<div class="round-no center">Rødt lys · ${countdown(g.endsAt)} s</div>`;
    return head + `<div class="rl-field ${g.watcher}">${banner}
        <div class="rl-lanes">${lanes}</div>
        <div class="rl-watcher"><div class="rl-face">${watcher}</div><div class="rl-finish">MÅL</div></div>
      </div>
      ${g.lastCaught ? `<p class="event">Tatt: ${g.lastCaught.map(esc).join(", ")} – tilbake til start!</p>` : ""}`;
  }

  let lastPlayId = null;
  function roundLyd(g) {
    if (g.step === "skip") return title("Ingen lydfiler", "Gjett dyrelyden");
    // Spill av lyden når en ny lyd starter (eller hosten trykker «Spill av igjen»)
    if (g.step === "listen" && g.src && g.playId !== lastPlayId) {
      lastPlayId = g.playId;
      new Audio(g.src).play().catch(() => flashInfo("Nettleseren stoppet lyden. Trykk «Spill av igjen»."));
    }
    return `<div class="round-no center">Gjett dyrelyden · ${g.index} av ${g.total} · ${"★".repeat(g.level || 1)} ${g.step === "listen" ? `· ${countdown(g.endsAt)} s` : ""}</div>
      <div class="hero"><div class="lyd-icon">${g.step === "listen" ? "🔊" : "🐾"}</div></div>
      ${g.step === "reveal" ? `<div class="event" style="font-size:2em">Det var: ${esc(g.answer)}!</div>` : `<p class="center" style="font-size:1.4em">Hvilket dyr er det? Skriv svaret på mobilen!</p>`}
      ${guessFigs(g.players)}`;
  }

  // Animasjoner som følger spillklokka: sekvensen som lyser og rutene som avsløres
  GS.onFrame(t => {
    document.querySelectorAll("[data-seq]").forEach(el => {
      const seq = JSON.parse(el.dataset.seq);
      const step = Number(el.dataset.seqStep);
      const since = t - Number(el.dataset.seqStart);
      const k = Math.floor(since / step);
      const active = since >= 0 && k < seq.length && (since % step) / step < 0.75 ? seq[k] : -1;
      el.querySelectorAll("[data-seq-pad]").forEach(pad => pad.classList.toggle("lit", Number(pad.dataset.seqPad) === active));
    });
    document.querySelectorAll("[data-rute]").forEach(el => {
      const count = Number(el.dataset.count);
      const p = el.dataset.done ? 1 : Math.min(1, Math.max(0, (t - Number(el.dataset.start)) / Number(el.dataset.dur)));
      const shown = Math.floor(p * count);
      el.querySelectorAll("[data-rank]").forEach(c => c.classList.toggle("open", Number(c.dataset.rank) < shown));
    });
  });

  window.addEventListener("resize", () => view && drawBoard());
})();
