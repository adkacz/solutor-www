/* Kuchenny asystent — woda, sól i czas gotowania kasz, ryżu, soczewicy i makaronu, z minutnikiem dwuetapowym.
   Wszystko w przeglądarce. Pamięć (localStorage, własny klucz): ostatni produkt, waga, liczba porcji i stan minutnika;
   dane do szacunku energii — osobny klucz, tylko gdy użytkownik zaznaczy „Zapamiętaj”.
   Wartości odżywcze: USDA FoodData Central (SR Legacy, domena publiczna), liczby przepisane bez zmian, na 100 g.
   Szacunek energii: wzór Mifflina-St Jeora (1990) × zakres PAL z tabeli 5.3 FAO/WHO/UNU (2004). Bez celów i porad.
   Minutnik liczy od godziny końca (nie odejmuje sekund), więc nie spóźnia się, gdy telefon przyhamuje stronę w tle. */
(function () {
  'use strict';

  var KLUCZ = 'solutor.gotowanie.v1';
  var G_SOLI_NA_LYZECZKE = 6;          // płaska łyżeczka soli ≈ 6 g
  var ALARM_CO_MS = 4000, ALARM_ILE = 15;

  // USDA FoodData Central, na 100 g: kcal, białko, tłuszcz, węglowodany ogółem (z błonnikiem), błonnik (null = brak danych).
  var USDA = {
    170685: { opis: 'Buckwheat groats, roasted, dry', pl: 'kasza gryczana prażona, sucha', kcal: 346, b: 11.7, t: 2.71, w: 75.0, bl: 10.3 },
    169702: { opis: 'Millet, raw', pl: 'proso, surowe', kcal: 378, b: 11.0, t: 4.22, w: 72.8, bl: 8.5 },
    170284: { opis: 'Barley, pearled, raw', pl: 'jęczmień perłowy, surowy', kcal: 352, b: 9.91, t: 1.16, w: 77.7, bl: 15.6 },
    170688: { opis: 'Bulgur, dry', pl: 'bulgur, suchy', kcal: 342, b: 12.3, t: 1.33, w: 75.9, bl: 12.5 },
    169699: { opis: 'Couscous, dry', pl: 'kuskus, suchy', kcal: 376, b: 12.8, t: 0.64, w: 77.4, bl: 5.0 },
    169756: { opis: 'Rice, white, long-grain, regular, raw, unenriched', pl: 'ryż biały długoziarnisty, surowy', kcal: 365, b: 7.13, t: 0.66, w: 80.0, bl: 1.3 },
    169703: { opis: 'Rice, brown, long-grain, raw', pl: 'ryż brązowy długoziarnisty, surowy', kcal: 367, b: 7.54, t: 3.2, w: 76.2, bl: 3.6 },
    174284: { opis: 'Lentils, pink or red, raw', pl: 'soczewica różowa lub czerwona, surowa', kcal: 358, b: 23.9, t: 2.17, w: 63.1, bl: 10.8 },
    172420: { opis: 'Lentils, raw', pl: 'soczewica, surowa, bez podziału na odmiany', kcal: 352, b: 24.6, t: 1.06, w: 63.4, bl: 10.7 },
    168927: { opis: 'Pasta, dry, unenriched', pl: 'makaron suszony', kcal: 371, b: 13.0, t: 1.51, w: 74.7, bl: 3.2 },
    169738: { opis: 'Pasta, whole-wheat, dry', pl: 'makaron pełnoziarnisty suszony', kcal: 352, b: 13.9, t: 2.93, w: 73.4, bl: 9.2 },
    169727: { opis: 'Pasta, fresh-refrigerated, plain, as purchased', pl: 'makaron świeży chłodzony, przed gotowaniem', kcal: 288, b: 11.3, t: 2.3, w: 54.7, bl: null }
  };
  // FAO/WHO/UNU 2004, tabela 5.3: zakresy PAL dla trzech trybów życia dorosłych.
  var PAL = { 1: [1.40, 1.69], 2: [1.70, 1.99], 3: [2.00, 2.40] };
  var KLUCZ_PROFIL = 'solutor.gotowanie.profil.v1';

  // woda: ml na 1 g suchego produktu; sol: łyżeczki na 100 g | 'szczypta' | 'koniec' | {naLitr: g soli na litr wody}
  var PRODUKTY = [
    { id: 'kasza_gryczana', kat: 'Kasze', nazwa: 'Gryczana', pelna: 'Kasza gryczana', woda: 2.7, got: 15, odst: 10, sol: 0.5,
      rada: 'Przepłucz na sitku zimną wodą. Wsyp do wrzątku, gotuj na minimalnym ogniu pod przykryciem. Nie mieszaj i nie podnoś pokrywki.', usda: 170685 },
    { id: 'kasza_jaglana', kat: 'Kasze', nazwa: 'Jaglana', pelna: 'Kasza jaglana', woda: 3.0, got: 15, odst: 10, sol: 0.5,
      rada: 'Przed gotowaniem przelej wrzątkiem na sitku albo upraż na sucho — usuwa to goryczkę. Gotuj pod przykryciem bez mieszania.', usda: 169702 },
    { id: 'kasza_jeczmienna', kat: 'Kasze', nazwa: 'Jęczmienna', pelna: 'Kasza jęczmienna (wiejska)', woda: 3.0, got: 18, odst: 10, sol: 0.5,
      rada: 'Wsyp do osolonego wrzątku, gotuj na małym ogniu pod przykryciem bez mieszania.', usda: 170284, uwagaUsda: 'Najbliższy wpis w USDA to jęczmień perłowy; kasza łamana może się nieco różnić.' },
    { id: 'kasza_peczak', kat: 'Kasze', nazwa: 'Pęczak', pelna: 'Kasza pęczak', woda: 3.5, got: 28, odst: 10, sol: 0.5,
      rada: 'Potrzebuje więcej wody i czasu. Przepłucz przed gotowaniem. Dobry do kaszotta.', usda: 170284 },
    { id: 'kasza_bulgur', kat: 'Kasze', nazwa: 'Bulgur', pelna: 'Kasza bulgur', woda: 2.5, got: 15, odst: 10, sol: 0.5,
      rada: 'Gotuj na bardzo małym ogniu pod przykryciem. Rzadko się skleja.', usda: 170688 },
    { id: 'kasza_kuskus', kat: 'Kasze', nazwa: 'Kuskus', pelna: 'Kasza kuskus', woda: 1.3, got: 0, odst: 5, sol: 'szczypta',
      rada: 'Nie gotuj. Wsyp do miski, zalej wrzątkiem albo bulionem, przykryj talerzem na 5 minut i rozdziel widelcem.', usda: 169699 },
    { id: 'ryz_bialy', kat: 'Ryż', nazwa: 'Biały / parboiled', pelna: 'Ryż biały / parboiled', woda: 2.5, got: 15, odst: 10, sol: 0.5,
      rada: 'Wypłucz w zimnej wodzie 2–3 razy, aż woda będzie czysta (mniej skrobi, mniej klejenia). Gotuj pod przykryciem bez mieszania.', usda: 169756, uwagaUsda: 'Ryż parboiled ma w USDA osobny wpis; tu liczby dla zwykłego białego.' },
    { id: 'ryz_basmati', kat: 'Ryż', nazwa: 'Basmati / jaśminowy', pelna: 'Ryż basmati / jaśminowy', woda: 1.9, got: 13, odst: 10, sol: 0.5,
      rada: 'Delikatniejszy, potrzebuje mniej wody. Dokładne płukanie to klucz do sypkości.', usda: 169756, uwagaUsda: 'USDA nie ma osobnego wpisu dla basmati ani jaśminowego; tu liczby dla ryżu białego długoziarnistego.' },
    { id: 'ryz_brazowy', kat: 'Ryż', nazwa: 'Brązowy / dziki', pelna: 'Ryż brązowy / dziki', woda: 3.2, got: 40, odst: 10, sol: 0.5,
      rada: 'Ma twardą łuskę — gotuje się dłużej i w większej ilości wody. Warto namoczyć go 30 minut wcześniej.', usda: 169703, uwagaUsda: 'Liczby dla ryżu brązowego. Ryż dziki ma w USDA inny skład, m.in. 14,7 g białka na 100 g.' },
    { id: 'socz_czerwona', kat: 'Soczewica', nazwa: 'Czerwona / żółta', pelna: 'Soczewica czerwona / żółta', woda: 2.5, got: 12, odst: 0, sol: 'koniec',
      rada: 'Nie sól na początku — stwardnieje. Nie trzeba jej namaczać. Szybko się rozpada: dobra do zup, sosów i past.', usda: 174284 },
    { id: 'socz_zielona', kat: 'Soczewica', nazwa: 'Zielona / brązowa', pelna: 'Soczewica zielona / brązowa', woda: 3.0, got: 28, odst: 0, sol: 'koniec',
      rada: 'Nie sól na początku. Zachowuje kształt po ugotowaniu: dobra do sałatek, gulaszów i farszów.', usda: 172420 },
    { id: 'socz_czarna', kat: 'Soczewica', nazwa: 'Czarna (beluga)', pelna: 'Soczewica czarna (beluga)', woda: 3.0, got: 22, odst: 0, sol: 'koniec',
      rada: 'Nie sól na początku. Zachowuje kształt drobnych ziarenek — dobra do sałatek.', usda: 172420, uwagaUsda: 'USDA nie ma osobnego wpisu dla soczewicy beluga.' },
    { id: 'makaron_pszenny', kat: 'Makarony', nazwa: 'Pszenny suszony', pelna: 'Makaron pszenny suszony', woda: 10, got: 10, odst: 0, sol: { naLitr: 10 },
      rada: 'Duży garnek. Sól wodę dopiero, gdy mocno wrze. Bez oleju w wodzie. Dla al dente skróć czas z opakowania o 1–2 minuty.', usda: 168927 },
    { id: 'makaron_pelnoziarnisty', kat: 'Makarony', nazwa: 'Pełnoziarnisty', pelna: 'Makaron pełnoziarnisty', woda: 10, got: 12, odst: 0, sol: { naLitr: 10 },
      rada: 'Zasada 100 g : 1 l wody : 10 g soli. Bez oleju. Sprawdź miękkość 2 minuty przed czasem z opakowania.', usda: 169738 },
    { id: 'makaron_swiezy', kat: 'Makarony', nazwa: 'Świeży (chłodzony)', pelna: 'Makaron świeży (chłodzony)', woda: 10, got: 3, odst: 0, sol: { naLitr: 10 },
      rada: 'Gotuje się bardzo szybko (2–4 minuty). Od razu po odcedzeniu wymieszaj z sosem.', usda: 169727, uwagaUsda: 'Waga z opakowania, przed gotowaniem.' }
  ];
  var KATEGORIE = ['Kasze', 'Ryż', 'Soczewica', 'Makarony'];

  function $(id) { return document.getElementById(id); }
  function produkt(id) { return PRODUKTY.filter(function (p) { return p.id === id; })[0] || PRODUKTY[0]; }
  function przecinek(x) { return String(x).replace('.', ','); }

  /* ---------- Pamięć przeglądarki ---------- */
  var stan = { kat: 'Kasze', prod: 'kasza_gryczana', waga: 100, porcje: 1 };
  var mt = null;   // minutnik: { prod, etap: 'gotowanie'|'odstawienie', dlugosc, zostalo, koniec, ruszony }
  function wczytaj() {
    try {
      var z = JSON.parse(localStorage.getItem(KLUCZ) || 'null');
      if (z && typeof z === 'object') {
        if (KATEGORIE.indexOf(z.kat) >= 0) stan.kat = z.kat;
        if (PRODUKTY.some(function (p) { return p.id === z.prod; })) stan.prod = z.prod;
        if (typeof z.waga === 'number' && z.waga >= 10 && z.waga <= 2000) stan.waga = z.waga;
        if (typeof z.porcje === 'number' && z.porcje >= 1 && z.porcje <= 12) stan.porcje = Math.round(z.porcje);
        if (z.mt && typeof z.mt === 'object' && PRODUKTY.some(function (p) { return p.id === z.mt.prod; })) mt = z.mt;
      }
    } catch (e) { /* pamięć niedostępna — działamy bez niej */ }
  }
  function zapisz() {
    try { localStorage.setItem(KLUCZ, JSON.stringify({ kat: stan.kat, prod: stan.prod, waga: stan.waga, porcje: stan.porcje, mt: mt })); } catch (e) { /* jak wyżej */ }
  }

  /* ---------- Wybór produktu i wyniki ---------- */
  function rysujWybor() {
    var k = $('kategorie'); k.textContent = '';
    KATEGORIE.forEach(function (nazwa) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = nazwa; b.dataset.kat = nazwa;
      b.setAttribute('aria-pressed', String(nazwa === stan.kat));
      k.appendChild(b);
    });
    var lista = $('produkty'); lista.textContent = '';
    PRODUKTY.filter(function (p) { return p.kat === stan.kat; }).forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.dataset.prod = p.id;
      b.setAttribute('aria-pressed', String(p.id === stan.prod));
      b.appendChild(document.createTextNode(p.nazwa));
      var s = document.createElement('small');
      s.textContent = (p.got > 0 ? p.got + ' min' : 'zalej wrzątkiem') + (p.odst > 0 ? ' + ' + p.odst + ' min pod przykryciem' : '');
      b.appendChild(s);
      lista.appendChild(b);
    });
  }

  function lyzeczki(x) {
    var r = x > 2 ? Math.round(x * 2) / 2 : Math.round(x * 4) / 4;   // duże ilości co pół łyżeczki
    if (r < 0.25) return null;
    var t = przecinek(r);
    if (r % 1) return t + ' łyżeczki';
    if (r === 1) return '1 łyżeczka';
    var d = r % 10, s = r % 100;
    return t + (d >= 2 && d <= 4 && (s < 12 || s > 14) ? ' łyżeczki' : ' łyżeczek');
  }

  function rysujWynik() {
    var p = produkt(stan.prod), w = stan.waga;
    $('kategoria').textContent = p.kat;
    $('nazwa').textContent = p.pelna;
    if (document.activeElement !== $('waga')) $('waga').value = w;
    $('suwak').value = Math.min(500, Math.max(20, w));

    var ml = Math.round(w * p.woda);
    if (p.sol && p.sol.naLitr) {
      var litry = Math.max(1, Math.round(ml / 500) / 2);
      $('woda').textContent = przecinek(litry) + ' l';
      $('woda-pod').textContent = 'ok. 1 l na 100 g';
      var g = Math.round(litry * p.sol.naLitr);
      $('sol').textContent = g + ' g';
      $('sol-pod').textContent = 'ok. ' + (lyzeczki(g / G_SOLI_NA_LYZECZKE) || 'szczypta') + ' (' + p.sol.naLitr + ' g na litr)';
    } else {
      $('woda').textContent = (ml >= 1000 ? Math.round(ml / 10) * 10 : ml) + ' ml';   // miarki kuchenne są w ml
      $('woda-pod').textContent = przecinek(p.woda) + ' ml na 1 g';
      if (p.sol === 'szczypta') { $('sol').textContent = 'szczypta'; $('sol-pod').textContent = 'do wody albo bulionu'; }
      else if (p.sol === 'koniec') { $('sol').textContent = 'pod koniec'; $('sol-pod').textContent = 'do smaku, po ugotowaniu'; }
      else { $('sol').textContent = lyzeczki(w / 100 * p.sol) || 'szczypta'; $('sol-pod').textContent = przecinek(p.sol) + ' łyżeczki na 100 g'; }
    }
    $('czas').textContent = p.got > 0 ? p.got + ' min' : 'bez gotowania';
    $('czas-pod').textContent = p.odst > 0 ? '+ ' + p.odst + ' min pod przykryciem' : 'od zagotowania';
    $('wskazowki').textContent = p.rada;
    rysujOdzywcze();
  }

  /* ---------- Wartości odżywcze (USDA) ---------- */
  function gramy(x) { return przecinek(x < 100 ? Math.round(x * 10) / 10 : Math.round(x)) + ' g'; }   // 11,7 g; 75 g; 113 g

  function rysujOdzywcze() {
    var p = produkt(stan.prod), u = USDA[p.usda], n = stan.porcje, k = stan.waga / 100 / n;
    if (document.activeElement !== $('porcje')) $('porcje').value = n;
    $('odz-co').textContent = stan.waga + ' g produktu' + (n > 1 ? ', na 1 z ' + n + ' porcji' : ', całość');
    var kcal = u.kcal * k;
    $('odz-kcal').textContent = Math.round(kcal) + ' kcal';
    $('odz-bialko').textContent = gramy(u.b * k);
    $('odz-tluszcz').textContent = gramy(u.t * k);
    $('odz-wegle').textContent = gramy(u.w * k);
    $('odz-blonnik').textContent = u.bl === null ? 'brak danych' : gramy(u.bl * k);

    var z = $('odz-zrodlo'); z.textContent = 'Źródło: USDA FoodData Central, wpis „' + u.opis + '” (' + u.pl + '), na 100 g: ' +
      u.kcal + ' kcal, białko ' + przecinek(u.b) + ' g, tłuszcz ' + przecinek(u.t) + ' g, węglowodany ' + przecinek(u.w) + ' g' +
      (u.bl === null ? ', błonnik — brak danych' : ', błonnik ' + przecinek(u.bl) + ' g') + '. ' + (p.uwagaUsda ? p.uwagaUsda + ' ' : '');
    var a = document.createElement('a');
    a.href = 'https://fdc.nal.usda.gov/food-search?type=SR%20Legacy&query=' + encodeURIComponent(u.opis);
    a.textContent = 'Znajdź wpis w bazie USDA (FDC ' + p.usda + ')';
    z.appendChild(a);

    var e = wynikEnergii(), ud = $('odz-udzial');
    if (e && e.max) {
      var od = Math.round(kcal / e.max * 100), doo = Math.round(kcal / e.min * 100);
      ud.textContent = 'Ta porcja to ok. ' + (od === doo ? od : od + '–' + doo) + '% szacowanego dziennego zapotrzebowania z kalkulatora poniżej.';
      ud.hidden = false;
    } else ud.hidden = true;
  }

  /* ---------- Szacunek dziennej energii ---------- */
  function liczba(id) { var v = $(id).value.replace(',', '.'); return v === '' ? null : Number(v); }
  function plec() { var r = document.querySelector('input[name="plec"]:checked'); return r ? r.value : null; }

  // null = nic nie wpisano; { blad } = wpisano za mało albo poza zakresem; { bmr, min, max, pal } = wynik
  function wynikEnergii() {
    var pl = plec(), a = liczba('en-wiek'), h = liczba('en-wzrost'), m = liczba('en-masa'), t = $('en-tryb').value;
    if (!pl && a === null && h === null && m === null && !t) return null;
    if (!pl || a === null || h === null || m === null || !t) return { blad: 'Uzupełnij płeć, wiek, wzrost, masę ciała i tryb życia.' };
    if (!(a >= 19 && a <= 78)) return { blad: 'Wzór wyprowadzono z pomiarów osób w wieku 19–78 lat. Dla innego wieku kalkulator nie liczy.' };
    if (!(h >= 100 && h <= 250) || !(m >= 30 && m <= 300)) return { blad: 'Sprawdź wzrost (100–250 cm) i masę ciała (30–300 kg).' };
    var bmr = 10 * m + 6.25 * h - 5 * a + (pl === 'm' ? 5 : -161), pal = PAL[t];
    return { bmr: bmr, min: bmr * pal[0], max: bmr * pal[1], pal: pal };
  }

  function dziesiatki(x) { return Math.round(x / 10) * 10; }
  function kafel(etykieta, liczba, pod) {
    var d = document.createElement('div'); d.className = 'kafel';
    [['span', 'kafel-etykieta', etykieta], ['b', '', liczba], ['span', 'kafel-pod', pod]].forEach(function (x) {
      var el = document.createElement(x[0]); if (x[1]) el.className = x[1]; el.textContent = x[2]; d.appendChild(el);
    });
    return d;
  }
  function rysujEnergie() {
    var w = $('en-wynik'), e = wynikEnergii();
    w.textContent = '';
    if (e && e.blad) {
      var p = document.createElement('p'); p.className = 'brak'; p.textContent = e.blad; w.appendChild(p);
    } else if (e) {
      var l = document.createElement('div'); l.className = 'liczby';
      l.appendChild(kafel('Przemiana spoczynkowa', 'ok. ' + dziesiatki(e.bmr) + ' kcal', 'na dobę, z wzoru'));
      l.appendChild(kafel('Dzienne zapotrzebowanie', dziesiatki(e.min) + '–' + dziesiatki(e.max) + ' kcal',
        'przemiana × PAL ' + przecinek(e.pal[0].toFixed(2)) + '–' + przecinek(e.pal[1].toFixed(2))));
      w.appendChild(l);
    }
    zapiszProfil();
    rysujOdzywcze();
  }

  function zapiszProfil() {
    try {
      if (!$('en-pamietaj').checked) { localStorage.removeItem(KLUCZ_PROFIL); return; }
      localStorage.setItem(KLUCZ_PROFIL, JSON.stringify({
        plec: plec(), wiek: $('en-wiek').value, wzrost: $('en-wzrost').value, masa: $('en-masa').value, tryb: $('en-tryb').value
      }));
    } catch (e) { /* pamięć niedostępna */ }
  }
  function wczytajProfil() {
    try {
      var z = JSON.parse(localStorage.getItem(KLUCZ_PROFIL) || 'null');
      if (!z || typeof z !== 'object') return;
      if (z.plec === 'k' || z.plec === 'm') document.querySelector('input[name="plec"][value="' + z.plec + '"]').checked = true;
      [['en-wiek', z.wiek], ['en-wzrost', z.wzrost], ['en-masa', z.masa]].forEach(function (x) {
        if (typeof x[1] === 'string' && /^[0-9]{1,3}([.,][0-9])?$/.test(x[1])) $(x[0]).value = x[1];
      });
      if (PAL[z.tryb]) $('en-tryb').value = z.tryb;
      $('en-pamietaj').checked = true;
    } catch (e) { /* jak wyżej */ }
  }

  function ustawWage(v) {
    var n = parseInt(v, 10);
    if (!(n > 0)) return;
    stan.waga = Math.max(10, Math.min(2000, n));
    zapisz(); rysujWynik();
  }

  /* ---------- Minutnik ---------- */
  var tykanie = null, blokada = null, dzwiek = null, alarmPowt = null;

  function nowyMinutnik(p) {
    var etap = p.got > 0 ? 'gotowanie' : 'odstawienie';
    var d = (etap === 'gotowanie' ? p.got : (p.odst || 5)) * 60000;
    mt = { prod: p.id, etap: etap, dlugosc: d, zostalo: d, koniec: null, ruszony: false };
  }
  function pozostalo() { return mt.koniec ? mt.koniec - Date.now() : mt.zostalo; }
  function biegnie() { return !!(mt && mt.koniec); }
  function mmss(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  function rysujMinutnik() {
    var p = produkt(mt.prod), r = pozostalo();
    $('zegar').textContent = mmss(r);
    var e = $('etap');
    e.textContent = mt.etap === 'gotowanie'
      ? (p.odst > 0 ? 'Etap 1: gotowanie' : 'Gotowanie') + ' · ' + p.nazwa
      : (p.got > 0 ? 'Etap 2: pod przykryciem' : 'Pod przykryciem') + ' · ' + p.nazwa;
    e.classList.toggle('odstawienie', mt.etap === 'odstawienie');
    $('start').textContent = biegnie() ? 'Pauza' : (mt.ruszony && r > 0 ? 'Wznów' : 'Start');
    document.querySelector('.minutnik').classList.toggle('biegnie', biegnie());
    $('pomin').hidden = !(mt.etap === 'gotowanie' && p.odst > 0);
    document.title = biegnie() ? mmss(r) + ' · Kuchenny asystent' : 'Kuchenny asystent — Solutor';
  }

  function tik() {
    if (!biegnie()) return;
    if (pozostalo() <= 0) koniecEtapu(true);
    else rysujMinutnik();
  }

  function zapewnijDzwiek() {   // tylko po kliknięciu: przeglądarki nie grają bez gestu użytkownika
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      if (!dzwiek) dzwiek = new A();
      if (dzwiek.state === 'suspended') dzwiek.resume();
    } catch (e) { dzwiek = null; }
  }
  function zagraj() {
    try {
      var gest = !navigator.userActivation || navigator.userActivation.hasBeenActive;   // bez dotknięcia strony przeglądarka i tak zablokuje
      if (navigator.vibrate && gest) navigator.vibrate([220, 120, 220, 120, 300]);
    } catch (e) { /* bez wibracji */ }
    if (!dzwiek) return;
    try {
      var t0 = dzwiek.currentTime;
      [880, 1108.73, 1318.51].forEach(function (f, i) {
        var o = dzwiek.createOscillator(), g = dzwiek.createGain(), t = t0 + i * 0.22;
        o.type = 'sine'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        o.connect(g); g.connect(dzwiek.destination);
        o.start(t); o.stop(t + 0.36);
      });
    } catch (e) { /* bez dźwięku */ }
  }

  function trzymajEkran() {
    if (!('wakeLock' in navigator) || blokada || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (b) {
      blokada = b;
      b.addEventListener('release', function () { blokada = null; });
    }).catch(function () { blokada = null; });
  }
  function puscEkran() { if (blokada) { blokada.release().catch(function () {}); blokada = null; } }

  function start() {
    schowajAlarm();
    zapewnijDzwiek();
    if (mt.zostalo <= 0) mt.zostalo = mt.dlugosc;
    mt.koniec = Date.now() + mt.zostalo;
    mt.ruszony = true;
    clearInterval(tykanie); tykanie = setInterval(tik, 250);
    trzymajEkran(); zapisz(); rysujMinutnik();
  }
  function pauza() {
    mt.zostalo = Math.max(0, mt.koniec - Date.now()); mt.koniec = null;
    clearInterval(tykanie); puscEkran(); zapisz(); rysujMinutnik();
  }

  function koniecEtapu(naZywo) {
    var kiedy = mt.koniec;
    mt.koniec = null; mt.zostalo = 0;
    clearInterval(tykanie); puscEkran(); zapisz(); rysujMinutnik();
    var p = produkt(mt.prod), dalej = mt.etap === 'gotowanie' && p.odst > 0;
    var godz = new Date(kiedy || Date.now());
    var o = naZywo ? '' : ' (o ' + String(godz.getHours()).padStart(2, '0') + ':' + String(godz.getMinutes()).padStart(2, '0') + ')';
    $('alarm-tekst').textContent = (dalej ? 'Koniec gotowania' + o + '. Zdejmij z ognia i zostaw pod przykryciem.' : 'Gotowe' + o + '.');
    $('alarm-dalej').hidden = !dalej;
    $('alarm-dalej').textContent = 'Pod przykryciem: ' + p.odst + ' min';
    $('alarm').hidden = false;
    if (naZywo) {
      var ile = 0; zagraj();
      clearInterval(alarmPowt);
      alarmPowt = setInterval(function () { if (++ile >= ALARM_ILE) clearInterval(alarmPowt); else zagraj(); }, ALARM_CO_MS);
    }
  }
  function schowajAlarm() { $('alarm').hidden = true; clearInterval(alarmPowt); }

  function etapOdstawienia() {
    var p = produkt(mt.prod);
    mt.etap = 'odstawienie'; mt.dlugosc = (p.odst || 5) * 60000; mt.zostalo = mt.dlugosc; mt.koniec = null;
  }

  /* ---------- Zdarzenia ---------- */
  $('kategorie').addEventListener('click', function (e) {
    var b = e.target.closest('[data-kat]'); if (!b) return;
    stan.kat = b.dataset.kat;
    var p = PRODUKTY.filter(function (x) { return x.kat === stan.kat; })[0];
    wybierz(p);
  });
  $('produkty').addEventListener('click', function (e) {
    var b = e.target.closest('[data-prod]'); if (b) wybierz(produkt(b.dataset.prod));
  });
  function wybierz(p) {
    stan.prod = p.id; stan.kat = p.kat;
    // Minutnik idzie za wyborem tylko wtedy, gdy nie został jeszcze uruchomiony — nie gubi trwającego gotowania.
    if (!mt.ruszony) nowyMinutnik(p);
    zapisz(); rysujWybor(); rysujWynik(); rysujMinutnik();
  }
  $('waga').addEventListener('input', function () { ustawWage(this.value); });
  $('waga').addEventListener('change', function () { ustawWage(this.value); this.value = stan.waga; });
  $('suwak').addEventListener('input', function () { ustawWage(this.value); });
  function ustawPorcje(v) {
    var n = parseInt(v, 10);
    if (!(n > 0)) return;
    stan.porcje = Math.max(1, Math.min(12, n));
    zapisz(); rysujOdzywcze();
  }
  $('porcje').addEventListener('input', function () { ustawPorcje(this.value); });
  $('porcje').addEventListener('change', function () { ustawPorcje(this.value); this.value = stan.porcje; });
  ['en-wiek', 'en-wzrost', 'en-masa'].forEach(function (id) { $(id).addEventListener('input', rysujEnergie); });
  $('en-tryb').addEventListener('change', rysujEnergie);
  document.querySelectorAll('input[name="plec"]').forEach(function (r) { r.addEventListener('change', rysujEnergie); });
  $('en-pamietaj').addEventListener('change', zapiszProfil);
  document.querySelectorAll('[data-waga]').forEach(function (b) {
    b.addEventListener('click', function () { ustawWage(b.dataset.waga); });
  });

  $('start').addEventListener('click', function () { if (biegnie()) pauza(); else start(); });
  $('od-nowa').addEventListener('click', function () {
    schowajAlarm(); clearInterval(tykanie); puscEkran();
    nowyMinutnik(produkt(stan.prod)); zapisz(); rysujMinutnik();
  });
  $('pomin').addEventListener('click', function () {
    schowajAlarm(); clearInterval(tykanie); puscEkran();
    etapOdstawienia(); mt.ruszony = true; zapisz(); rysujMinutnik();
  });
  $('minus').addEventListener('click', function () { zmienCzas(-60000); });
  $('plus').addEventListener('click', function () { zmienCzas(60000); });
  function zmienCzas(d) {
    var r = pozostalo();
    if (d < 0 && r <= 60000) return;           // ostatniej minuty nie da się zjechać przypadkiem do zera
    if (biegnie()) mt.koniec += d; else { mt.zostalo = Math.max(0, r + d); mt.ruszony = true; }
    schowajAlarm(); zapisz(); rysujMinutnik();
  }
  $('alarm-ok').addEventListener('click', function () {
    schowajAlarm();
    if (mt.etap === 'gotowanie' && produkt(mt.prod).odst > 0) { etapOdstawienia(); zapisz(); rysujMinutnik(); }
    else { nowyMinutnik(produkt(stan.prod)); zapisz(); rysujMinutnik(); }
  });
  $('alarm-dalej').addEventListener('click', function () { etapOdstawienia(); start(); });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && biegnie()) { tik(); trzymajEkran(); }
  });

  /* ---------- Start ---------- */
  wczytaj();
  wczytajProfil();
  if (!mt) nowyMinutnik(produkt(stan.prod));
  $('ekran').textContent = 'wakeLock' in navigator
    ? 'Gdy minutnik działa, ekran telefonu nie zgaśnie.'
    : 'Ta przeglądarka może wygasić ekran. Minutnik liczy dalej, ale sygnał usłyszysz dopiero po włączeniu ekranu.';
  rysujWybor(); rysujWynik(); rysujMinutnik(); rysujEnergie();
  if (mt.koniec) {
    if (mt.koniec <= Date.now()) koniecEtapu(false);
    else { tykanie = setInterval(tik, 250); trzymajEkran(); }   // dźwięk wróci po pierwszym kliknięciu na stronie
  }
  document.addEventListener('click', zapewnijDzwiek, { once: true });
})();
