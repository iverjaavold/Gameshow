/*
  Minirunde – Bokstavspill.
  Deltakerne deles i to lag. En kjent frase står på hovedskjermen som hvite ruter (én per bokstav).
  Lagene bytter på å åpne én rute om gangen fra mobilen. Velger ikke laget i tide, åpnes en tilfeldig rute.
  Alle kan når som helst skrive hele frasen. Første lag med riktig frase vinner den.
  Poeng: BASE_POINTS + HIDDEN_BONUS × andel ruter som fortsatt er skjult, til hver spiller på laget.
*/

const config = require("../config");
const { Round, GameError } = require("./base");
const { PHRASES } = require("../content-mini");
const { pick } = require("../util");
const text = require("../text");

const C = config.BOKSTAV;
const TEAMS = [{ name: "Blå", hex: "#3fa2ff" }, { name: "Rød", hex: "#ff4d5e" }];

class LetterRound extends Round {
  start() {
    const ids = this.activeParticipants();
    if (ids.length < 2) {
      this.step = "skip";
      this.lines.push("For få spillere – trenger minst 2.");
      return this.auto(() => this.finish(), 3);
    }
    this.teams = this.game.randomizer.twoTeams(ids).map((group, i) => ({
      ids: group, name: TEAMS[i].name, color: TEAMS[i].hex, wins: 0
    }));
    this.phraseNo = 0;
    this.locked = new Map(); // spiller -> tid da pausen etter feil gjetning slutter
    this.nextPhrase();
  }

  teamOf(id) {
    return this.teams.findIndex(t => t.ids.includes(id));
  }

  nextPhrase() {
    if (this.phraseNo >= C.PHRASES) return this.end();
    this.phraseNo++;
    let pool = PHRASES.filter(p => !this.game.usedContent.has(p));
    if (!pool.length) pool = PHRASES;
    this.phrase = pick(pool);
    this.game.usedContent.add(this.phrase);
    // Én rute per bokstav. Ordene holdes samlet: [[indekser i ord 1], [ord 2], …]
    this.letters = [];
    this.words = this.phrase.split(" ").map(word => [...word].map(ch => {
      this.letters.push({ ch: ch.toUpperCase(), open: false });
      return this.letters.length - 1;
    }));
    this.turnTeam = (this.phraseNo - 1) % 2; // lagene bytter på å begynne
    this.winnerTeam = null;
    this.solver = null;
    this.event = null;
    this.step = "play"; // play | reveal | done | skip
    this.phraseEndsAt = this.at(C.PHRASE_MAX_SECONDS);
    this.phraseTimer = this.timer(() => this.timeUp(), C.PHRASE_MAX_SECONDS);
    this.startTurn();
  }

  startTurn() {
    if (this.step !== "play") return;
    if (this.letters.every(l => l.open)) {
      this.cancelAuto();
      this.changed();
      return;
    }
    this.auto(() => this.openTile(null, this.randomHidden()), C.TURN_SECONDS);
    this.changed();
  }

  randomHidden() {
    const hidden = this.letters.map((l, i) => (l.open ? -1 : i)).filter(i => i >= 0);
    return pick(hidden);
  }

  // player = null: tiden gikk ut, og en tilfeldig rute åpnes for laget
  openTile(player, index) {
    if (this.step !== "play") throw new GameError("Vent til neste frase.");
    if (player) {
      const t = this.teamOf(player.id);
      if (t !== this.turnTeam) throw new GameError(`Det er lag ${this.teams[this.turnTeam].name} sin tur.`);
    }
    const letter = this.letters[index];
    if (!letter || letter.open) throw new GameError("Velg en hvit rute.");
    letter.open = true;
    const team = this.teams[this.turnTeam];
    this.event = player ? `${player.name} (lag ${team.name}) åpnet en rute` : `Tiden gikk ut – en tilfeldig rute ble åpnet for lag ${team.name}`;
    this.turnTeam = 1 - this.turnTeam;
    this.startTurn();
  }

  guess(player, value) {
    if (this.step !== "play") throw new GameError("Vent til neste frase.");
    const t = this.teamOf(player.id);
    if (t < 0) throw new GameError("Du er ikke på noe lag.");
    const lockedUntil = this.locked.get(player.id) || 0;
    if (this.game.now() < lockedUntil) throw new GameError("Vent litt før du gjetter igjen.");
    if (!text.same(value, this.phrase)) {
      this.locked.set(player.id, this.at(C.WRONG_LOCK_SECONDS));
      this.event = `${player.name} gjettet feil`;
      this.changed();
      throw new GameError(`Feil! Vent ${C.WRONG_LOCK_SECONDS} sekunder.`);
    }
    this.solve(t, player);
  }

  solve(teamIndex, player) {
    const hidden = this.letters.filter(l => !l.open).length / this.letters.length;
    const points = Math.round((C.BASE_POINTS + C.HIDDEN_BONUS * hidden) / 10) * 10;
    const team = this.teams[teamIndex];
    team.wins++;
    team.ids.forEach(id => this.game.award(id, points));
    this.winnerTeam = teamIndex;
    this.solver = player.name;
    this.points = points;
    this.lines.push(`«${this.phrase}» – lag ${team.name} (${player.name}) +${points}`);
    this.game.addFeed(`Lag ${team.name} gjettet frasen!`);
    this.reveal();
  }

  timeUp() {
    if (this.step !== "play") return;
    this.lines.push(`«${this.phrase}» – ingen gjettet`);
    this.reveal();
  }

  reveal() {
    this.clearTimer(this.phraseTimer);
    this.letters.forEach(l => { l.open = true; });
    this.step = "reveal";
    this.auto(() => this.nextPhrase(), C.REVEAL_SECONDS);
    this.changed();
  }

  end() {
    this.step = "done";
    this.auto(() => this.finish(), C.REVEAL_SECONDS);
    this.changed();
  }

  winnerIds() {
    if (!this.teams) return [];
    const best = Math.max(...this.teams.map(t => t.wins));
    if (best <= 0) return [];
    return this.teams.filter(t => t.wins === best).flatMap(t => t.ids);
  }

  playerAction(player, action, data) {
    if (action === "open") return this.openTile(player, Number(data.index));
    if (action === "guess") return this.guess(player, String(data.phrase || "").slice(0, 120));
    return super.playerAction(player, action);
  }

  hostAction(action) {
    if (action === "next") {
      if (this.step === "play") return this.timeUp();
      if (this.step === "reveal") return this.nextPhrase();
      return this.finish();
    }
    return super.hostAction(action);
  }

  botAct(bot) {
    if (this.step !== "play") return;
    const t = this.teamOf(bot.id);
    if (t === this.turnTeam && this.chance(0.25)) {
      try { this.openTile(bot, this.randomHidden()); } catch (e) { /* ingen ruter igjen */ }
      return;
    }
    const share = this.letters.filter(l => l.open).length / this.letters.length;
    if (share > 0.6 && this.chance(0.04)) this.solve(t, bot);
  }

  board() {
    return this.words.map(word => word.map(i => (this.letters[i].open ? this.letters[i].ch : null)));
  }

  teamsView() {
    return this.teams.map((t, i) => ({
      name: t.name, color: t.color, wins: t.wins, names: this.names(t.ids), turn: this.step === "play" && i === this.turnTeam
    }));
  }

  common() {
    return {
      type: "bokstav",
      step: this.step,
      phraseNo: this.phraseNo,
      phrases: C.PHRASES,
      board: this.step === "skip" ? [] : this.board(),
      teams: this.step === "skip" ? [] : this.teamsView(),
      turnEndsAt: this.step === "play" ? this.autoAt : null,
      phraseEndsAt: this.step === "play" ? this.phraseEndsAt : null,
      event: this.event,
      phrase: this.step === "reveal" || this.step === "done" ? this.phrase : null,
      winner: this.winnerTeam !== null && this.step === "reveal" ? { team: this.teams[this.winnerTeam].name, color: this.teams[this.winnerTeam].color, solver: this.solver, points: this.points } : null
    };
  }

  hostView() {
    return {
      ...this.common(),
      autoAt: this.step === "play" ? null : this.autoAt,
      actions: [],
      menu: [{ action: "next", label: this.step === "play" ? "Avslør frasen" : "Gå videre nå" }]
    };
  }

  playerView(player) {
    const view = this.common();
    if (this.step === "skip") return view;
    const t = this.teamOf(player.id);
    view.myTeam = t >= 0 ? { name: this.teams[t].name, color: this.teams[t].color } : null;
    view.myTurn = this.step === "play" && t === this.turnTeam;
    view.lockedUntil = this.locked.get(player.id) || 0;
    return view;
  }
}

module.exports = LetterRound;
