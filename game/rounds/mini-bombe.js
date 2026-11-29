/*
  Minirunde – Tikkende bombe (3 runder).
  Én spiller holder bomben. Så lenge du holder den, tjener du poeng – og jo lenger du holder
  den i strekk, jo raskere går det. Bomben vises på mobilen til den som har den, og du velger
  selv hvem du sender den til. Bomben blir rødere og rister mer jo nærmere den er å sprenge.
  Sprenger den mens du har den, mister du poengene du har tjent i den runden.
  Ingen vet nøyaktig når den sprenger.
*/

const config = require("../config");
const { Round, GameError } = require("./base");
const { pick, randFloat, ms } = require("../util");

const C = config.BOMBE;

class BombRound extends Round {
  start() {
    this.roundNo = 0;
    this.totals = new Map(); // spiller -> poeng fra rundene som er ferdige
    this.history = []; // { round, explodedOn }
    if (this.activeParticipants().length < 2) {
      this.step = "skip";
      this.lines.push("For få spillere – trenger minst 2.");
      return this.auto(() => this.finish(), 3);
    }
    this.nextRound();
  }

  nextRound() {
    if (this.roundNo >= C.ROUNDS) return this.end();
    this.roundNo++;
    this.roundPoints = new Map(); // spiller -> poeng tjent i denne runden
    this.activeParticipants().forEach(id => this.roundPoints.set(id, 0));
    this.holderId = pick(this.activeParticipants());
    this.heldSince = null;
    this.explodedOn = null;
    this.step = "ready"; // ready | play | boom | done
    this.auto(() => this.startPlay(), C.READY_SECONDS);
    this.changed();
  }

  startPlay() {
    if (this.step !== "ready") return;
    this.step = "play";
    this.startedAt = this.game.now();
    this.fuseMs = ms(randFloat(C.FUSE_MIN_SECONDS, C.FUSE_MAX_SECONDS));
    this.heldSince = this.game.now();
    this.lastTick = this.game.now();
    this.autoAt = null;
    this.timer(() => this.explode(), this.fuseMs / ms(1));
    this.tick();
    this.changed();
  }

  // Poengene tikker inn hos den som holder bomben, og øker jo lenger hen har holdt den i strekk
  tick() {
    if (this.step !== "play") return;
    this.tickNow();
    this.changed();
    this.timer(() => this.tick(), C.TICK_SECONDS);
  }

  // Hvor nær den er å sprenge (0–1): styrer farge og risting
  heat() {
    if (this.step === "boom") return 1;
    if (this.step !== "play") return 0;
    return Math.min(1, (this.game.now() - this.startedAt) / this.fuseMs);
  }

  pass(player, targetId) {
    if (this.step !== "play") throw new GameError("Bomben er ikke i spill nå.");
    if (player.id !== this.holderId) throw new GameError("Det er ikke du som har bomben.");
    if (targetId === player.id || !this.activeParticipants().includes(targetId)) throw new GameError("Velg en annen spiller.");
    if ((this.game.now() - this.heldSince) / ms(1) < C.MIN_HOLD_SECONDS) throw new GameError("Hold den litt først!");
    this.tickNow();
    this.lastFrom = player.id;
    this.holderId = targetId;
    this.heldSince = this.game.now();
    this.changed();
  }

  // Ta med poengene fram til akkurat nå før bomben bytter eier
  tickNow() {
    const now = this.game.now();
    const dt = (now - this.lastTick) / ms(1);
    const heldFor = (now - this.heldSince) / ms(1);
    const rate = C.POINTS_PER_SECOND * (1 + heldFor * C.HOLD_BONUS_PER_SECOND);
    if (this.roundPoints.has(this.holderId)) this.roundPoints.set(this.holderId, this.roundPoints.get(this.holderId) + rate * dt);
    this.lastTick = now;
  }

  explode() {
    if (this.step !== "play") return;
    this.tickNow();
    this.step = "boom";
    this.explodedOn = this.holderId;
    this.lostPoints = Math.round(this.roundPoints.get(this.holderId) || 0);
    this.roundPoints.set(this.holderId, 0);
    // De andre får poengene sine fra runden
    this.roundPoints.forEach((pts, id) => {
      const p = Math.round(pts);
      if (p > 0) this.game.award(id, p);
      this.totals.set(id, (this.totals.get(id) || 0) + p);
    });
    this.history.push({ round: this.roundNo, explodedOn: this.explodedOn });
    const player = this.player(this.explodedOn);
    if (player) this.game.toast(player, `💥 Bomben sprengte hos deg! Du mistet ${this.lostPoints} poeng.`);
    this.auto(() => this.nextRound(), C.BOOM_SECONDS);
    this.changed();
  }

  end() {
    this.step = "done";
    const best = [...this.totals.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) this.lines.push(`Flest poeng: ${this.name(best[0])} (${best[1]}).`);
    this.history.forEach(h => this.lines.push(`Runde ${h.round}: bomben sprengte hos ${this.name(h.explodedOn)}.`));
    this.auto(() => this.finish(), C.REVEAL_SECONDS);
    this.changed();
  }

  playerAction(player, action, data) {
    if (action === "pass") return this.pass(player, data.target);
    return super.playerAction(player, action);
  }

  hostAction(action) {
    if (action === "next") {
      if (this.step === "ready") return this.startPlay();
      if (this.step === "play") return this.explode();
      if (this.step === "boom") return this.nextRound();
      return this.finish();
    }
    return super.hostAction(action);
  }

  botAct(bot) {
    if (this.step !== "play" || bot.id !== this.holderId) return;
    const held = (this.game.now() - this.heldSince) / ms(1);
    // Bots holder litt (grådige), og kvitter seg med bomben jo varmere den blir
    if (held > C.MIN_HOLD_SECONDS && this.chance(0.04 + this.heat() * 0.25)) {
      const others = this.activeParticipants().filter(id => id !== bot.id);
      if (others.length) this.pass(bot, pick(others));
    }
  }

  scores() {
    return this.activeParticipants().map(id => ({
      ...this.publicPlayer(id),
      round: Math.round(this.roundPoints ? this.roundPoints.get(id) || 0 : 0),
      total: this.totals.get(id) || 0,
      holder: id === this.holderId && this.step !== "done",
      exploded: id === this.explodedOn
    }));
  }

  hostView() {
    const menu = [{ action: "next", label: { ready: "Start nå", play: "Sprengt nå", boom: "Neste runde nå" }[this.step] || "Gå videre nå" }];
    return {
      type: "bombe",
      step: this.step,
      roundNo: this.roundNo,
      rounds: C.ROUNDS,
      endsAt: this.step === "play" ? null : this.autoAt,
      heat: this.heat(),
      holder: this.holderId ? this.publicPlayer(this.holderId) : null,
      lostPoints: this.step === "boom" ? this.lostPoints : null,
      players: this.scores(),
      actions: [],
      menu
    };
  }

  playerView(player) {
    const holder = player.id === this.holderId && (this.step === "play" || this.step === "ready");
    const held = this.heldSince ? (this.game.now() - this.heldSince) / ms(1) : 0;
    return {
      type: "bombe",
      step: this.step,
      roundNo: this.roundNo,
      rounds: C.ROUNDS,
      endsAt: this.step === "play" ? null : this.autoAt,
      holder,
      holderName: this.holderId ? this.name(this.holderId) : null,
      heat: holder || this.step === "boom" ? this.heat() : 0,
      canPass: holder && this.step === "play" && held >= C.MIN_HOLD_SECONDS,
      myRound: Math.round(this.roundPoints ? this.roundPoints.get(player.id) || 0 : 0),
      myTotal: this.totals.get(player.id) || 0,
      exploded: this.explodedOn === player.id,
      explodedName: this.explodedOn ? this.name(this.explodedOn) : null,
      lostPoints: this.step === "boom" ? this.lostPoints : null,
      targets: holder ? this.activeParticipants().filter(id => id !== player.id).map(id => ({ id, name: this.name(id), figure: this.publicPlayer(id).figure })) : []
    };
  }
}

module.exports = BombRound;
