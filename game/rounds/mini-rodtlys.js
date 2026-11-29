/*
  Minirunde – Rødt lys.
  Alle figurene står på hovedskjermen og skal gå mot en målstrek. Du går ved å holde inne
  knappen på mobilen. En vakt ved målstreken holder seg for øynene («grønt lys»).
  Når vakten snur seg og ser («rødt lys»), blir alle som fortsatt går sendt tilbake til start.
  Av og til later vakten som den skal se – den nesten åpner øynene – uten å gjøre det.
  Poeng etter hvilken rekkefølge man kommer i mål. Mobilen viser ikke vakten: se på skjermen!
*/

const config = require("../config");
const { Round } = require("./base");
const { randFloat, ms } = require("../util");

const C = config.RODTLYS;

class RedLightRound extends Round {
  start() {
    this.runners = new Map(); // spiller -> { pos, holdUntil, place, caughtAt, caught }
    this.activeParticipants().forEach(id => this.runners.set(id, { pos: 0, holdUntil: 0, place: null, caughtAt: 0, caught: 0 }));
    this.finished = 0;
    this.watcher = "covered"; // covered | peek | looking
    this.step = "ready"; // ready | play | done
    this.auto(() => this.startPlay(), C.READY_SECONDS);
    this.changed();
  }

  startPlay() {
    if (this.step !== "ready") return;
    this.step = "play";
    this.lastTick = this.game.now();
    this.auto(() => this.end(), C.PLAY_SECONDS);
    this.cover();
    this.tick();
    this.changed();
  }

  // ---------- Vakten ----------

  // Holder seg for øynene i en tilfeldig tid. Av og til en falsk kikk underveis.
  cover() {
    if (this.step !== "play") return;
    this.watcher = "covered";
    this.watcherSince = this.game.now();
    const green = randFloat(C.GREEN_MIN_SECONDS, C.GREEN_MAX_SECONDS);
    if (this.chance(C.PEEK_CHANCE)) {
      this.timer(() => this.peek(), randFloat(0.8, Math.max(1, green - 0.6)));
    }
    this.watcherTimer = this.timer(() => this.look(), green);
    this.changed();
  }

  peek() {
    if (this.step !== "play" || this.watcher !== "covered") return;
    this.watcher = "peek";
    this.watcherSince = this.game.now();
    this.changed();
    this.timer(() => {
      if (this.watcher === "peek") {
        this.watcher = "covered";
        this.changed();
      }
    }, C.PEEK_SECONDS);
  }

  look() {
    if (this.step !== "play") return;
    this.watcher = "looking";
    this.watcherSince = this.game.now();
    this.changed();
    this.timer(() => this.cover(), randFloat(C.RED_MIN_SECONDS, C.RED_MAX_SECONDS));
  }

  // ---------- Løperne ----------

  walking(r, now) {
    return !r.place && r.holdUntil >= now;
  }

  tick() {
    if (this.step !== "play") return;
    const now = this.game.now();
    const dt = (now - this.lastTick) / ms(1);
    this.lastTick = now;
    const caughtNow = [];
    this.runners.forEach((r, id) => {
      if (!this.walking(r, now)) return;
      if (this.watcher === "looking") {
        // Litt reaksjonstid før man blir tatt
        if (now - this.watcherSince > ms(C.GRACE_SECONDS)) {
          r.pos = 0;
          r.caught++;
          r.caughtAt = now;
          r.holdUntil = 0;
          caughtNow.push(id);
        }
        return;
      }
      r.pos = Math.min(100, r.pos + C.SPEED * dt);
      if (r.pos >= 100) {
        r.place = ++this.finished;
        if ([...this.runners.entries()].every(([rid, x]) => x.place || !this.player(rid))) this.soon(() => this.end());
      }
    });
    if (caughtNow.length) {
      this.lastCaught = this.names(caughtNow);
      this.lastCaughtAt = now;
    }
    this.changed();
    this.timer(() => this.tick(), C.TICK_SECONDS);
  }

  // Mobilen sender «går» så lenge knappen holdes inne (gjentas jevnlig)
  hold(player, on) {
    if (this.step !== "play") return;
    const r = this.runners.get(player.id);
    if (!r || r.place) return;
    r.holdUntil = on ? this.game.now() + ms(C.HOLD_TIMEOUT_SECONDS) : 0;
  }

  end() {
    if (this.step === "done") return;
    this.step = "done";
    this.watcher = "covered";
    this.results = [...this.runners.entries()].filter(([id]) => this.player(id)).map(([id, r]) => {
      const points = r.place
        ? C.FINISH_POINTS[Math.min(r.place - 1, C.FINISH_POINTS.length - 1)]
        : Math.round(r.pos / 100 * C.PROGRESS_POINTS / 10) * 10;
      if (points) this.game.award(id, points);
      return { id, place: r.place, pos: r.pos, caught: r.caught, points };
    }).sort((a, b) => (a.place || 99) - (b.place || 99) || b.pos - a.pos);
    const first = this.results[0];
    if (first) this.lines.push(first.place ? `Først i mål: ${this.name(first.id)}.` : `Ingen kom i mål. Lengst kom ${this.name(first.id)}.`);
    this.auto(() => this.finish(), C.REVEAL_SECONDS);
    this.changed();
  }

  playerAction(player, action, data) {
    if (action === "hold") return this.hold(player, !!data.on);
    return super.playerAction(player, action);
  }

  hostAction(action) {
    if (action === "next") {
      if (this.step === "ready") return this.startPlay();
      if (this.step === "play") return this.end();
      return this.finish();
    }
    return super.hostAction(action);
  }

  botAct(bot) {
    if (this.step !== "play") return;
    const r = this.runners.get(bot.id);
    if (!r || r.place) return;
    if (this.watcher === "looking") {
      // Bots slipper som regel i tide, men ikke alltid
      if (this.chance(0.85)) this.hold(bot, false);
      return;
    }
    if (this.watcher === "peek" && this.chance(0.5)) return this.hold(bot, false);
    if (this.chance(0.7)) this.hold(bot, true);
  }

  runnersView() {
    const now = this.game.now();
    return [...this.runners.entries()].filter(([id]) => this.player(id)).map(([id, r]) => ({
      ...this.publicPlayer(id),
      pos: +r.pos.toFixed(1),
      walking: this.walking(r, now) && this.watcher !== "looking",
      place: r.place,
      caught: r.caught,
      justCaught: now - r.caughtAt < 1500
    }));
  }

  hostView() {
    const menu = [{ action: "next", label: { ready: "Start nå", play: "Avslutt nå" }[this.step] || "Gå videre nå" }];
    return {
      type: "rodtlys",
      step: this.step,
      endsAt: this.autoAt,
      watcher: this.watcher,
      runners: this.runnersView(),
      lastCaught: this.lastCaughtAt && this.game.now() - this.lastCaughtAt < 2000 ? this.lastCaught : null,
      results: this.results ? this.results.map(r => ({ name: this.name(r.id), place: r.place, pos: r.pos, caught: r.caught, points: r.points })) : null,
      actions: [],
      menu
    };
  }

  playerView(player) {
    const r = this.runners.get(player.id);
    const mine = this.results && this.results.find(x => x.id === player.id);
    return {
      type: "rodtlys",
      step: this.step,
      endsAt: this.autoAt,
      pos: r ? +r.pos.toFixed(1) : 0,
      place: r ? r.place : null,
      caughtAt: r ? r.caughtAt : 0,
      caught: r ? r.caught : 0,
      result: mine ? { place: mine.place, points: mine.points } : null
    };
  }
}

module.exports = RedLightRound;
