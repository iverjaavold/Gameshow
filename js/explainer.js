/*
  Animert forklaring med stemme for spillene (vises i i-boksen i spillvelgeren).
  Hver forklaring er en liten rekke scener: en tekst som leses høyt (nettleserens
  innebygde talesyntese, norsk stemme hvis den finnes) og en enkel CSS-animasjon.
  Alle spillene (minispill og store) har forklaringer. Nye spill legges til i SCRIPTS nederst.
*/
(function () {
  // GS kommer fra common.js (global const).

  // ---------- Byggeklosser til scenene ----------

  const FIGS = [
    { color: "#ffd700", body: "rund", eyes: "glad", hat: "caps", extra: "ingen" },
    { color: "#ff6347", body: "firkant", eyes: "kul", hat: "ingen", extra: "fluesmekk" },
    { color: "#00bfff", body: "blob", eyes: "blunk", hat: "partyhatt", extra: "ingen" },
    { color: "#2ee6a0", body: "egg", eyes: "tunge", hat: "lue", extra: "rosekinn" },
    { color: "#ff69b4", body: "hjerte", eyes: "forelsket", hat: "sløyfe", extra: "ingen" },
    { color: "#c79bff", body: "spøkelse", eyes: "overrasket", hat: "glorie", extra: "ingen" }
  ];

  // Små hjelpere som lager HTML. a = animasjonsklasser, d = forsinkelse i sekunder, s = ekstra stil.
  const st = (d, s) => `style="${d ? `--d:${d}s;` : ""}${s || ""}"`;
  const fig = (i, a = "", d = 0, s = "") => `<div class="ex-fig ${a}" ${st(d, s)}>${GS.figureSvg(FIGS[i % FIGS.length], {}, { size: 80 })}</div>`;
  const emo = (e, a = "", d = 0, s = "") => `<div class="ex-emo ${a}" ${st(d, s)}>${e}</div>`;
  const big = (e, a = "", d = 0, s = "") => `<div class="ex-big ${a}" ${st(d, s)}>${e}</div>`;
  const txt = (t, a = "", d = 0, s = "") => `<div class="ex-txt ${a}" ${st(d, s)}>${t}</div>`;
  const pts = (t, a = "a-pop", d = 0) => `<div class="ex-pts ${String(t).startsWith("−") ? "neg" : ""} ${a}" ${st(d)}>${t}</div>`;
  const bub = (t, a = "a-pop", d = 0, s = "") => `<div class="ex-bubble ${a}" ${st(d, s)}>${t}</div>`;
  const btn = (t, color = "#2ee6a0", a = "", d = 0) => `<div class="ex-btn ${a}" ${st(d, `--btn:${color}`)}>${t}</div>`;
  const phone = (inner, a = "", d = 0, s = "") => `<div class="ex-phone ${a}" ${st(d, s)}><div class="ex-screen">${inner}</div></div>`;
  const tv = (inner, a = "", d = 0, s = "") => `<div class="ex-tv ${a}" ${st(d, s)}><div class="ex-screen">${inner}</div></div>`;
  const row = (...items) => `<div class="ex-row">${items.join("")}</div>`;
  const col = (...items) => `<div class="ex-col">${items.join("")}</div>`;
  // Figur med noe over hodet (snakkeboble, dyr osv.)
  const figWith = (i, above, a = "", d = 0) => col(above, fig(i, a, d));
  const lights = (n, cls, step = .6, start = 0) => `<div class="ex-lights">${Array.from({ length: n }, (_, k) => `<span class="${cls}" ${st(start + k * step)}></span>`).join("")}</div>`;

  // Fire fargeknapper som lyser i en bestemt rekkefølge
  function pads(order, start = 0, step = .7) {
    const colors = ["#ff6347", "#2ee6a0", "#00bfff", "#ffd700"];
    return `<div class="ex-pads">${colors.map((c, i) => {
      const flashes = order.map((p, k) => p === i ? start + k * step : null).filter(x => x !== null);
      return `<span style="--c:${c}">${flashes.map(d => `<i class="a-flash" ${st(d)}></i>`).join("")}</span>`;
    }).join("")}</div>`;
  }

  const mazeSvg = `<svg class="ex-maze" viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="6" fill="none" stroke="#c79bff" stroke-width="5"/>
    <path d="M28 4 V70 M52 30 V96 M76 4 V70" stroke="#c79bff" stroke-width="5" stroke-linecap="round"/>
    <text x="88" y="90" font-size="14" text-anchor="middle">🏁</text>
    <circle r="6" fill="#ffd700"><animateMotion dur="5s" repeatCount="indefinite" path="M16 14 V84 H40 V18 H64 V84 H88"/></circle></svg>`;

  // ---------- Forklaringene (minispillene) ----------

  const SCRIPTS = {
    dyr: { emoji: "🦁", scenes: [
      { say: "Alle skriver et dyr i hemmelighet på mobilen.",
        html: row(col(phone(emo("🐘", "a-pop", .5)), fig(0)), col(phone(emo("🐧", "a-pop", 1.1)), fig(1)), col(phone(emo("🦒", "a-pop", 1.7)), fig(2))) },
      { say: "Så legger appen til ett ekstra dyr som ingen har skrevet.",
        html: tv(row(emo("🐘", "a-pop"), emo("🐧", "a-pop", .3), emo("🦒", "a-pop", .6), emo("🦘", "a-pop a-glow", 1.4))) },
      { say: "Koble hvert dyr til riktig spiller. Ett dyr blir til overs!",
        html: row(figWith(0, emo("🐘", "a-in-down", .3)), figWith(1, emo("🐧", "a-in-down", .9)), figWith(2, emo("🦒", "a-in-down", 1.5)), emo("🦘", "a-shake", 2.2)) },
      { say: "Du får hundre poeng for hver riktige kobling.",
        html: row(pts("+100", "a-pop", .2), pts("+100", "a-pop", .6), pts("+100", "a-pop", 1)) }
    ] },
    tretti: { emoji: "⏱️", scenes: [
      { say: "Trykk start på mobilen når du er klar. Da starter din egen tid, men ingen klokke vises.",
        html: row(phone(btn("START", "#2ee6a0", "a-pulse")), big("⏱️", "a-pop", 1.2), big("❓", "a-pop", 2)) },
      { say: "Tell i hodet, og trykk stopp når du tror det har gått nøyaktig tretti sekunder.",
        html: row(figWith(3, bub("… 28, 29, 30!", "a-pop", .4)), phone(btn("STOPP", "#ff6347", "a-press", 2.4))) },
      { say: "Du mister femti poeng for hvert sekund du bommer med.",
        html: row(txt("31,5 s", "a-pop"), pts("−75", "a-pop", 1)) }
    ] },
    tenk: { emoji: "🧠", scenes: [
      { say: "En kategori vises på skjermen, for eksempel: en frukt.",
        html: tv(col(txt("En frukt", "a-pop"), emo("🍎🍌🍇", "a-pop", .6))) },
      { say: "Skriv det du tror flest andre kommer til å skrive.",
        html: row(figWith(0, bub("🍌", "a-pop", .3)), figWith(1, bub("🍌", "a-pop", .8)), figWith(2, bub("🍎", "a-pop", 1.3)), figWith(3, bub("🍌", "a-pop", 1.8))) },
      { say: "Du får hundre poeng for hver annen spiller som skrev det samme som deg.",
        html: row(figWith(0, pts("+200", "a-pop", .3)), figWith(1, pts("+200", "a-pop", .5)), figWith(2, pts("0", "a-pop", .7)), figWith(3, pts("+200", "a-pop", .9))) }
    ] },
    auksjon: { emoji: "🎁", scenes: [
      { say: "En hemmelig pakke er til salgs. Den inneholder mellom hundre og femten hundre poeng.",
        html: row(big("🎁", "a-shake"), txt("100 – 1500 ?", "a-pop", .8)) },
      { say: "Alle byr i hemmelighet på mobilen.",
        html: row(col(phone(txt("200", "a-pop a-secret", .3)), fig(0)), col(phone(txt("450", "a-pop a-secret", .9)), fig(1)), col(phone(txt("300", "a-pop a-secret", 1.5)), fig(2))) },
      { say: "Den som byr mest, betaler budet sitt og får pakken.",
        html: row(figWith(1, big("🎁", "a-bounce")), col(pts("−450", "a-pop", .6), pts("+900", "a-pop", 1.6))) },
      { say: "Men pass deg: byr du mer enn pakken er verdt, taper du poeng!",
        html: row(big("🎁", "a-pop"), txt("+150", "a-pop", .5), pts("−450", "a-pop", 1)) }
    ] },
    tegn: { emoji: "✏️", scenes: [
      { say: "Én om gangen får et hemmelig ord på mobilen, og tegner det med fingeren.",
        html: row(phone(col(txt("SOL", "a-pop"), `<svg class="ex-draw" viewBox="0 0 100 100"><circle class="a-draw" cx="50" cy="50" r="18"/><path class="a-draw" style="--d:1.2s" d="M50 10 V24 M50 76 V90 M10 50 H24 M76 50 H90 M22 22 L32 32 M68 68 L78 78 M78 22 L68 32 M22 78 L32 68"/></svg>`)), fig(4)) },
      { say: "Tegningen vises på hovedskjermen. Alle andre skriver hva de tror det er.",
        html: row(tv(`<svg class="ex-draw" viewBox="0 0 100 100"><circle cx="50" cy="50" r="18"/><path d="M50 10 V24 M50 76 V90 M10 50 H24 M76 50 H90 M22 22 L32 32 M68 68 L78 78 M78 22 L68 32 M22 78 L32 68"/></svg>`), col(bub("Ball?", "a-pop", .5), bub("Sol!", "a-pop", 1.3))) },
      { say: "Først med riktig svar får mest. Tegneren får poeng for hver som gjetter riktig, så tegn tydelig!",
        html: row(figWith(0, pts("+300", "a-pop", .3)), figWith(1, pts("+200", "a-pop", .7)), figWith(4, pts("+200", "a-pop", 1.1))) },
      { say: "Ingen bokstaver eller tall i tegningen!",
        html: row(txt("ABC 123", "a-pop ex-crossed"), big("🚫", "a-pop", .6)) }
    ] },
    nynn: { emoji: "🎵", scenes: [
      { say: "Én om gangen får en sang på mobilen, og nynner den. Uten ord!",
        html: row(phone(txt("🎵 Hemmelig sang", "a-pop")), col(`<div class="ex-notes">${["♪", "♫", "♪", "♬"].map((n, i) => `<span class="a-note" ${st(i * .45)}>${n}</span>`).join("")}</div>`, fig(2))) },
      { say: "Alle andre skriver hvilken sang de tror det er.",
        html: row(col(phone(txt("Bæ bæ lille…", "a-type", .3)), fig(0)), col(phone(txt("Hurra for…", "a-type", .9)), fig(3))) },
      { say: "Først med riktig svar får mest. Nynneren får poeng for hver som gjetter riktig.",
        html: row(figWith(0, pts("+300", "a-pop", .3)), figWith(2, pts("+100", "a-pop", .8))) }
    ] },
    sekvens: { emoji: "🌈", scenes: [
      { say: "Skjermen viser en rekke med farger. Følg godt med!",
        html: tv(pads([0, 2, 1, 3], .4)) },
      { say: "Trykk de samme fargene i samme rekkefølge på mobilen.",
        html: row(phone(pads([0, 2, 1, 3], .3, .6)), fig(1, "a-bounce")) },
      { say: "Sekvensen blir én lengre hver runde. Bommer du, er du ute. Siste spiller igjen vinner!",
        html: row(fig(0, "a-out", 1), fig(2, "a-out", 2), figWith(3, emo("👑", "a-in-down", 2.8))) }
    ] },
    gale: { emoji: "🙃", scenes: [
      { say: "Etter tur får dere et enkelt spørsmål på skjermen. For eksempel: Hvilken farge har gresset?",
        html: tv(txt("Hvilken farge har gresset? 🌱", "a-pop")) },
      { say: "Si et galt svar høyt, som lilla, og trykk på knappen på mobilen med en gang.",
        html: row(figWith(0, bub("Lilla!", "a-pop", .4)), phone(btn("Ferdig", "#2ee6a0", "a-press", 1.6))) },
      { say: "Sier du det riktige svaret, eller bruker mer enn fem sekunder, er du ute.",
        html: row(figWith(1, bub("Grønn…", "a-pop", .2)), big("❌", "a-pop a-shake", 1.2), txt("5 s", "a-pop", 1.8)) },
      { say: "Hosten er dommer. Siste spiller igjen vinner.",
        html: row(fig(1, "a-out", .3), figWith(0, emo("👑", "a-in-down", 1))) }
    ] },
    charades: { emoji: "🎭", scenes: [
      { say: "Én om gangen får ord på mobilen, og fremfører dem uten lyd. Bare med kroppen.",
        html: row(phone(txt("ELEFANT 🐘", "a-pop")), fig(5, "a-wiggle"), big("🤫", "a-pop", 1)) },
      { say: "Alle andre roper ut hva de tror det er.",
        html: row(figWith(0, bub("Hund?", "a-pop", .3)), fig(5, "a-wiggle"), figWith(1, bub("Elefant!", "a-pop", 1.3))) },
      { say: "Fremføreren trykker gjettet, og velger hvem som klarte det. Begge får poeng.",
        html: row(phone(btn("Gjettet!", "#2ee6a0", "a-press", .4)), figWith(5, pts("+100", "a-pop", 1.2)), figWith(1, pts("+100", "a-pop", 1.4))) },
      { say: "Ta så mange ord du rekker på ett minutt. Du kan passe to ganger.",
        html: row(big("⏳", "a-tilt"), txt("60 s", "a-pop", .4), btn("Pass ×2", "#ffd700", "a-pop", 1)) }
    ] },
    rute: { emoji: "🧩", scenes: [
      { say: "Et skjult bilde avsløres én liten rute om gangen.",
        html: tv(`<div class="ex-tiles"><span class="ex-under">🐶</span>${[5, 10, 0, 15, 6, 9, 3, 12, 1, 14, 7, 8, 2, 13, 4, 11].map((o, i) => `<i class="a-fade-out" ${st(.3 + o * .3)}></i>`).join("")}</div>`) },
      { say: "Skriv hva du tror det er. Du kan gjette flere ganger.",
        html: row(phone(col(txt("katt", "a-type a-wrong", .2), txt("hund", "a-type", 1.6))), fig(0)) },
      { say: "Jo tidligere du gjetter riktig, jo flere poeng. Feil svar gir fem sekunders pause.",
        html: row(pts("+300", "a-pop", .2), pts("+200", "a-pop", .6), pts("+100", "a-pop", 1), txt("⏸ 5 s", "a-pop", 1.8)) }
    ] },
    bilde: { emoji: "🔍", scenes: [
      { say: "Et bilde starter ekstremt zoomet inn, og zoomer sakte ut.",
        html: tv(`<div class="ex-zoombox"><span class="a-zoomout">🦒</span></div>`) },
      { say: "Skriv hva du tror det er. Du kan gjette flere ganger.",
        html: row(phone(col(txt("tiger", "a-type a-wrong", .2), txt("sjiraff", "a-type", 1.6))), fig(2)) },
      { say: "Jo tidligere du gjetter riktig, jo flere poeng. Feil svar gir fem sekunders pause.",
        html: row(pts("+300", "a-pop", .2), pts("+200", "a-pop", .6), pts("+100", "a-pop", 1), txt("⏸ 5 s", "a-pop", 1.8)) }
    ] },
    labyrint: { emoji: "🌀", scenes: [
      { say: "Dere er to og to. Navigatøren ser labyrinten og ballen på mobilen.",
        html: row(col(phone(mazeSvg), fig(0)), col(phone(big("❓", "a-pulse"), "", 0, "filter:brightness(.6)"), fig(1))) },
      { say: "Styreren ser ingenting, men vipper mobilen for å rulle ballen.",
        html: row(col(phone(big("🙈")), fig(1)), big("↔️", "a-pop", .6), phone(mazeSvg, "a-tilt")) },
      { say: "Snakk sammen! Ballen bremser nær veggene, så ta det rolig.",
        html: row(figWith(0, bub("Litt til venstre!", "a-pop", .3)), figWith(1, bub("Sånn?", "a-pop", 1.4))) },
      { say: "Skjermen viser hvor langt hvert lag har kommet. Først i mål får mest.",
        html: row(big("🏁", "a-bounce"), pts("+300", "a-pop", .6)) }
    ] },
    balanse: { emoji: "⚖️", scenes: [
      { say: "Hold mobilen flatt, og vipp den for å styre ballen.",
        html: row(phone(`<div class="ex-target"><b class="a-orbit"></b></div>`, "a-tilt"), fig(3)) },
      { say: "Hold ballen så nær senteret som mulig, i ett minutt.",
        html: row(phone(`<div class="ex-target"><b class="a-orbit-small"></b></div>`), txt("60 s", "a-pop", .6)) },
      { say: "Senteret flytter seg noen ganger underveis. Jag det!",
        html: row(phone(`<div class="ex-target a-move"><b></b></div>`), big("🏃", "a-bounce", .4)) },
      { say: "På iPhone trykker du slå på bevegelse først.",
        html: phone(btn("Slå på bevegelse", "#00bfff", "a-pulse")) }
    ] },
    ballabyrint: { emoji: "🎱", scenes: [
      { say: "Dere er to og to, med én ball i en labyrint på hovedskjermen.",
        html: tv(mazeSvg) },
      { say: "Den ene vipper mobilen til venstre og høyre. Den andre vipper forover og bakover.",
        html: row(col(phone(big("↔️"), "a-tilt"), fig(0)), col(phone(big("↕️"), "a-tilt-x"), fig(4))) },
      { say: "Ballen bremser nær veggene. Ta det rolig og samarbeid. Først i mål får mest!",
        html: row(figWith(0, bub("Nå du!", "a-pop", .3)), big("🏁", "a-bounce", .8), figWith(4, bub("Ok!", "a-pop", 1.2))) }
    ] },
    lyd: { emoji: "🔊", scenes: [
      { say: "Skjermen spiller av en dyrelyd. Skru opp lyden!",
        html: tv(row(big("🔊", "a-pulse"), `<div class="ex-notes">${["))", ")))", "))))"].map((n, i) => `<span class="a-note" ${st(i * .4)}>${n}</span>`).join("")}</div>`)) },
      { say: "Skriv hvilket dyr det er på mobilen. Du kan gjette flere ganger.",
        html: row(phone(col(txt("hest", "a-type a-wrong", .2), txt("ku 🐄", "a-type", 1.6))), fig(3)) },
      { say: "Det er fem lyder. Den første er lett, så blir de vanskeligere. Først med riktig svar får mest.",
        html: row(lights(5, "ex-dot a-pop", .35), pts("+300", "a-pop", 2)) }
    ] },
    bombe: { emoji: "💣", scenes: [
      { say: "Den som har bomben, tjener poeng. Jo lenger du holder den, jo raskere går det.",
        html: row(figWith(0, big("💣", "a-float")), col(pts("+10", "a-pop", .3), pts("+30", "a-pop", 1), pts("+60", "a-pop", 1.7))) },
      { say: "Send bomben videre til hvem du vil, på mobilen.",
        html: `<div class="ex-throw">${row(fig(0), fig(1), fig(2))}<span class="ex-flying a-throw">💣</span></div>` },
      { say: "Bomben blir rødere og rister mer. Men ingen vet nøyaktig når den sprenger!",
        html: big("💣", "a-redden") },
      { say: "Sprenger den hos deg, mister du poengene dine fra den runden. Det blir tre runder.",
        html: row(figWith(2, big("💥", "a-pop", .2)), pts("−120", "a-pop", 1), txt("× 3 runder", "a-pop", 1.6)) }
    ] },
    rodtlys: { emoji: "🚦", scenes: [
      { say: "Hold inne knappen på mobilen for å gå mot målstreken.",
        html: `<div class="ex-track">${fig(0, "a-walk", 0, "--x:58cqw")}${fig(3, "a-walk", .3, "--x:40cqw")}<span class="ex-finish">🏁</span></div>` },
      { say: "Vakten holder seg for øynene. Når den snur seg og ser: slipp knappen!",
        html: row(`<div class="ex-guard">${big("🙈", "a-guard-hide")}${big("👀", "a-guard-see")}</div>`, phone(btn("GÅ", "#2ee6a0", "a-release", 1.6))) },
      { say: "Går du mens vakten ser, blir du sendt tilbake til start.",
        html: `<div class="ex-track">${fig(1, "a-back", .6, "--x:55cqw")}<span class="ex-finish">👀</span></div>` },
      { say: "Pass deg, vakten later av og til som den skal se. Se på skjermen, ikke på mobilen!",
        html: row(big("📺", "a-bounce"), txt("ikke", "a-pop", .5), big("📱", "a-pop", .8, "opacity:.5")) }
    ] },
    mafia: { emoji: "😉", scenes: [
      { say: "Se på mobilen i hemmelighet. Én av dere er mafia.",
        html: row(phone(txt("Borger 🙂", "a-pop", .3)), phone(txt("MAFIA 🕶️", "a-pop a-glow", .9)), phone(txt("Borger 🙂", "a-pop", 1.5))) },
      { say: "Mafiaen dreper ved å blunke til noen, uten at andre ser det.",
        html: row(figWith(2, emo("😉", "a-pop", .4)), emo("➡️", "a-pop", 1), fig(0, "", 0)) },
      { say: "Blir du blunket til: vent litt, dø dramatisk, og trykk jeg ble drept.",
        html: row(fig(0, "a-die", .6), phone(btn("Jeg ble drept", "#ff6347", "a-press", 1.8))) },
      { say: "Tror du at du vet hvem det er? Anklag! Men feil anklage, og du er ute.",
        html: row(fig(3), emo("👉", "a-pop a-poke", .4), fig(2, "a-shake", 1)) },
      { say: "Borgerne vinner hvis mafiaen blir tatt. Mafiaen vinner hvis tiden går ut.",
        html: row(col(emo("🙂🙂🙂", "a-pop", .2), txt("Borgerne", "a-pop", .2)), txt("eller", "a-pop", .8), col(emo("🕶️", "a-pop", 1.3), txt("Mafiaen", "a-pop", 1.3))) }
    ] },
    bokstav: { emoji: "🔤", scenes: [
      { say: "Dere deles i to lag.",
        html: row(`<div class="ex-team" style="--c:#ff6347">${fig(0, "a-pop")}${fig(1, "a-pop", .2)}</div>`, `<div class="ex-team" style="--c:#00bfff">${fig(2, "a-pop", .5)}${fig(3, "a-pop", .7)}</div>`) },
      { say: "En kjent frase eller et ordtak står på hovedskjermen som hvite ruter.",
        html: tv(`<div class="ex-word">${"BORTE BRA".split("").map((c, i) => c === " " ? "<i class=\"sp\"></i>" : `<b class="a-pop" ${st(i * .12)}></b>`).join("")}</div>`) },
      { say: "Lagene bytter på å åpne én rute om gangen på mobilen.",
        html: tv(`<div class="ex-word">${"BORTE BRA".split("").map((c, i) => c === " " ? "<i class=\"sp\"></i>" : `<b class="${[0, 4, 7].includes(i) ? "a-open" : ""}" ${st(.4 + [0, 4, 7].indexOf(i) * .8)} data-c="${c}"></b>`).join("")}</div>`) },
      { say: "Alle kan når som helst skrive hele frasen. Første lag med riktig frase vinner, og jo færre åpne ruter, jo flere poeng.",
        html: row(phone(txt("Borte bra…", "a-type", .3)), pts("+400", "a-pop", 1.6)) }
    ] },
    reaksjon: { emoji: "🏎️", scenes: [
      { say: "Fem røde lys tennes, ett og ett.",
        html: lights(5, "ex-lamp a-lamp-on", .6, .3) },
      { say: "Når alle lysene slukker, trykker du så fort du kan!",
        html: row(lights(5, "ex-lamp a-lamp-off", 0, .8), phone(btn("TRYKK!", "#2ee6a0", "a-press", 1.1)), txt("0,23 s", "a-pop", 1.5)) },
      { say: "Tyvstart gir minus hundre poeng! De tre raskeste får poeng.",
        html: row(pts("−100", "a-pop a-shake", .2), `<div class="ex-podium">${figWith(1, "<b>2</b>", "a-pop", .8)}${figWith(0, "<b>1</b>", "a-pop", 1.1)}${figWith(2, "<b>3</b>", "a-pop", .5)}</div>`) }
    ] },
    estimat: { emoji: "🔢", scenes: [
      { say: "Et spørsmål med et tall som svar vises på skjermen.",
        html: tv(txt("Hvor høyt er Eiffeltårnet? 🗼", "a-pop")) },
      { say: "Skriv inn tallet du tror på mobilen.",
        html: row(col(phone(txt("250 m", "a-type", .2)), fig(0)), col(phone(txt("320 m", "a-type", .7)), fig(1)), col(phone(txt("500 m", "a-type", 1.2)), fig(2))) },
      { say: "Nærmest fasiten får tre hundre poeng, nest nærmest to hundre, og den tredje får hundre.",
        html: row(txt("330 m ✅", "a-pop"), figWith(1, pts("+300", "a-pop", .6)), figWith(0, pts("+200", "a-pop", 1)), figWith(2, pts("+100", "a-pop", 1.4))) }
    ] },
    gruva: { emoji: "⛏️", scenes: [
      { say: "Poengverdien stiger hele tiden.",
        html: row(big("⛏️", "a-tilt"), `<div class="ex-ticker">${[50, 120, 250, 400, 600].map((n, i) => `<span class="a-tick" ${st(i * .7)}>${n}</span>`).join("")}</div>`) },
      { say: "Trykk ta poengene når du vil, og få verdien akkurat da.",
        html: row(phone(btn("Ta poengene", "#ffd700", "a-press", .8)), pts("+250", "a-pop", 1.4)) },
      { say: "Men når som helst kan gruva rase. Er du fortsatt inne, får du minus fem hundre!",
        html: row(`<div class="ex-cave">${big("⛏️", "a-shake")}${["🪨", "🪨", "🪨"].map((r, i) => `<span class="a-fall" ${st(.5 + i * .3, `left:${20 + i * 30}%`)}>${r}</span>`).join("")}</div>`, pts("−500", "a-pop", 1.6)) }
    ] },

    // ---------- De store spillene ----------

    r1: { emoji: "🏦", scenes: [
      { say: "Dere er to og to, og skal bryte dere inn i et hvelv med fem nivåer.",
        html: row(figWith(0, "", "a-pop"), figWith(1, "", "a-pop", .2), big("🏦", "a-pop", .6), lights(5, "ex-dot a-pop", .3, 1)) },
      { say: "Hver spiller får fire terninger som bare vises på egen mobil.",
        html: row(col(phone(emo("🎲🎲<br>🎲🎲", "a-pop", .4)), fig(0)), col(phone(emo("🎲🎲<br>🎲🎲", "a-pop", 1)), fig(1))) },
      { say: "Snakk om strategi før kastet. Men etter kastet er det forbudt å snakke!",
        html: row(figWith(0, bub("Vi tar låsen!", "a-pop", .2)), big("🤐", "a-pop", 1.4), figWith(1, bub("🤫", "a-pop", 1.8))) },
      { say: "Legg én terning om gangen på balanse, kode eller lås. Eller på fokus, for å få en pluss eller minus én-polett.",
        html: row(btn("Balanse", "#00bfff", "a-pop", .2), btn("Kode", "#ffd700", "a-pop", .5), btn("Lås", "#2ee6a0", "a-pop", .8), btn("Fokus ±1", "#ff69b4", "a-pop", 1.1)) },
      { say: "Feil gir alarm. Tre alarmer, og hvelvet stenger.",
        html: row(big("🚨", "a-pop a-shake", .2), lights(3, "ex-lamp a-lamp-on", .5, .8), big("🔒", "a-pop", 2.4)) }
    ] },
    r2: { emoji: "👑", scenes: [
      { say: "Alle svarer på det samme spørsmålet samtidig, på mobilen.",
        html: row(tv(txt("Hva er hovedstaden i Italia?", "a-pop")), col(phone(btn("Roma", "#00bfff", "a-press", .9)), fig(2))) },
      { say: "Den som er raskest med riktig svar, blir konge og får kronen.",
        html: row(fig(0), figWith(2, emo("👑", "a-in-down", .5)), fig(3)) },
      { say: "Kongen får bonuspoeng for hvert spørsmål tronen holdes.",
        html: row(figWith(2, emo("👑")), col(pts("+50", "a-pop", .3), pts("+50", "a-pop", 1), pts("+50", "a-pop", 1.7))) },
      { say: "Svar raskere og riktig for å velte kongen!",
        html: row(figWith(2, emo("👑", "a-fall-off", .6)), emo("➡️", "a-pop", 1), figWith(0, emo("👑", "a-in-down", 1.4))) }
    ] },
    r3: { emoji: "📐", scenes: [
      { say: "Dere er to og to. Én forklarer, og én bygger.",
        html: row(figWith(0, bub("Forklarer", "a-pop", .2)), figWith(1, bub("Bygger", "a-pop", .7))) },
      { say: "Forklareren ser fasiten. Byggeren ser et tomt rutenett.",
        html: row(phone(`<div class="ex-grid">${"🔺🟦⬜🟦🔺⬜⬜⬜🔴".split(/(?=[\s\S])/u).filter(c => c.trim()).map((c, i) => `<i class="a-pop" ${st(.2 + i * .1)}>${c === "⬜" ? "" : c}</i>`).join("")}</div>`), phone(`<div class="ex-grid">${"<i></i>".repeat(9)}</div>`)) },
      { say: "Forklar figuren med ord. Ikke vis skjermen!",
        html: row(figWith(0, bub("Blå firkant øverst i midten!", "a-pop", .3)), phone(`<div class="ex-grid"><i></i><i class="a-pop" ${st(1.5)}>🟦</i>${"<i></i>".repeat(7)}</div>`)) },
      { say: "Form, farge og rotasjon må stemme i hver rute. Figurene blir vanskeligere, og dere bytter roller hver gang.",
        html: row(txt("Form ✅", "a-pop", .2), txt("Farge ✅", "a-pop", .6), txt("Rotasjon ✅", "a-pop", 1), big("🔄", "a-pop a-spin", 1.6)) }
    ] },
    r4: { emoji: "🕺", scenes: [
      { say: "Lagene spiller mot hverandre. Bare forklareren ser ordet.",
        html: row(col(phone(txt("SYKLE 🚲", "a-pop", .3)), fig(0)), fig(1), fig(3)) },
      { say: "Forklareren får bare beskrive bevegelser. Aldri ordet, eller hva det er.",
        html: row(figWith(0, bub("Løft beina, rundt og rundt!", "a-pop", .3)), txt("«sykkel»", "a-pop ex-crossed", 1.6)) },
      { say: "Mimeren gjør bevegelsene, og resten av laget gjetter.",
        html: row(fig(1, "a-wiggle"), figWith(3, bub("Sykle?!", "a-pop", 1.2))) },
      { say: "Laget får poeng for hvert riktige ord før tiden går ut.",
        html: row(big("⏳", "a-tilt"), pts("+100", "a-pop", .5), pts("+100", "a-pop", 1), pts("+100", "a-pop", 1.5)) }
    ] },
    r5: { emoji: "🧍", scenes: [
      { say: "Gjett i hemmelighet hvor mange som kommer til å reise seg.",
        html: row(col(phone(txt("Gjett: 2", "a-type", .3)), fig(0)), col(phone(txt("Gjett: 3", "a-type", .8)), fig(1)), col(phone(txt("Gjett: 1", "a-type", 1.3)), fig(2))) },
      { say: "Når timeren starter, velger alle stå eller sitt på mobilen.",
        html: row(phone(col(btn("Stå", "#2ee6a0", "a-press", .6), btn("Sitt", "#ff6347"))), txt("3 … 2 … 1", "a-pop", 1)) },
      { say: "Ved null reiser de som valgte stå, seg.",
        html: row(fig(0, "a-stand", .4), fig(1), fig(2, "a-stand", .4), fig(3)) },
      { say: "Riktig gjetning gir mest, og én unna gir litt. Bløff er lov!",
        html: row(figWith(0, pts("+300", "a-pop", .3)), figWith(1, pts("+100", "a-pop", .7)), figWith(2, pts("0", "a-pop", 1.1)), big("😏", "a-pop", 1.6)) }
    ] },
    r6: { emoji: "⚔️", scenes: [
      { say: "Dere deles i to lag. Alle svarer på raske spørsmål.",
        html: row(`<div class="ex-team" style="--c:#ff6347">${fig(0, "a-pop")}${fig(1, "a-pop", .2)}</div>`, `<div class="ex-team" style="--c:#00bfff">${fig(2, "a-pop", .5)}${fig(3, "a-pop", .7)}</div>`) },
      { say: "Den som er raskest med riktig svar, blir lagets mester.",
        html: row(`<div class="ex-team" style="--c:#ff6347">${figWith(0, emo("⭐", "a-pop", .5))}${fig(1)}</div>`, `<div class="ex-team" style="--c:#00bfff">${fig(2)}${figWith(3, emo("⭐", "a-pop", 1))}</div>`) },
      { say: "Mesterne duellerer. Raskest og riktig vinner, best av fem.",
        html: row(fig(0, "a-bounce"), big("⚔️", "a-pop a-pulse", .4), fig(3, "a-bounce", .5)) },
      { say: "Feil svar gir poenget til motstanderen.",
        html: row(figWith(0, big("❌", "a-pop", .2)), emo("➡️", "a-pop", .8), figWith(3, pts("+1", "a-pop", 1.2))) }
    ] },
    r7: { emoji: "🃏", scenes: [
      { say: "Dere spiller i lag på to eller tre, med en ekte kortstokk. Snu et kort, og gjett om neste kort er høyere eller lavere.",
        html: row(`<div class="ex-card a-pop" ${st(.2)}>7<small>♥</small></div>`, col(btn("Høyere ⬆", "#2ee6a0", "a-press", 1), btn("Lavere ⬇", "#ff6347")), `<div class="ex-card a-flip" ${st(1.8)}>J<small>♠</small></div>`) },
      { say: "Riktig gir hundre poeng i potten. Feil, og potten halveres.",
        html: row(col(txt("Riktig", "a-pop"), pts("+100", "a-pop", .4)), col(txt("Feil", "a-pop", 1.2), pts("−½", "a-pop", 1.6))) },
      { say: "Trykk stopp når som helst for å sikre potten.",
        html: row(phone(btn("Stopp", "#ffd700", "a-press", .6)), big("💰", "a-pop", 1.2), txt("400", "a-pop", 1.4)) },
      { say: "Til slutt velger hver av dere i hemmelighet: del, eller ta alt selv!",
        html: row(phone(col(btn("Del", "#2ee6a0"), btn("Ta alt", "#ff6347"))), big("🤝", "a-pop", .6), big("❓", "a-pop", 1), big("🗡️", "a-pop", 1.4)) }
    ] },
    r8: { emoji: "🥊", scenes: [
      { say: "Figurene kjemper, én mot én!",
        html: row(col(`<div class="ex-hp"><i ${st(0, "--w:100%")}></i></div>`, fig(1, "a-bounce")), big("🥊", "a-pop a-pulse", .3), col(`<div class="ex-hp"><i ${st(0, "--w:100%")}></i></div>`, fig(3, "a-bounce", .5))) },
      { say: "Velg angrip eller forsvar i hver runde.",
        html: row(phone(col(btn("Angrip ⚔️", "#ff6347", "a-press", .6), btn("Forsvar 🛡️", "#00bfff"))), fig(1, "a-lunge", 1.2), fig(3)) },
      { say: "Sverd fra shopen gir ekstra angrep, og skjold gir ekstra forsvar.",
        html: row(`<div class="ex-fig a-pop">${GS.figureSvg(FIGS[1], { sword: 2 }, { size: 80 })}</div>`, `<div class="ex-fig a-pop" ${st(.6)}>${GS.figureSvg(FIGS[3], { shield: 2 }, { size: 80 })}</div>`) },
      { say: "Den med mest liv igjen, vinner.",
        html: row(col(`<div class="ex-hp"><i class="a-hp" ${st(.3, "--w:70%")}></i></div>`, figWith(1, emo("👑", "a-in-down", 1.4))), col(`<div class="ex-hp"><i class="a-hp" ${st(.3, "--w:15%")}></i></div>`, fig(3, "a-out", 1))) }
    ] },
    r9: { emoji: "⚡", scenes: [
      { say: "Fem raske spørsmål kommer etter hverandre på skjermen.",
        html: row(tv(txt("Hvor mange bein har en edderkopp?", "a-pop")), lights(5, "ex-dot a-pop", .3, .6)) },
      { say: "Trykk på den røde buzzeren på mobilen. Den som er først, svarer høyt.",
        html: row(phone(`<div class="ex-buzzer a-press" ${st(.6)}></div>`), figWith(2, bub("Åtte!", "a-pop", 1.2))) },
      { say: "Du har fem sekunder. Riktig gir to hundre poeng. Feil, eller ikke svar, gir minus hundre.",
        html: row(txt("5 s", "a-pop"), pts("+200", "a-pop", .6), pts("−100", "a-pop", 1.2)) },
      { say: "Trykker ingen innen ti sekunder, hoppes spørsmålet over.",
        html: row(big("⏰", "a-shake"), big("⏭️", "a-pop", 1)) }
    ] },
    r10: { emoji: "💰", scenes: [
      { say: "De to spillerne med flest poeng går til finalen, og spiller om en pott på tre tusen.",
        html: row(fig(0, "a-bounce"), col(big("💰", "a-pop", .3), txt("3000", "a-pop", .6)), fig(4, "a-bounce", .3)) },
      { say: "Først får de prate, og prøve å overtale hverandre.",
        html: row(figWith(0, bub("Vi deler, ikke sant?", "a-pop", .3)), figWith(4, bub("Selvfølgelig 😇", "a-pop", 1.4))) },
      { say: "Så velger begge del eller stjel, i hemmelighet.",
        html: row(col(phone(col(btn("Del", "#2ee6a0"), btn("Stjel", "#ff6347"))), fig(0)), col(phone(col(btn("Del", "#2ee6a0"), btn("Stjel", "#ff6347"))), fig(4))) },
      { say: "Begge deler: potten deles. Én stjeler: den tar alt. Begge stjeler: ingen får noe!",
        html: row(col(txt("🤝 🤝", "a-pop"), pts("1500 + 1500", "a-pop", .3)), col(txt("🤝 🗡️", "a-pop", 1), pts("0 + 3000", "a-pop", 1.3)), col(txt("🗡️ 🗡️", "a-pop", 2), pts("0 + 0", "a-pop", 2.3))) },
      { say: "Alle andre satser poeng på hva finalistene velger!",
        html: row(figWith(1, bub("De deler!", "a-pop", .3)), figWith(2, bub("Stjel!", "a-pop", .8)), figWith(3, emo("🎲", "a-pop", 1.3))) }
    ] }
  };

  // ---------- Tale ----------

  let voice = null;

  // Innspilte stemmer: tekst -> lydfil. Lages med tools/lag-stemmer.js.
  let recorded = {};
  if (typeof document !== "undefined" && typeof fetch === "function") {
    fetch("assets/stemme/manifest.json").then(r => r.ok ? r.json() : null)
      .then(m => { if (m && m.files) recorded = m.files; }).catch(() => {});
  }
  // Ett felles lydelement: iPhone krever at lyd startes av et trykk, og da må det være samme element hele veien.
  let audio = null;
  function audioEl() {
    if (!audio) { audio = new Audio(); audio.preload = "auto"; }
    return audio;
  }
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const list = speechSynthesis.getVoices();
    voice = list.find(v => /^nb/i.test(v.lang)) || list.find(v => /^no/i.test(v.lang)) ||
      list.find(v => /^nn/i.test(v.lang)) || list.find(v => /norsk|norwegian/i.test(v.name)) || null;
  }
  if ("speechSynthesis" in window) {
    pickVoice();
    speechSynthesis.addEventListener?.("voiceschanged", pickVoice);
  }

  // ---------- Spilleren ----------

  let current = null; // { root, scenes, index, timers, muted, playing }

  function clearTimers(p) {
    p.timers.forEach(clearTimeout);
    p.timers = [];
  }

  function stop() {
    if (!current) return;
    clearTimers(current);
    current.playing = false;
    current.token++;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    if (audio) { audio.onended = audio.onerror = null; audio.pause(); }
  }

  function showScene(p, i) {
    const stage = p.root.querySelector(".ex-stage");
    const scene = p.scenes[i];
    stage.querySelector(".ex-scene")?.remove();
    const el = document.createElement("div");
    el.className = "ex-scene";
    el.innerHTML = scene.html;
    stage.prepend(el);
    p.root.querySelector(".ex-sub").textContent = scene.say;
    p.root.querySelectorAll(".ex-progress i").forEach((dot, k) => dot.classList.toggle("on", k <= i));
  }

  function next(p) {
    if (!p.playing) return;
    if (p.index + 1 >= p.scenes.length) return finish(p);
    playScene(p, p.index + 1);
  }

  function finish(p) {
    stop();
    p.root.classList.remove("playing");
    p.root.classList.add("done");
    updateButtons(p);
  }

  function playScene(p, i) {
    clearTimers(p);
    p.index = i;
    const token = ++p.token;
    if (audio) { audio.onended = audio.onerror = null; audio.pause(); }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    showScene(p, i);
    const scene = p.scenes[i];
    const words = scene.say.split(/\s+/).length;
    const estimate = 1200 + words * 420; // omtrent så lang tid teksten tar å lese
    const minTime = 2600; // la animasjonen få litt tid uansett
    const start = Date.now();
    const done = () => {
      if (token !== p.token) return;
      const wait = Math.max(0, minTime - (Date.now() - start)) + 700;
      p.timers.push(setTimeout(() => token === p.token && next(p), wait));
    };
    // Gå videre uansett etter en stund, i tilfelle lyden aldri sier fra at den er ferdig.
    const watchdog = () => p.timers.push(setTimeout(() => token === p.token && next(p), estimate * 2.5 + 2000));
    const robot = () => {
      if (token !== p.token) return;
      if (!("speechSynthesis" in window)) return p.timers.push(setTimeout(done, estimate));
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(scene.say);
      u.lang = voice ? voice.lang : "nb-NO";
      if (voice) u.voice = voice;
      u.rate = 1;
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
      watchdog();
    };
    if (p.muted) {
      p.timers.push(setTimeout(done, estimate));
    } else if (recorded[scene.say]) {
      // Innspilt AI-stemme (assets/stemme). Faller tilbake på nettleserens stemme hvis den ikke kan spilles.
      const audio = audioEl();
      audio.onended = done;
      audio.onerror = robot;
      audio.src = `assets/stemme/${recorded[scene.say]}`;
      const playing = audio.play();
      if (playing && playing.catch) playing.catch(err => { if (err && err.name !== "AbortError") robot(); });
      watchdog();
    } else {
      robot();
    }
  }

  function updateButtons(p) {
    const playBtn = p.root.querySelector("[data-ex=play]");
    playBtn.textContent = p.playing ? "⏸ Pause" : p.root.classList.contains("done") ? "⟲ Spill av igjen" : p.index > 0 ? "▶ Fortsett" : "▶ Spill av";
    p.root.querySelector("[data-ex=mute]").textContent = p.muted ? "🔇 Lyd av" : "🔊 Lyd på";
  }

  function play(p) {
    if (current && current !== p) stop();
    current = p;
    if (p.root.classList.contains("done")) { p.root.classList.remove("done"); p.index = 0; }
    p.playing = true;
    p.root.classList.add("playing", "started");
    updateButtons(p);
    playScene(p, p.index);
  }

  function pause(p) {
    stop();
    p.root.classList.remove("playing");
    updateButtons(p);
  }

  function build(game) {
    const script = SCRIPTS[game.id];
    // Første scene: tittel og kort beskrivelse. Siste: lykke til.
    const scenes = [
      { say: `${game.title}. ${game.desc}`, html: col(big(script.emoji, "a-bounce"), `<div class="ex-title a-pop" ${st(.3)}>${GS.esc(game.title)}</div>`) },
      ...script.scenes,
      { say: "Klare? Lykke til!", html: row(fig(0, "a-bounce"), fig(2, "a-bounce", .15), fig(4, "a-bounce", .3), fig(3, "a-bounce", .45)) }
    ];
    return scenes;
  }

  // Setter forklaringen inn i et element. Returnerer false hvis spillet ikke har noen.
  function create(game) {
    const root = document.createElement("div");
    root.className = "ex";
    const scenes = build(game);
    root.innerHTML = `
      <div class="ex-stage">
        <button type="button" class="ex-cover" data-ex="play-cover" aria-label="Spill av forklaringen">
          <span class="ex-cover-emoji">${script(game).emoji}</span>
          <span class="ex-cover-play">▶</span>
          <span class="ex-cover-label">Se forklaringen</span>
        </button>
        <div class="ex-sub"></div>
      </div>
      <div class="ex-controls">
        <button type="button" class="small" data-ex="play">▶ Spill av</button>
        <div class="ex-progress">${scenes.map(() => "<i></i>").join("")}</div>
        <button type="button" class="secondary small" data-ex="mute">🔊 Lyd på</button>
      </div>`;
    const p = { root, scenes, index: 0, timers: [], muted: false, playing: false, token: 0 };
    root.addEventListener("click", e => {
      const b = e.target.closest("[data-ex]");
      if (!b) return;
      e.stopPropagation();
      const what = b.dataset.ex;
      if (what === "mute") {
        p.muted = !p.muted;
        if (p.playing) playScene(p, p.index);
        updateButtons(p);
        return;
      }
      if (p.playing) pause(p); else play(p);
    });
    return root;
  }

  function mount(container, game) {
    if (!SCRIPTS[game.id]) return false;
    container.innerHTML = "";
    container.appendChild(create(game));
    return true;
  }

  // Til introsiden før et spill: siden tegnes på nytt hele tiden, så forklaringen lages én gang
  // og flyttes inn i plassholderen igjen hvis den har blitt byttet ut (avspillingen fortsetter).
  let attached = null; // { id, root }
  function attach(slot, game) {
    if (!slot || !game || !SCRIPTS[game.id]) return;
    if (!attached || attached.id !== game.id) {
      stop();
      attached = { id: game.id, root: create(game) };
    }
    if (attached.root.parentNode !== slot) {
      slot.innerHTML = "";
      slot.appendChild(attached.root);
    }
  }

  function script(game) { return SCRIPTS[game.id]; }

  // texts brukes av tools/lag-stemmer.js for å finne alt som skal leses inn.
  GS.explainer = { mount, attach, stop, has: id => !!SCRIPTS[id], ids: () => Object.keys(SCRIPTS), texts: game => build(game).map(s => s.say) };
})();
