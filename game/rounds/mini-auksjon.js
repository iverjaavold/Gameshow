/*
  Minirunde – Auksjonen.
  En hemmelig pakke med et tilfeldig antall poeng – alltid positivt (se config.AUKSJON).
  Alle byr i hemmelighet. Høyeste bud betaler og får pakken (likt bud: den som bød først).
  Når auksjonen er avgjort, viser hovedskjermen hvem som vant, hva pakken inneholdt og hva vinneren betalte.
*/

const config = require("../config");
const { Round, GameError } = require("./base");
const { randInt } = require("../util");

const C = config.AUKSJON;

class AuctionRound extends Round {
  start() {
    this.step = "bid"; // bid | done
    this.bids = new Map(); // spiller -> { amount, at }
    const steps = Math.floor((C.PRIZE_MAX - C.PRIZE_MIN) / C.PRIZE_STEP);
    const points = C.PRIZE_MIN + randInt(0, steps) * C.PRIZE_STEP;
    this.prize = { points, label: `${points} poeng` };
    this.auto(() => this.resolve(), C.BID_SECONDS);
    this.changed();
  }

  resolve() {
    if (this.step !== "bid") return;
    this.step = "done";
    const bids = [...this.bids.entries()]
      .filter(([id, b]) => b.amount > 0 && this.player(id))
      .sort((a, b) => b[1].amount - a[1].amount || a[1].at - b[1].at);
    if (bids.length) {
      const [winnerId, bid] = bids[0];
      const winner = this.player(winnerId);
      const amount = Math.min(bid.amount, winner.score);
      this.game.adjust(winnerId, -amount);
      this.game.adjust(winnerId, this.prize.points);
      this.winnerId = winnerId;
      this.paid = amount;
      this.game.toast(winner, `Du vant auksjonen for ${amount} poeng! Pakken inneholdt ${this.prize.label}.`);
      this.game.addFeed(`${winner.name} vant auksjonen!`);
    }
    this.auto(() => this.finish(), C.REVEAL_SECONDS);
    this.changed();
  }

  playerAction(player, action, data) {
    if (action !== "bid") return super.playerAction(player, action);
    if (this.step !== "bid") throw new GameError("Auksjonen er avgjort.");
    const amount = Math.floor(Number(data.amount));
    if (!Number.isFinite(amount) || amount < 0) throw new GameError("Ugyldig bud.");
    if (amount > player.score) throw new GameError("Du kan ikke by mer enn du har.");
    const old = this.bids.get(player.id);
    // Tidspunktet teller ved likt bud. Det oppdateres bare når budet endres.
    this.bids.set(player.id, { amount, at: old && old.amount === amount ? old.at : this.game.now() });
    if (this.allIn(this.bids)) this.soon(() => this.resolve());
    this.changed();
  }

  hostAction(action) {
    if (action === "next") return this.step === "bid" ? this.resolve() : this.finish();
    return super.hostAction(action);
  }

  botAct(bot) {
    if (this.step === "bid" && !this.bids.has(bot.id) && this.chance(0.3)) {
      this.playerAction(bot, "bid", { amount: randInt(0, Math.floor(bot.score * 0.25)) });
    }
  }

  hostView() {
    return {
      type: "auksjon",
      step: this.step,
      endsAt: this.step === "bid" ? this.autoAt : null,
      bidsPlaced: this.bids.size,
      totalPlayers: this.activeParticipants().length,
      result: this.step === "done" ? this.resultView() : null,
      actions: [],
      menu: [{ action: "next", label: this.step === "bid" ? "Avgjør nå" : "Gå videre nå" }]
    };
  }

  winnerIds() {
    return this.winnerId ? [this.winnerId] : [];
  }

  resultView() {
    const winner = this.winnerId && this.player(this.winnerId);
    if (!winner) return { winner: null, prize: this.prize.label };
    return { winner: winner.name, winnerId: winner.id, prize: this.prize.label, paid: this.paid, net: this.prize.points - this.paid };
  }

  playerView(player) {
    const mine = this.bids.get(player.id);
    const view = {
      type: "auksjon",
      step: this.step,
      endsAt: this.step === "bid" ? this.autoAt : null,
      myBid: mine ? mine.amount : null,
      max: player.score
    };
    if (this.step === "done") {
      view.result = this.resultView();
      view.won = this.winnerId === player.id;
      if (view.won) {
        view.prize = this.prize.label;
        view.paid = this.paid;
      }
    }
    return view;
  }
}

module.exports = AuctionRound;
