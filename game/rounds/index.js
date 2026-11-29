/*
  Oversikt over alle spill: modul, navn, type, varighet, beskrivelse, regler (intro på hovedskjermen)
  og hva lederen kan bestemme før spillet («Lederens makt»).
*/

const { QUESTION_CATEGORIES, WORD_CATEGORIES } = require("../content");

const GAMES = {
  r1: {
    module: () => require("./r1-hvelvet"), big: true, type: "samarbeid", minutes: 15,
    title: "Hvelvet", tag: "Stille samarbeid – to og to",
    desc: "Parene bryter seg inn i et hvelv med terninger – uten å snakke.",
    rules: [
      "Parene prøver å bryte seg inn i et hvelv med 5 nivåer.",
      "Hver spiller får 4 terninger som bare vises på egen mobil.",
      "Snakk om strategi før kastet. Etter kastet er det FORBUDT å snakke!",
      "Legg én terning om gangen: Balanse, Kode, Lås – eller Fokus for en ±1-polett.",
      "Feil gir alarm. Tre alarmer, og hvelvet stenger."
    ]
  },
  r2: {
    module: () => require("./r2-konge"), big: true, type: "konkurranse", minutes: 7,
    title: "Kongen på haugen", tag: "Alle mot alle",
    desc: "Quiz der raskeste riktige svar gir kronen.",
    rules: [
      "Alle svarer på samme spørsmål samtidig på mobilen.",
      "Raskest med riktig svar blir konge og får kronen.",
      "Kongen får bonuspoeng for hvert spørsmål tronen holdes.",
      "Svar raskere og riktig for å velte kongen!"
    ]
  },
  r3: {
    module: () => require("./r3-tegn"), big: true, type: "samarbeid", minutes: 10,
    title: "Tegn etter beskrivelse", tag: "Samarbeid – to og to",
    desc: "Én forklarer en figur med ord, den andre bygger den.",
    rules: [
      "Én forklarer og én bygger. Forklareren ser fasiten, byggeren et tomt rutenett.",
      "Forklar figuren med ord – ikke vis skjermen!",
      "Form, farge og rotasjon må stemme i hver rute.",
      "Figurene blir vanskeligere, og rollene byttes hver gang."
    ]
  },
  r4: {
    module: () => require("./r4-mime"), big: true, type: "samarbeid", minutes: 10,
    title: "Forklar-mime", tag: "Lag mot lag",
    desc: "Forklareren beskriver bevegelser, mimeren gjør dem, laget gjetter.",
    rules: [
      "Bare forklareren ser ordet.",
      "Forklareren får BARE beskrive bevegelser – aldri ordet eller hva det er.",
      "Mimeren gjør bevegelsene, og resten av laget gjetter.",
      "Poeng for hvert riktig ord før tiden går ut."
    ]
  },
  r5: {
    module: () => require("./r5-reis"), big: true, type: "strategi", minutes: 6,
    title: "Hvor mange reiser seg?", tag: "Alle mot alle",
    desc: "Gjett hvor mange som reiser seg – og bløff med ditt eget valg.",
    rules: [
      "Gjett i hemmelighet hvor mange som kommer til å reise seg.",
      "Når timeren starter, velger alle «Stå» eller «Sitt» på mobilen.",
      "Ved 0 reiser de som valgte «Stå» seg.",
      "Riktig gjetning gir mest, én unna gir litt. Bløff er lov!"
    ]
  },
  r6: {
    module: () => require("./r6-lagduell"), big: true, type: "konkurranse", minutes: 8,
    title: "Lagduellen", tag: "Lag – og én mot én",
    desc: "Lagene kårer en mester som duellerer mot den andre.",
    rules: [
      "To lag. Alle svarer på raske spørsmål.",
      "Raskest med riktig svar blir lagets mester.",
      "Mesterne duellerer: raskest og riktig vinner – best av 5.",
      "Feil svar gir poenget til motstanderen."
    ]
  },
  r7: {
    module: () => require("./r7-allianse"), big: true, type: "strategi", minutes: 12,
    title: "Allianse eller svik", tag: "Lag på 2–3 + fysisk kortstokk",
    desc: "Høyere eller lavere med ekte kortstokk – så del eller ta alt.",
    rules: [
      "Snu et kort fra kortstokken. Gjett om neste kort er høyere eller lavere.",
      "Riktig: +100 i potten. Feil: potten halveres.",
      "Trykk «Stopp» når som helst for å sikre potten.",
      "Til slutt: «Del» eller «Ta alt selv» – i hemmelighet!"
    ]
  },
  r8: {
    module: () => require("./r8-figurkamp"), big: true, type: "konkurranse", minutes: 5,
    title: "Figurkamp", tag: "Én mot én",
    desc: "Figurene kjemper. Oppgraderinger fra shopen gir fordeler.",
    rules: [
      "Figurene kjemper!",
      "Velg «Angrip» eller «Forsvar» i hver runde.",
      "Sverd gir ekstra angrep, skjold gir ekstra forsvar.",
      "Den med mest liv igjen vinner."
    ]
  },
  r9: {
    module: () => require("./r9-lyn"), big: true, type: "konkurranse", minutes: 4,
    title: "Lynrunden", tag: "Buzzer – alle mot alle",
    desc: "Fem raske spørsmål. Første på buzzeren svarer høyt.",
    rules: [
      "Fem spørsmål kommer etter hverandre på skjermen.",
      "Trykk på den røde buzzeren på mobilen. Den som er først, svarer høyt.",
      "Du har 5 sekunder. Riktig: +200. Feil eller ikke svar: −100.",
      "Trykker ingen innen 10 sekunder, hoppes spørsmålet over."
    ]
  },
  r10: {
    module: () => require("./r10-finale"), big: true, type: "strategi", minutes: 3,
    title: "Del eller stjel", tag: "De to beste",
    desc: "De to beste spiller om potten – del eller stjel?",
    rules: [
      "De to spillerne med flest poeng går til finalen og spiller om en pott på 3000.",
      "Først får de prate og prøve å overtale hverandre.",
      "Så velger begge «Del» eller «Stjel» – i hemmelighet.",
      "Begge deler: potten deles. Én stjeler: hen tar alt. Begge stjeler: ingen får noe.",
      "Alle andre satser poeng på hva finalistene velger!"
    ]
  },

  // Minirunder
  dyr: {
    module: () => require("./mini-dyr"), type: "strategi", minutes: 5,
    title: "Hvem er hvilket dyr?", tag: "Minirunde",
    desc: "Alle skriver et dyr. Gjett hvem som skrev hva – ett dyr er falskt.",
    rules: [
      "Skriv et dyr i hemmelighet på mobilen.",
      "Appen legger til ett ekstra dyr som ingen har skrevet.",
      "Koble dyrene til riktig spiller. Ett dyr blir til overs!",
      "100 poeng per riktig kobling."
    ]
  },
  tretti: {
    module: () => require("./mini-tretti"), type: "konkurranse", minutes: 2,
    title: "Gjett 30 sekunder", tag: "Minirunde",
    desc: "Start din egen tid og stopp når du tror det har gått nøyaktig 30 sekunder.",
    rules: [
      "Trykk «START» på mobilen når du er klar – da starter din egen tid. Ingen klokke vises.",
      "Trykk «STOPP» når du tror det har gått nøyaktig 30 sekunder.",
      "−50 poeng per sekund du bommer med."
    ]
  },
  tenk: {
    module: () => require("./mini-tenk"), type: "samarbeid", minutes: 4,
    title: "Tenk likt", tag: "Minirunde",
    desc: "Skriv det du tror flest andre skriver.",
    rules: [
      "En kategori vises på skjermen, for eksempel «en frukt».",
      "Skriv det du tror FLEST andre kommer til å skrive.",
      "100 poeng for hver annen spiller som skrev det samme som deg."
    ]
  },
  auksjon: {
    module: () => require("./mini-auksjon"), type: "strategi", minutes: 1,
    title: "Auksjonen", tag: "Hemmelig pakke",
    desc: "By på en hemmelig pakke med et tilfeldig antall poeng. Kommer opptil 4 ganger.",
    rules: [
      "En hemmelig pakke med et tilfeldig antall poeng er til salgs – mellom 100 og 1500.",
      "Innholdet er alltid positivt, men du vet ikke hvor mye.",
      "By i hemmelighet. Den som byr mest, betaler budet sitt og får pakken."
    ]
  },
  tegn: {
    module: () => require("./mini-tegn"), type: "konkurranse", minutes: 6,
    title: "Tegn ordet", tag: "Minirunde – tegn på mobilen",
    desc: "Én tegner et ord på mobilen, de andre gjetter. Alle får tegne.",
    rules: [
      "Én om gangen får et hemmelig ord på mobilen og tegner det med fingeren.",
      "Tegningen vises her på skjermen. Alle andre skriver hva de tror det er.",
      "Først riktig får mest. Tegneren får poeng for hver som gjetter riktig – så tegn tydelig!",
      "Ingen bokstaver eller tall i tegningen."
    ]
  },
  nynn: {
    module: () => require("./mini-nynn"), type: "konkurranse", minutes: 5,
    title: "Nynn sangen", tag: "Minirunde",
    desc: "Én nynner en sang uten ord, de andre gjetter hvilken.",
    rules: [
      "Én om gangen får en sang på mobilen og nynner den – uten ord!",
      "Alle andre skriver hvilken sang de tror det er.",
      "Først riktig får mest. Nynneren får poeng for hver som gjetter riktig."
    ]
  },
  sekvens: {
    module: () => require("./mini-sekvens"), type: "konkurranse", minutes: 3,
    title: "Husk sekvensen", tag: "Minirunde – alle mot alle",
    desc: "Gjenta fargesekvensen. Den blir lengre hver runde. Siste igjen vinner.",
    rules: [
      "Skjermen viser en rekke med farger. Følg godt med!",
      "Trykk de samme fargene i samme rekkefølge på mobilen.",
      "Sekvensen blir én lengre hver runde. Bommer du, er du ute.",
      "Siste spiller igjen vinner."
    ]
  },
  gale: {
    module: () => require("./mini-gale"), type: "konkurranse", minutes: 3,
    title: "Kun gale svar", tag: "Minirunde – sjakklokke",
    desc: "Svar FEIL på enkle spørsmål, raskt. Sier du det riktige, er du ute.",
    rules: [
      "Etter tur får dere et enkelt spørsmål her på skjermen.",
      "Si et GALT svar høyt, og trykk på knappen på mobilen med en gang.",
      "Sier du det riktige svaret, eller rekker det ikke på 5 sekunder, er du ute.",
      "Hosten er dommer. Siste spiller igjen vinner."
    ]
  },
  charades: {
    module: () => require("./mini-charades"), type: "konkurranse", minutes: 6,
    title: "Charades", tag: "Minirunde – uten lyd",
    desc: "Fremfør ord uten lyd – bare med kroppen. Rommet roper ut gjetninger.",
    rules: [
      "Én om gangen får ord på mobilen og fremfører dem uten lyd.",
      "Alle andre roper ut hva de tror det er.",
      "Fremføreren trykker «Gjettet!» og velger hvem som fikk det til. Begge får poeng.",
      "Så mange ord du rekker på ett minutt. Du kan passe to ganger."
    ]
  },
  rute: {
    module: () => require("./mini-bilde").TileRound, type: "konkurranse", minutes: 4,
    title: "Rute-avsløring", tag: "Minirunde",
    desc: "Et bilde avsløres én rute om gangen. Gjett hva det er først.",
    rules: [
      "Et skjult bilde avsløres én liten rute om gangen.",
      "Skriv hva du tror det er. Du kan gjette flere ganger.",
      "Jo tidligere riktig, jo flere poeng. Feil gir 5 sekunders pause."
    ]
  },
  labyrint: {
    module: () => require("./mini-labyrint"), type: "samarbeid", minutes: 4,
    title: "Labyrint", tag: "Samarbeid – vipp mobilen i blinde",
    desc: "Én ser labyrinten, den andre vipper mobilen i blinde. Snakk dere gjennom!",
    rules: [
      "Dere er to og to. Navigatøren ser labyrinten og ballen på mobilen.",
      "Styreren ser ingenting, men vipper mobilen for å rulle ballen – som i Balanser ballen.",
      "Kalibrer først. Ballen bremser nær veggene, så ta det rolig og snakk sammen!",
      "Skjermen viser hvor langt hvert lag har kommet. Først i mål får mest."
    ]
  },
  balanse: {
    module: () => require("./mini-balanse"), type: "konkurranse", minutes: 2,
    title: "Balanser ballen", tag: "Minirunde – vipp mobilen",
    desc: "Styr en ball med gyroskopet og hold den i senteret. Senteret flytter seg!",
    rules: [
      "Hold mobilen flatt og vipp den for å styre ballen.",
      "Hold ballen så nær senteret som mulig – i ett minutt.",
      "Senteret flytter seg 3–4 ganger. Jag det!",
      "På iPhone: trykk «Slå på bevegelse» først."
    ]
  },
  ballabyrint: {
    module: () => require("./mini-ballabyrint"), type: "samarbeid", minutes: 3,
    title: "Ball gjennom labyrint", tag: "Samarbeid – vipp mobilen",
    desc: "To og to: én vipper venstre/høyre, én opp/ned. Få ballen gjennom labyrinten sammen.",
    rules: [
      "Dere er to og to med én ball i en labyrint her på skjermen.",
      "Den ene vipper mobilen til venstre/høyre, den andre forover/bakover.",
      "Ballen bremser nær veggene – ta det rolig og samarbeid!",
      "Først i mål får mest. På iPhone: trykk «Slå på bevegelse» først."
    ]
  },
  lyd: {
    // På pause: skjult i spillvalget til det er lagt inn lydfiler. Fjern «paused» for å slå det på igjen.
    paused: true,
    module: () => require("./mini-lyd"), type: "konkurranse", minutes: 3, needs: "lydfiler",
    available: () => require("./mini-lyd").available(),
    title: "Gjett dyrelyden", tag: "Minirunde – skru opp lyden",
    desc: "Hvilket dyr er det? Fem lyder, fra lett til vanskelig.",
    rules: [
      "Skjermen spiller av en dyrelyd. Skru opp lyden!",
      "Skriv hvilket dyr det er på mobilen. Du kan gjette flere ganger.",
      "Fem lyder – den første er lett, så blir de vanskeligere.",
      "Først riktig får mest."
    ]
  },
  bombe: {
    module: () => require("./mini-bombe"), type: "strategi", minutes: 4,
    title: "Tikkende bombe", tag: "Minirunde – 3 runder",
    desc: "Hold bomben for poeng – men send den videre før den sprenger!",
    rules: [
      "Den som har bomben, tjener poeng – jo lenger du holder den, jo raskere.",
      "Send bomben videre til hvem du vil på mobilen.",
      "Bomben blir rødere og rister mer. Ingen vet nøyaktig når den sprenger.",
      "Sprenger den hos deg, mister du poengene dine fra den runden. 3 runder."
    ]
  },
  rodtlys: {
    module: () => require("./mini-rodtlys"), type: "konkurranse", minutes: 2,
    title: "Rødt lys", tag: "Minirunde – alle mot alle",
    desc: "Gå mot målstreken mens vakten holder seg for øynene. Ser den deg, er du tilbake på start!",
    rules: [
      "Hold inne knappen på mobilen for å gå mot målstreken.",
      "Vakten holder seg for øynene. Når den ser – slipp knappen!",
      "Går du når vakten ser, blir du sendt tilbake til start.",
      "Pass deg: vakten later av og til som den skal se. Se på skjermen, ikke mobilen!"
    ]
  },
  mafia: {
    module: () => require("./mini-mafia"), type: "strategi", minutes: 4, recommended: 5,
    title: "Blunke-mafia", tag: "Minirunde – anbefalt 5+ deltakere",
    desc: "Én er mafia og dreper ved å blunke. Finn mafiaen før alle er døde! Anbefalt 5+ deltakere.",
    rules: [
      "Se på mobilen i hemmelighet: én av dere er MAFIA.",
      "Mafiaen dreper ved å blunke med ett øye til noen – uten at andre ser det.",
      "Blir du blunket til: vent litt, dø dramatisk og trykk «Jeg ble drept».",
      "Tror du at du vet hvem det er? Anklag! Feil anklage, og du er ute.",
      "Borgerne vinner hvis mafiaen blir tatt. Mafiaen vinner hvis tiden går ut.",
      "Anbefalt for mer enn 4 deltakere."
    ]
  },
  bokstav: {
    module: () => require("./mini-bokstav"), type: "konkurranse", minutes: 6,
    title: "Bokstavspill", tag: "Minirunde – lag mot lag",
    desc: "En kjent frase skjules bak hvite ruter. Lagene åpner én rute om gangen – første lag som skriver frasen, vinner.",
    rules: [
      "Dere deles i to lag.",
      "En kjent frase eller et ordtak står på hovedskjermen som hvite ruter.",
      "Lagene bytter på å åpne én rute om gangen på mobilen.",
      "Alle kan når som helst skrive hele frasen på mobilen. Feil gir en kort pause.",
      "Første lag som skriver riktig frase, vinner den. Jo færre ruter som er åpne, jo flere poeng."
    ]
  },
  reaksjon: {
    module: () => require("./mini-reaksjon"), type: "konkurranse", minutes: 2,
    title: "Reaksjonstest", tag: "Minirunde – F1-start",
    desc: "Fem røde lys. Trykk så fort du kan når de slukker.",
    rules: [
      "Fem røde lys tennes ett og ett.",
      "Når alle lysene slukker, trykker du så fort du kan.",
      "Tyvstart gir −100 poeng!",
      "De tre raskeste får poeng."
    ]
  },
  estimat: {
    module: () => require("./mini-estimat"), type: "konkurranse", minutes: 5,
    title: "Estimering", tag: "Minirunde",
    desc: "Gjett tallet. Nærmest fasiten vinner.",
    rules: [
      "Et spørsmål med et tall som svar vises på skjermen.",
      "Skriv inn tallet du tror på mobilen.",
      "Nærmest: +300, nest nærmest: +200, tredje: +100."
    ]
  },
  gruva: {
    module: () => require("./mini-gruva"), type: "strategi", minutes: 2,
    title: "Gruva", tag: "Minirunde",
    desc: "Poengene stiger – men når raser gruva?",
    rules: [
      "Poengverdien stiger hele tiden.",
      "Trykk «Ta poengene» når du vil, og få verdien akkurat da.",
      "Når som helst kan gruva rase. Er du fortsatt inne, får du −500!"
    ]
  },
  bilde: {
    module: () => require("./mini-bilde"), type: "konkurranse", minutes: 4,
    title: "Bildezoom", tag: "Minirunde",
    desc: "Et bilde zoomer sakte ut. Gjett hva det er først.",
    rules: [
      "Et bilde starter ekstremt zoomet inn og zoomer sakte ut.",
      "Skriv hva du tror det er. Du kan gjette flere ganger.",
      "Jo tidligere riktig, jo flere poeng. Feil gir 5 sekunders pause."
    ]
  }
};

/*
  Kategorier til sortering og filtrering i spillvalget.
  format: «lag» (to og to eller lag mot lag) eller «individuell».
  tags: quiz, kreativ, fysisk (skjer i rommet), reaksjon, strategi, bevegelse (gyroskop).
*/
const CATEGORIES = {
  r1: ["lag", ["strategi"]],
  r2: ["individuell", ["quiz", "reaksjon"]],
  r3: ["lag", ["kreativ"]],
  r4: ["lag", ["kreativ", "fysisk"]],
  r5: ["individuell", ["fysisk", "strategi"]],
  r6: ["lag", ["quiz"]],
  r7: ["lag", ["strategi", "fysisk"]],
  r8: ["individuell", ["strategi"]],
  r9: ["individuell", ["quiz", "reaksjon"]],
  r10: ["individuell", ["strategi"]],
  dyr: ["individuell", ["kreativ"]],
  tretti: ["individuell", ["reaksjon"]],
  tenk: ["individuell", ["kreativ"]],
  auksjon: ["individuell", ["strategi"]],
  tegn: ["individuell", ["kreativ"]],
  nynn: ["individuell", ["kreativ", "fysisk"]],
  sekvens: ["individuell", ["reaksjon"]],
  gale: ["individuell", ["quiz", "fysisk"]],
  charades: ["individuell", ["kreativ", "fysisk"]],
  rute: ["individuell", ["quiz"]],
  labyrint: ["lag", ["bevegelse", "fysisk"]],
  balanse: ["individuell", ["bevegelse", "reaksjon"]],
  ballabyrint: ["lag", ["bevegelse"]],
  lyd: ["individuell", ["quiz"]],
  mafia: ["individuell", ["fysisk", "strategi"]],
  bombe: ["individuell", ["strategi"]],
  rodtlys: ["individuell", ["reaksjon"]],
  bokstav: ["lag", ["quiz"]],
  reaksjon: ["individuell", ["reaksjon"]],
  estimat: ["individuell", ["quiz"]],
  gruva: ["individuell", ["strategi", "reaksjon"]],
  bilde: ["individuell", ["quiz"]]
};
Object.entries(CATEGORIES).forEach(([id, [format, tags]]) => {
  if (GAMES[id]) Object.assign(GAMES[id], { format, tags });
});

const ALL_IDS = Object.keys(GAMES);

function categoryOptions(list) {
  return list.map(c => ({ id: c, label: c }));
}

// Hva lederen kan bestemme før spillet. null = ingen valg.
function leaderPowerFor(id) {
  switch (id) {
    case "r2":
    case "r6":
      return { kind: "option", prompt: "Velg spørsmålskategori for neste runde", options: categoryOptions(QUESTION_CATEGORIES) };
    case "r3":
      return { kind: "twoPlayers", prompt: "Velg to spillere som MÅ samarbeide i neste runde" };
    case "r4":
      return { kind: "option", prompt: "Velg ordkategori for forklar-mime", options: categoryOptions(WORD_CATEGORIES) };
    case "r8":
      return { kind: "twoPlayers", prompt: "Velg to figurer som skal duellere mot hverandre" };
    default:
      return null;
  }
}

// Spill som mangler noe for å kunne spilles (f.eks. lydfiler)
function isAvailable(id) {
  if (GAMES[id].paused) return false;
  return !GAMES[id].available || GAMES[id].available();
}

function roundClass(id) {
  return GAMES[id].module();
}

module.exports = { GAMES, ALL_IDS, leaderPowerFor, roundClass, isAvailable };
