/*
  Innhold til Lynrunden og minirundene. Legg gjerne til flere.
*/

// Lynrunden: åpne spørsmål som besvares muntlig. Fasiten vises for hosten.
const LYN_QUESTIONS = [
  { q: "Hva heter Norges kronprins?", a: "Haakon" },
  { q: "Hvor mange ben har et insekt?", a: "6" },
  { q: "Hva er hovedstaden i Spania?", a: "Madrid" },
  { q: "Hvilket år gikk Titanic ned?", a: "1912" },
  { q: "Hva heter verdens høyeste fjell?", a: "Mount Everest" },
  { q: "Hvor mange minutter er det i en time?", a: "60" },
  { q: "Hvilken farge har en sjiraffs tunge?", a: "Blålilla / mørk blå" },
  { q: "Hva heter hovedpersonen i «Zelda»-spillene?", a: "Link" },
  { q: "Hvilket land vant Eurovision i 2023?", a: "Sverige (Loreen)" },
  { q: "Hva kalles en baby-kenguru?", a: "Joey" },
  { q: "Hvor mange strenger har en vanlig gitar?", a: "6" },
  { q: "Hvilket grunnstoff har symbolet O?", a: "Oksygen" },
  { q: "Hva heter Donald Ducks tre nevøer?", a: "Ole, Dole og Doffen" },
  { q: "Hva er 7 ganger 8?", a: "56" },
  { q: "Hva er Norges nasjonaldag?", a: "17. mai" },
  { q: "Hva heter den største byen i Nord-Norge?", a: "Tromsø" },
  { q: "Hvem skrev «Harry Potter»?", a: "J.K. Rowling" },
  { q: "Hva heter den lengste elven i verden (vanlig svar)?", a: "Nilen" },
  { q: "Hvor mange kontinenter er det?", a: "7" },
  { q: "Hva heter Mikke Mus' hund?", a: "Pluto" },
  { q: "Hvilket instrument spilte Ole Bull?", a: "Fiolin" },
  { q: "Hva heter det største landet i verden?", a: "Russland" },
  { q: "Hvor mange spillere er det på et volleyballag på banen?", a: "6" },
  { q: "Hva er det kjemiske symbolet for jern?", a: "Fe" },
  { q: "Hvilken planet har flest kjente måner?", a: "Saturn" },
  { q: "Hva heter Batmans hjemby?", a: "Gotham City" },
  { q: "Hva heter valutaen i Japan?", a: "Yen" },
  { q: "Hvor mange tangenter har et vanlig piano?", a: "88" },
  { q: "Hva heter den norske kongen?", a: "Harald V" },
  { q: "Hvilket dyr er størst: elefant eller blåhval?", a: "Blåhval" },
  { q: "Hva heter Supermanns hjemplanet?", a: "Krypton" },
  { q: "Hvor mange timer er det i en uke?", a: "168" },
  { q: "Hva er hovedstaden i Tyskland?", a: "Berlin" },
  { q: "Hvilken frukt er kjent som «apple» på engelsk?", a: "Eple" },
  { q: "Hva heter skaperen av Microsoft (mest kjent)?", a: "Bill Gates" },
  { q: "Hvor mange grader er en rett vinkel?", a: "90" },
  { q: "Hva heter snømannen i «Frost»?", a: "Olaf" },
  { q: "Hvilket hav ligger Hawaii i?", a: "Stillehavet" },
  { q: "Hva heter hovedstaden i Finland?", a: "Helsingfors / Helsinki" },
  { q: "Hvor mange hjul har en trehjulssykkel?", a: "3" }
];

// Tenk likt: ex = eksempler bots kan svare (ikke vist for spillerne)
const TENK_PROMPTS = [
  { p: "Skriv en frukt", ex: ["banan", "eple", "appelsin", "jordbær"] },
  { p: "Skriv en middagsrett", ex: ["taco", "pizza", "fiskeboller", "lasagne"] },
  { p: "Skriv en sport", ex: ["fotball", "håndball", "ski", "tennis"] },
  { p: "Skriv en farge", ex: ["blå", "rød", "grønn", "gul"] },
  { p: "Skriv et dyr på gården", ex: ["ku", "gris", "sau", "høne"] },
  { p: "Skriv et land i Europa", ex: ["Sverige", "Danmark", "Spania", "Frankrike"] },
  { p: "Skriv en grønnsak", ex: ["gulrot", "brokkoli", "agurk", "potet"] },
  { p: "Skriv et kroppsorgan", ex: ["hjerte", "lunge", "lever", "hjerne"] },
  { p: "Skriv et pålegg", ex: ["brunost", "leverpostei", "skinke", "syltetøy"] },
  { p: "Skriv en superhelt", ex: ["Spider-Man", "Batman", "Superman", "Iron Man"] },
  { p: "Skriv et kjøretøy", ex: ["bil", "buss", "sykkel", "tog"] },
  { p: "Skriv en norsk by", ex: ["Oslo", "Bergen", "Trondheim", "Stavanger"] },
  { p: "Skriv noe du finner på et kjøkken", ex: ["kjøleskap", "komfyr", "kniv", "kaffetrakter"] },
  { p: "Skriv et musikkinstrument", ex: ["gitar", "piano", "trommer", "fiolin"] },
  { p: "Skriv en pizzatopping", ex: ["ost", "pepperoni", "skinke", "ananas"] },
  { p: "Skriv et vær", ex: ["regn", "sol", "snø", "vind"] },
  { p: "Skriv et yrke", ex: ["lege", "lærer", "politi", "kokk"] },
  { p: "Skriv et kortspill", ex: ["poker", "uno", "kabal", "amerikaner"] },
  { p: "Skriv en årstid eller måned", ex: ["sommer", "vinter", "desember", "juli"] },
  { p: "Skriv et tegneseriedyr", ex: ["Donald", "Mikke", "Garfield", "Snoopy"] },
  { p: "Skriv et brettspill", ex: ["Monopol", "Ludo", "sjakk", "Alias"] },
  { p: "Skriv et klesplagg", ex: ["bukse", "genser", "jakke", "sokker"] },
  { p: "Skriv en snacks", ex: ["potetgull", "popcorn", "nøtter", "sjokolade"] },
  { p: "Skriv noe man tar med på stranden", ex: ["håndkle", "solkrem", "parasoll", "bok"] },
  { p: "Skriv et dyr i havet", ex: ["hval", "hai", "delfin", "fisk"] },
  { p: "Skriv en drikke", ex: ["vann", "cola", "kaffe", "melk"] },
  { p: "Skriv et eventyr", ex: ["Askepott", "Snøhvit", "Rødhette", "De tre bukkene Bruse"] },
  { p: "Skriv en julegave", ex: ["sokker", "bok", "parfyme", "gavekort"] },
  { p: "Skriv et tall mellom 1 og 10", ex: ["7", "3", "5", "10"] },
  { p: "Skriv en ting i en skolesekk", ex: ["matpakke", "bok", "penal", "PC"] },
  { p: "Skriv en planet", ex: ["Mars", "Jorden", "Jupiter", "Saturn"] },
  { p: "Skriv et dessert", ex: ["is", "kake", "pudding", "sjokolademousse"] },
  { p: "Skriv et rom i et hus", ex: ["kjøkken", "stue", "soverom", "bad"] },
  { p: "Skriv et sosialt medium", ex: ["Snapchat", "Instagram", "TikTok", "Facebook"] },
  { p: "Skriv noe som er gult", ex: ["sol", "banan", "sitron", "ost"] }
];

// Estimering: a = fasit, unit vises alltid
const ESTIMATES = [
  { q: "Hvor høyt er Eiffeltårnet (med antenner)?", unit: "meter", a: 330 },
  { q: "Hvor høy er Galdhøpiggen?", unit: "meter over havet", a: 2469 },
  { q: "Hvor mange innbyggere har Norge (2024)?", unit: "millioner", a: 5.5 },
  { q: "Hvor lang er Norges kystlinje medregnet fjorder (uten øyer)?", unit: "km", a: 28953 },
  { q: "Hvor langt er det fra Oslo til Bergen i luftlinje?", unit: "km", a: 305 },
  { q: "Hvor mange land er medlem av FN?", unit: "land", a: 193 },
  { q: "Hvor mange kilometer er det fra Lindesnes til Nordkapp i luftlinje?", unit: "km", a: 1518 },
  { q: "Hvor mange dager bruker Mars på en runde rundt sola?", unit: "dager", a: 687 },
  { q: "Hva er temperaturen på overflaten av sola?", unit: "°C", a: 5500 },
  { q: "Hvor mange tenner har et voksent menneske (med visdomstenner)?", unit: "tenner", a: 32 },
  { q: "Hvor høy er Burj Khalifa?", unit: "meter", a: 828 },
  { q: "Hvor lang er Kinamuren (alle deler, ifølge Kina 2012)?", unit: "km", a: 21196 },
  { q: "Hvor mange kilo veier en voksen afrikansk elefant (hann) omtrent?", unit: "kg", a: 6000 },
  { q: "Hvor fort kan en gepard løpe?", unit: "km/t", a: 110 },
  { q: "Hvor mange stater har USA?", unit: "stater", a: 50 },
  { q: "Hvilket år ble Oslo grunnlagt (tradisjonelt)?", unit: "år", a: 1048 },
  { q: "Hvor dypt er Marianergropen?", unit: "meter", a: 10935 },
  { q: "Hvor langt er det fra jorden til månen?", unit: "km", a: 384400 },
  { q: "Hvor mange sekunder er det i et døgn?", unit: "sekunder", a: 86400 },
  { q: "Hvor mange liter blod har et voksent menneske?", unit: "liter", a: 5 },
  { q: "Hvor mange øyer har Norge (inkl. holmer og skjær, ifølge Kartverket)?", unit: "øyer", a: 239057 },
  { q: "Hvor lang er Mjøsa?", unit: "km", a: 117 },
  { q: "Hvor mange ganger har Lionel Messi vunnet Ballon d'Or (per 2024)?", unit: "ganger", a: 8 },
  { q: "Hvor mange år lever en grønlandshai (eldste målte omtrent)?", unit: "år", a: 400 },
  { q: "Hvor høyt er Mount Everest?", unit: "meter", a: 8849 },
  { q: "Hvor mange mennesker bor det i verden (2024)?", unit: "milliarder", a: 8.1 },
  { q: "Hvor mange kalorier er det i en vanlig banan?", unit: "kcal", a: 105 },
  { q: "Hvor mange liter vann rommer et olympisk svømmebasseng?", unit: "liter", a: 2500000 },
  { q: "Hvor gammel ble Henrik Ibsen?", unit: "år", a: 78 },
  { q: "Hvor lang er en fotballbane i VM (FIFA-standard)?", unit: "meter", a: 105 },
  { q: "Hvor mange kilometer er det rundt jorden ved ekvator?", unit: "km", a: 40075 },
  { q: "Hvor mange episoder har «Friends» totalt?", unit: "episoder", a: 236 },
  { q: "Hvor mange minutter varer filmen «Titanic» (1997)?", unit: "minutter", a: 194 },
  { q: "Hvor mange tangenter har et vanlig piano?", unit: "tangenter", a: 88 },
  { q: "Hvor mange kvadratkilometer er Norge (fastlandet)?", unit: "km²", a: 323802 }
];

// Lokkeduer til «Hvem er hvilket dyr?» (og dyr bots kan skrive)
const ANIMALS = [
  "Elefant", "Sjiraff", "Pingvin", "Kenguru", "Flodhest", "Neshorn", "Løve", "Tiger", "Sebra", "Koala",
  "Panda", "Isbjørn", "Ulv", "Rev", "Elg", "Reinsdyr", "Gaupe", "Grevling", "Ekorn", "Pinnsvin",
  "Delfin", "Hai", "Blekksprut", "Krokodille", "Kamel", "Lama", "Papegøye", "Ugle", "Flamingo", "Struts",
  "Skilpadde", "Frosk", "Bever", "Oter", "Sel", "Hval", "Ape", "Gorilla", "Dovendyr", "Vaskebjørn"
];

// Bildezoom: innebygde bilder (emoji). Egne bilder: se README og assets/bilder/bilder.json
const IMAGES = [
  { emoji: "🐘", answers: ["elefant"] },
  { emoji: "🦒", answers: ["sjiraff", "giraff"] },
  { emoji: "🐧", answers: ["pingvin"] },
  { emoji: "🦓", answers: ["sebra", "zebra"] },
  { emoji: "🦔", answers: ["pinnsvin"] },
  { emoji: "🐙", answers: ["blekksprut", "åttearmet blekksprut"] },
  { emoji: "🦩", answers: ["flamingo"] },
  { emoji: "🐢", answers: ["skilpadde"] },
  { emoji: "🦉", answers: ["ugle"] },
  { emoji: "🐝", answers: ["bie", "humle"] },
  { emoji: "🍕", answers: ["pizza", "pizzastykke"] },
  { emoji: "🍔", answers: ["hamburger", "burger"] },
  { emoji: "🍌", answers: ["banan"] },
  { emoji: "🍓", answers: ["jordbær"] },
  { emoji: "🍩", answers: ["donut", "smultring", "doughnut"] },
  { emoji: "🧀", answers: ["ost"] },
  { emoji: "🥐", answers: ["croissant", "horn"] },
  { emoji: "🌮", answers: ["taco"] },
  { emoji: "🍉", answers: ["vannmelon", "melon"] },
  { emoji: "🥕", answers: ["gulrot"] },
  { emoji: "🎸", answers: ["gitar", "el-gitar"] },
  { emoji: "⏰", answers: ["vekkerklokke", "klokke"] },
  { emoji: "🔑", answers: ["nøkkel"] },
  { emoji: "🚲", answers: ["sykkel"] },
  { emoji: "☂️", answers: ["paraply"] },
  { emoji: "🎈", answers: ["ballong"] },
  { emoji: "💡", answers: ["lyspære", "pære"] },
  { emoji: "🧲", answers: ["magnet"] },
  { emoji: "🪑", answers: ["stol"] },
  { emoji: "🚀", answers: ["rakett", "romskip"] },
  { emoji: "🧸", answers: ["bamse", "teddybjørn", "kosebamse"] },
  { emoji: "🗽", answers: ["frihetsgudinnen", "statue of liberty"] },
  { emoji: "🌋", answers: ["vulkan"] },
  { emoji: "🏰", answers: ["slott", "borg"] },
  { emoji: "🎡", answers: ["pariserhjul", "pariser hjul"] },
  { emoji: "🌈", answers: ["regnbue"] },
  { emoji: "⚓", answers: ["anker"] },
  { emoji: "🎩", answers: ["flosshatt", "hatt"] }
];

// Tegn ordet: ting som er mulige å tegne på en mobil
const DRAW_WORDS = [
  "Hus", "Sol", "Bil", "Katt", "Hund", "Fisk", "Tre", "Blomst", "Båt", "Fly", "Sykkel", "Paraply",
  "Snømann", "Gitar", "Briller", "Pizza", "Is", "Kake", "Rakett", "Robot", "Hjerte", "Stjerne",
  "Spøkelse", "Edderkopp", "Slange", "Sjiraff", "Elefant", "Fyrtårn", "Regnbue", "Vulkan",
  "Telefon", "Klokke", "Lampe", "Stol", "Seng", "Tog", "Brannbil", "Helikopter", "Drage", "Krone",
  "Sko", "Hatt", "Banan", "Eple", "Gulrot", "Bok", "Saks", "Nøkkel", "Lyspære", "Ballong"
];

// Nynn sangen: kjente sanger. Første svar er tittelen som vises, resten godtas også.
const SONGS = [
  ["Bæ bæ lille lam"], ["Lisa gikk til skolen"], ["Hjulene på bussen"], ["Bjørnen sover"],
  ["Gubben Noa"], ["Mikkel Rev"], ["Hurra for deg"], ["Ja, vi elsker", "Ja vi elsker dette landet"],
  ["Musevisa", "Nå er det jul igjen og nå er det jul igjen", "Musevisen"], ["Deilig er jorden"],
  ["Jingle Bells"], ["Happy Birthday", "Hurra for deg som fyller ditt år"],
  ["Take On Me"], ["Bohemian Rhapsody"], ["Billie Jean"], ["Dancing Queen"],
  ["Shape of You"], ["Let It Go", "La den gå"], ["We Will Rock You"], ["Smells Like Teen Spirit"],
  ["Africa"], ["Hey Jude"], ["Rolling in the Deep"], ["Despacito"], ["Bad Guy"],
  ["Gangnam Style"], ["Macarena"], ["Fairytale"], ["Seven Nation Army"], ["Mamma Mia"],
  ["Livet er herlig"], ["Kom igjen Lillemor"], ["Nordnorsk julesalme"], ["Vi skal ikkje sove bort sommarnatta"],
  ["Pirates of the Caribbean"], ["Star Wars"], ["Harry Potter"], ["Tetris"], ["Super Mario"]
].map(answers => ({ title: answers[0], answers }));

// Charades: ord og uttrykk som kan fremføres uten lyd
const CHARADES = [
  "Tannbørste", "Paraply", "Fallskjermhopp", "Skiløper", "Dirigent", "Gorilla", "Selfie", "Tryllekunstner",
  "Pizzabaker", "Surfer", "Bowling", "Mumie", "Zombie", "Robot", "Ballettdanser", "Bokser",
  "Fotograf", "Kenguru", "Pingvin", "Sumobryter", "Smøre matpakke", "Skifte bleie", "Spise spaghetti",
  "Bake kake", "Klatre i fjell", "Gå på line", "Mate ender", "Vaske bilen", "Synge i dusjen",
  "Titanic", "Spider-Man", "Harry Potter", "Frost", "Løvenes konge", "Superman", "Sjørøver",
  "Kokk", "Tannlege", "Frisør", "Brannmann", "Astronaut", "Dykker", "Cowboy", "Ridder"
];

// Kun gale svar: enkle spørsmål. Fasiten vises for hosten.
const WRONG_ONLY = [
  { q: "Hvilken farge har gresset?", a: "Grønn" },
  { q: "Hvor mange ben har en hund?", a: "4" },
  { q: "Hva heter Norges hovedstad?", a: "Oslo" },
  { q: "Hva sier kua?", a: "Mø" },
  { q: "Hva er 2 + 2?", a: "4" },
  { q: "Hvilken farge har snø?", a: "Hvit" },
  { q: "Hvor mange dager er det i en uke?", a: "7" },
  { q: "Hva drikker babyer?", a: "Melk" },
  { q: "Hva bruker man for å se?", a: "Øynene" },
  { q: "Hvilken årstid er kaldest?", a: "Vinter" },
  { q: "Hva heter planeten vi bor på?", a: "Jorda" },
  { q: "Hvor mange fingre har man på én hånd?", a: "5" },
  { q: "Hvilket dyr sier voff?", a: "Hund" },
  { q: "Hva er motsatt av varm?", a: "Kald" },
  { q: "Hva legger høna?", a: "Egg" },
  { q: "Hvilken farge har en banan?", a: "Gul" },
  { q: "Hva skinner om dagen?", a: "Sola" },
  { q: "Hva bruker man for å låse opp en dør?", a: "Nøkkel" },
  { q: "Hva er 10 minus 5?", a: "5" },
  { q: "Hvilken måned kommer etter januar?", a: "Februar" },
  { q: "Hva sover man i?", a: "Seng" },
  { q: "Hvilket tall kommer etter 9?", a: "10" },
  { q: "Hva heter det kalde hvite som faller om vinteren?", a: "Snø" },
  { q: "Hvor mange hjul har en sykkel?", a: "2" },
  { q: "Hvilken farge har himmelen en klar dag?", a: "Blå" },
  { q: "Hva spiser man suppe med?", a: "Skje" },
  { q: "Hva heter babyen til en katt?", a: "Kattunge" },
  { q: "Hvilken dag kommer etter fredag?", a: "Lørdag" },
  { q: "Hva bruker fisker for å puste?", a: "Gjeller" },
  { q: "Hva er frossent vann?", a: "Is" }
];

// Bokstavspill: kjente fraser og ordtak (bare bokstaver og mellomrom)
const PHRASES = [
  "Borte bra men hjemme best", "Morgenstund har gull i munn", "Alle gode ting er tre", "Øvelse gjør mester",
  "Liten tue kan velte stort lass", "Bedre sent enn aldri", "Tiden leger alle sår", "Ingen roser uten torner",
  "Når katten er borte danser musene på bordet", "Smi mens jernet er varmt", "Eplet faller ikke langt fra stammen",
  "Ingen ko på isen", "Ut på tur aldri sur", "Det er ingen sak å være stor", "Mange bekker små gjør en stor å",
  "Hvo intet våger intet vinner", "Den som ler sist ler best", "Kjært barn har mange navn", "Snakk om sola",
  "Man skal ikke skue hunden på hårene", "Alle veier fører til Rom", "Den som graver en grav for andre faller selv i den",
  "Det er ikke gull alt som glimrer", "Tomme tønner ramler mest", "Bedre føre var enn etter snar",
  "Mens gresset gror dør kua", "Ord er ikke nok", "Ny kost feier best", "Det kommer en dag i morgen også",
  "Lykken er ikke alltid en dans på roser", "Det er lov å drømme", "Takk for maten", "Gratulerer med dagen",
  "Ha en fin helg", "God jul og godt nytt år", "Ingen er perfekt", "Rom ble ikke bygget på en dag",
  "Dagen derpå", "Sur som en sitron", "Glad som en lerke", "Sterk som en bjørn", "Sliten som en hund"
];

module.exports = { PHRASES, LYN_QUESTIONS, TENK_PROMPTS, ESTIMATES, ANIMALS, IMAGES, DRAW_WORDS, SONGS, CHARADES, WRONG_ONLY };
