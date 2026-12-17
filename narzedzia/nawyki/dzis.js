/* Teraz — „Dziś” na stronie wejściowej: krótkie pytania według pory dnia, słoik sukcesów, lekcje i odpinanie.
   Pory: rano (do 11:00) pytanie o noc, przez cały dzień licznik kawy, wieczorem (od 18:00) sukces i lekcja dnia.
   Pytanie, na które nie było odpowiedzi, zostaje do końca dnia — bez przypominania i wyrzutów.
   Słoik: zapisane sukcesy z tematem. W nieregularnych odstępach (co 1–5 dni, nie częściej niż raz dziennie) Teraz samo
   zachęca, żeby sięgnąć pamięcią po coś z danego okresu życia, a czasem samo pokazuje dawny sukces ze słoika.
   Wzmocnienie nieregularne, ale bez powiadomień, serii dni i pętli „jeszcze raz”: jedno pytanie i jeden cukierek na wizytę.
   Lekcja wraca po tygodniu z pytaniem, czy już przerobiona. Odpinanie: pytanie albo obszar, który dzieje się bez aplikacji;
   po ok. 2 miesiącach regularnych zapisów Teraz pyta, czy odpiąć (Lally i in., 2010: średnio 66 dni, od 18 do 254).
   Dane tylko w przeglądarce: localStorage, klucz solutor.dzis.v1; kopia do pliku i z pliku.
   Do sprawdzenia innej pory: adres z ?pora=rano, ?pora=dzien albo ?pora=wieczor. */
(function () {
  'use strict';

  var KLUCZ = 'solutor.dzis.v1';
  var RANO_DO = 11, WIECZOR_OD = 18;
  var TEMATY = ['praca', 'dom', 'rodzina', 'zdrowie', 'ruch', 'nauka', 'przyjaźń', 'pomoc innym', 'pasja'];
  var OKRESY = [   // pytania do sięgania pamięcią — bez rodzaju gramatycznego
    { id: 'dziecinstwo', pytanie: 'Co z dzieciństwa wspominasz z dumą?' },
    { id: 'szkola', pytanie: 'Co z czasów szkoły wspominasz z dumą?' },
    { id: 'umiejetnosc', pytanie: 'Jaka umiejętność przyszła Ci z trudem, a jednak ją masz?' },
    { id: 'praca', pytanie: 'Co z pierwszej pracy wspominasz z dumą?' },
    { id: 'trudny', pytanie: 'Jaki trudny czas udało Ci się przetrwać?' },
    { id: 'pomoc', pytanie: 'Kiedy Twoja pomoc naprawdę coś komuś zmieniła?' },
    { id: 'dom', pytanie: 'Co w domu albo w rodzinie udało Ci się zbudować?' },
    { id: 'odwaga', pytanie: 'Kiedy strach Cię nie zatrzymał?' },
    { id: 'rece', pytanie: 'Co powstało dzięki Twoim rękom albo głowie?' },
    { id: 'rok', pytanie: 'Co z ostatniego roku wspominasz z dumą?' },
    { id: 'drobne', pytanie: 'Jaka drobna rzecz wyszła Ci ostatnio dobrze?' }
  ];
  var PYTANIA = { sen: 'pytanie o noc', kawa: 'licznik kawy', sukces: 'sukces dnia', lekcja: 'lekcja dnia' };
  var OBSZARY = { jedzenie: 'obszar Jedzenie', ruch: 'obszar Ruch', duch: 'obszar Duch' };
  var SEN = { zle: 'źle', srednio: 'tak sobie', dobrze: 'dobrze' };
  var MIESIACE = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  var DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];

  /* ---------- Pomocnicze ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, klasa, tekst) { var e = document.createElement(tag); if (klasa) e.className = klasa; if (tekst !== undefined) e.textContent = tekst; return e; }
  function kluczDnia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dataDnia(k) { var c = k.split('-').map(Number); return new Date(c[0], c[1] - 1, c[2]); }
  function dodajDni(k, n) { var d = dataDnia(k); d.setDate(d.getDate() + n); return kluczDnia(d); }
  function roznicaDni(a, b) { return Math.round((dataDnia(b) - dataDnia(a)) / 864e5); }
  function dataSlownie(k) { var d = dataDnia(k); return d.getDate() + ' ' + MIESIACE[d.getMonth()] + ' ' + d.getFullYear(); }
  function los(n) { return Math.floor(Math.random() * n); }
  function nowyId() { return Date.now().toString(36) + los(1e6).toString(36); }
  function tekst(v, max) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
  function jestDzien(k) { return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k); }
  function odmiana(n, jeden, kilka, wiele) {
    var d = n % 10, s = n % 100;
    return n + ' ' + (n === 1 ? jeden : d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele);
  }
  function dwaRazy(przycisk, pytanie, akcja) {   // pierwsze stuknięcie pyta, drugie wykonuje
    var napis = null, czas = null;
    przycisk.addEventListener('click', function () {
      if (przycisk.dataset.pyta) { clearTimeout(czas); delete przycisk.dataset.pyta; przycisk.textContent = napis; akcja(); return; }
      napis = przycisk.textContent; przycisk.dataset.pyta = '1'; przycisk.textContent = pytanie;
      czas = setTimeout(function () { delete przycisk.dataset.pyta; przycisk.textContent = napis; }, 5000);
    });
  }

  var dzis = kluczDnia(new Date());
  var pora = (function () {
    var z = (location.search.match(/[?&]pora=(rano|dzien|wieczor)\b/) || [])[1];
    if (z) return z;
    var h = new Date().getHours();
    return h < RANO_DO ? 'rano' : h >= WIECZOR_OD ? 'wieczor' : 'dzien';
  })();

  /* ---------- Dane ---------- */
  function puste() { return { v: 1, dni: {}, sukcesy: [], tematy: [], lekcje: [], odpiete: {}, pytano: {}, zacheta: {} }; }
  function popraw(o) {   // dane z pamięci albo z pliku mogą być stare, uszkodzone lub zmienione ręcznie
    var s = puste();
    if (!o || typeof o !== 'object') return s;
    if (o.dni && typeof o.dni === 'object') Object.keys(o.dni).forEach(function (k) {
      var x = o.dni[k]; if (!jestDzien(k) || !x || typeof x !== 'object') return;
      var y = {};
      if (SEN[x.sen]) y.sen = x.sen;
      var g = Number(x.godz); if (isFinite(g) && g > 0 && g <= 16) y.godz = Math.round(g * 2) / 2;
      var k2 = Number(x.kawa); if (isFinite(k2) && k2 >= 0 && k2 <= 30) y.kawa = Math.round(k2);
      if (x.sukces === true) y.sukces = true;
      if (x.lekcja === true) y.lekcja = true;
      if (Object.keys(y).length) s.dni[k] = y;
    });
    (Array.isArray(o.sukcesy) ? o.sukcesy : []).forEach(function (x) {
      if (!x || !jestDzien(x.d) || !tekst(x.t, 300)) return;
      s.sukcesy.push({ id: tekst(x.id, 40) || nowyId(), d: x.d, t: tekst(x.t, 300), temat: tekst(x.temat, 40) || null, okres: tekst(x.okres, 40) || null });
    });
    (Array.isArray(o.tematy) ? o.tematy : []).forEach(function (t) { t = tekst(t, 40); if (t && s.tematy.indexOf(t) < 0 && TEMATY.indexOf(t) < 0) s.tematy.push(t); });
    (Array.isArray(o.lekcje) ? o.lekcje : []).forEach(function (x) {
      if (!x || !jestDzien(x.d) || !tekst(x.co, 500)) return;
      s.lekcje.push({ id: tekst(x.id, 40) || nowyId(), d: x.d, co: tekst(x.co, 500), brak: tekst(x.brak, 500), nast: tekst(x.nast, 500),
        wraca: jestDzien(x.wraca) ? x.wraca : dodajDni(x.d, 7), przer: jestDzien(x.przer) ? x.przer : null });
    });
    ['odpiete', 'pytano'].forEach(function (pole) {
      if (o[pole] && typeof o[pole] === 'object') Object.keys(o[pole]).forEach(function (k) {
        if ((PYTANIA[k] || OBSZARY[k]) && jestDzien(o[pole][k])) s[pole][k] = o[pole][k];
      });
    });
    var z = o.zacheta;
    if (z && typeof z === 'object') {
      if (jestDzien(z.dzien)) s.zacheta.dzien = z.dzien;
      if (jestDzien(z.nastepna)) s.zacheta.nastepna = z.nastepna;
      if (OKRESY.some(function (x) { return x.id === z.okres; })) s.zacheta.okres = z.okres;
      if (z.zamknieta === true) s.zacheta.zamknieta = true;
      if (jestDzien(z.cukierek)) s.zacheta.cukierek = z.cukierek;
    }
    return s;
  }
  function wczytaj() { try { return popraw(JSON.parse(localStorage.getItem(KLUCZ) || 'null')); } catch (e) { return puste(); } }
  function zapisz() { try { localStorage.setItem(KLUCZ, JSON.stringify(stan)); } catch (e) { /* pamięć niedostępna */ } }
  var stan = wczytaj();
  function dzien() { return stan.dni[dzis] || (stan.dni[dzis] = {}); }

  /* ---------- Formularz sukcesu (wieczór, zachęta, słoik) ---------- */
  function formularzSukcesu(miejsce, opcje) {
    miejsce.textContent = '';
    var pole = el('textarea'); pole.rows = 2; pole.maxLength = 300;
    pole.setAttribute('aria-label', opcje.etykieta || 'Sukces');
    var grupa = el('div', 'kategorie dz-tematy'); grupa.setAttribute('role', 'group'); grupa.setAttribute('aria-label', 'Temat (nieobowiązkowy)');
    var wybrany = null;
    function chip(t) {
      var b = el('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        wybrany = wybrany === t ? null : t;
        grupa.querySelectorAll('button[data-temat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.temat === wybrany)); });
      });
      b.dataset.temat = t; return b;
    }
    TEMATY.concat(stan.tematy).forEach(function (t) { grupa.appendChild(chip(t)); });
    var wlasny = el('button', 'dz-wlasny', '+ własny'); wlasny.type = 'button';
    wlasny.addEventListener('click', function () {
      var w = el('input'); w.type = 'text'; w.maxLength = 40; w.placeholder = 'nowy temat'; w.className = 'dz-nowy-temat';
      w.setAttribute('aria-label', 'Nowy temat');
      grupa.replaceChild(w, wlasny); w.focus();
      function dodaj() {
        var t = tekst(w.value, 40);
        if (t && TEMATY.indexOf(t) < 0 && stan.tematy.indexOf(t) < 0) { stan.tematy.push(t); zapisz(); }
        var b = t ? chip(t) : null;
        grupa.replaceChild(wlasny, w);
        if (b) { if (!grupa.querySelector('button[data-temat="' + CSS.escape(t) + '"]')) grupa.insertBefore(b, wlasny); (grupa.querySelector('button[data-temat="' + CSS.escape(t) + '"]') || b).click(); }
      }
      w.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); dodaj(); } if (e.key === 'Escape') grupa.replaceChild(wlasny, w); });
      w.addEventListener('blur', function () { if (w.parentNode) dodaj(); });
    });
    grupa.appendChild(wlasny);
    var akcje = el('div', 'akcje');
    var przycisk = el('button', 'przycisk glowny', 'Do słoika'); przycisk.type = 'button';
    przycisk.addEventListener('click', function () {
      var t = tekst(pole.value, 300);
      if (!t) { pole.focus(); return; }
      var wpis = { id: nowyId(), d: dzis, t: t, temat: wybrany, okres: opcje.okres || null };
      stan.sukcesy.push(wpis);
      if (opcje.poZapisie) opcje.poZapisie(wpis);
      zapisz(); pole.value = ''; wybrany = null;
      grupa.querySelectorAll('button[data-temat]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
      rysuj();
    });
    akcje.appendChild(przycisk);
    miejsce.appendChild(pole); miejsce.appendChild(grupa); miejsce.appendChild(akcje);
  }

  /* ---------- Zachęta do sięgania pamięcią i cukierek sam z siebie (nieregularnie) ---------- */
  function wybierzOkres() {   // najrzadziej odwiedzany okres, wśród równych losowo — żeby sięgać „dokąd się da”
    var ile = {}; OKRESY.forEach(function (o) { ile[o.id] = 0; });
    stan.sukcesy.forEach(function (s) { if (s.okres && ile[s.okres] !== undefined) ile[s.okres]++; });
    var min = Math.min.apply(null, OKRESY.map(function (o) { return ile[o.id]; }));
    var kandydaci = OKRESY.filter(function (o) { return ile[o.id] === min && o.id !== stan.zacheta.okres; });
    if (!kandydaci.length) kandydaci = OKRESY;
    return kandydaci[los(kandydaci.length)].id;
  }
  function planujZachete() {
    var z = stan.zacheta;
    if (z.dzien === dzis) return;                       // dziś już była (otwarta albo zamknięta)
    if (z.nastepna && z.nastepna > dzis) return;        // jeszcze nie pora
    z.dzien = dzis; z.okres = wybierzOkres(); z.zamknieta = false;
    z.nastepna = dodajDni(dzis, 1 + los(5));            // następna za 1–5 dni, nie wiadomo kiedy
    zapisz();
  }
  function zamknijZachete() { stan.zacheta.zamknieta = true; zapisz(); rysuj(); }
  var cukierekWizyty = null;                            // cukierek sam z siebie: najwyżej jeden na dzień
  function planujCukierek() {
    if (stan.sukcesy.length < 3 || stan.zacheta.cukierek === dzis) return;
    if (stan.zacheta.dzien === dzis && !stan.zacheta.zamknieta) return;   // dziś już jest zachęta — nie dokładamy
    if (Math.random() >= 0.3) return;
    var stare = stan.sukcesy.filter(function (s) { return s.d < dzis; });
    if (!stare.length) return;
    cukierekWizyty = stare[los(stare.length)];
    stan.zacheta.cukierek = dzis; zapisz();
  }
  function opisSukcesu(s) {
    var okres = OKRESY.filter(function (o) { return o.id === s.okres; })[0];
    return [s.temat, okres ? okres.pytanie.replace(/\?$/, '') : null, 'zapisane ' + dataSlownie(s.d)].filter(Boolean).join(' · ');
  }

  /* ---------- Regularność: „czy to już dzieje się samo?” ---------- */
  function regularnieDo() {   // pierwsze pytanie, które od ~2 miesięcy zapisujesz prawie codziennie
    var dni = Object.keys(stan.dni).sort();
    if (!dni.length || roznicaDni(dni[0], dzis) < 60) return null;
    var klucze = Object.keys(PYTANIA);
    for (var i = 0; i < klucze.length; i++) {
      var k = klucze[i];
      if (stan.odpiete[k] || (stan.pytano[k] && roznicaDni(stan.pytano[k], dzis) < 60)) continue;
      var ile = 0;
      for (var n = 1; n <= 60; n++) { var x = stan.dni[dodajDni(dzis, -n)]; if (x && x[k === 'kawa' ? 'kawa' : k] !== undefined) ile++; }
      if (ile >= 50) return k;
    }
    return null;
  }

  /* ---------- Rysowanie ---------- */
  function pokaz(id, tak) { $(id).hidden = !tak; }
  function rysuj() {
    var d = stan.dni[dzis] || {};
    var dd = dataDnia(dzis);
    $('dz-data').textContent = '· ' + DNI[dd.getDay()] + ', ' + dd.getDate() + ' ' + MIESIACE[dd.getMonth()];

    // zachęta (sięgnij pamięcią)
    var z = stan.zacheta, zachetaOtwarta = z.dzien === dzis && !z.zamknieta && z.okres;
    pokaz('dz-zacheta', zachetaOtwarta);
    if (zachetaOtwarta && $('dz-zacheta').dataset.okres !== z.okres) {
      $('dz-zacheta').dataset.okres = z.okres;
      $('dz-zacheta-pytanie').textContent = OKRESY.filter(function (o) { return o.id === z.okres; })[0].pytanie;
      formularzSukcesu($('dz-zacheta-form'), { okres: z.okres, etykieta: 'Twoje wspomnienie', poZapisie: function () { stan.zacheta.zamknieta = true; } });
    }
    // cukierek sam z siebie
    pokaz('dz-cukierek', !!cukierekWizyty);
    if (cukierekWizyty) { $('dz-cukierek-tekst').textContent = '„' + cukierekWizyty.t + '”'; $('dz-cukierek-opis').textContent = opisSukcesu(cukierekWizyty); }

    // lekcja, która wraca
    var wraca = stan.lekcje.filter(function (l) { return !l.przer && l.wraca <= dzis; }).sort(function (a, b) { return a.wraca < b.wraca ? -1 : 1; })[0];
    pokaz('dz-wraca', !!wraca);
    if (wraca) {
      $('dz-wraca').dataset.id = wraca.id;
      $('dz-wraca-kiedy').textContent = 'Lekcja z ' + dataSlownie(wraca.d);
      $('dz-wraca-co').textContent = wraca.co + (wraca.brak ? ' — zabrakło: ' + wraca.brak : '');
      $('dz-wraca-nast').textContent = wraca.nast ? 'Następnym razem: ' + wraca.nast : '';
    }

    // regularność
    var reg = regularnieDo();
    pokaz('dz-regularnie', !!reg);
    if (reg) {
      $('dz-regularnie').dataset.k = reg;
      $('dz-regularnie-pytanie').textContent = 'Od dwóch miesięcy prawie codziennie wypełniasz ' + PYTANIA[reg] + '. Czy to już dzieje się samo, bez zapisywania?';
    }

    // pytania dnia
    var senWidoczny = !stan.odpiete.sen && (pora === 'rano' || !d.sen);
    pokaz('dz-sen', senWidoczny);
    document.querySelectorAll('[data-sen]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.sen === d.sen)); });
    if (document.activeElement !== $('dz-sen-godz')) $('dz-sen-godz').value = d.godz !== undefined ? String(d.godz).replace('.', ',') : '';
    var zleNoce = 0; for (var n = 0; n < 14; n++) { var x = stan.dni[dodajDni(dzis, -n)]; if (x && x.sen === 'zle') zleNoce++; }
    pokaz('dz-sen-uwaga', zleNoce >= 10);

    pokaz('dz-kawa', !stan.odpiete.kawa);
    $('dz-kawa-ile').textContent = d.kawa || 0;

    var wieczor = pora === 'wieczor';
    pokaz('dz-sukces', wieczor && !stan.odpiete.sukces);
    var dzisiejsze = stan.sukcesy.filter(function (s) { return s.d === dzis && !s.okres; });
    pokaz('dz-sukces-zapisany', dzisiejsze.length > 0);
    if (dzisiejsze.length) $('dz-sukces-zapisany').textContent = 'W słoiku z dziś: ' + dzisiejsze.map(function (s) { return '„' + s.t + '”'; }).join(', ');
    pokaz('dz-lekcja', wieczor && !stan.odpiete.lekcja);
    var lekcjaDzis = stan.lekcje.filter(function (l) { return l.d === dzis; });
    pokaz('dz-lekcja-zapisana', lekcjaDzis.length > 0);
    if (lekcjaDzis.length) $('dz-lekcja-zapisana').textContent = 'Zapisana lekcja z dziś wróci ' + dataSlownie(lekcjaDzis[lekcjaDzis.length - 1].wraca) + '.';

    // gdy nie ma o co pytać
    var cokolwiek = ['dz-zacheta', 'dz-cukierek', 'dz-wraca', 'dz-regularnie', 'dz-sen', 'dz-kawa', 'dz-sukces', 'dz-lekcja'].some(function (id) { return !$(id).hidden; });
    var wszystkoOdpiete = Object.keys(PYTANIA).every(function (k) { return stan.odpiete[k]; });
    pokaz('dz-cisza', !cokolwiek);
    $('dz-cisza').textContent = wszystkoOdpiete ? 'Wszystkie pytania odpięte — dzieje się bez aplikacji.'
      : wieczor ? 'Na dziś to wszystko.' : 'Na teraz nic. Wieczorem zapytam o sukces i lekcję dnia.';

    rysujSloik(); rysujLekcje(); rysujOdpiete();
  }

  function rysujSloik() {
    var n = stan.sukcesy.length;
    $('dz-sloik-tytul').textContent = 'Słoik sukcesów · ' + odmiana(n, 'cukierek', 'cukierki', 'cukierków');
    $('dz-wez').hidden = n === 0;
    var tematy = {};
    stan.sukcesy.forEach(function (s) { if (s.temat) tematy[s.temat] = (tematy[s.temat] || 0) + 1; });
    var t = Object.keys(tematy).sort(function (a, b) { return tematy[b] - tematy[a]; });
    $('dz-tematy-suma').textContent = n === 0 ? 'Słoik jest pusty. Pierwszy cukierek może być z dziś albo sprzed lat.'
      : t.length ? 'Tematy: ' + t.map(function (k) { return k + ' ' + tematy[k]; }).join(' · ') : '';
    var lista = $('dz-sloik-lista'); lista.textContent = '';
    stan.sukcesy.slice().reverse().forEach(function (s) {
      var li = el('li');
      li.appendChild(el('span', 'dz-lista-tekst', s.t));
      li.appendChild(el('span', 'dz-lista-opis', opisSukcesu(s)));
      var u = el('button', 'dz-link', 'Usuń'); u.type = 'button';
      dwaRazy(u, 'Usunąć?', function () { stan.sukcesy = stan.sukcesy.filter(function (x) { return x.id !== s.id; }); zapisz(); rysuj(); });
      li.appendChild(u); lista.appendChild(li);
    });
  }

  function rysujLekcje() {
    var w = stan.lekcje.filter(function (l) { return !l.przer; }).length, p = stan.lekcje.length - w;
    $('dz-lekcje-tytul').textContent = 'Lekcje · ' + w + ' w drodze, ' + p + ' przerobion' + (p === 1 ? 'a' : p % 10 >= 2 && p % 10 <= 4 && (p % 100 < 12 || p % 100 > 14) ? 'e' : 'ych');
    var lista = $('dz-lekcje-lista'); lista.textContent = '';
    if (!stan.lekcje.length) { lista.appendChild(el('li', 'dz-pusto', 'Jeszcze nic. Lekcję dnia zapiszesz wieczorem.')); return; }
    stan.lekcje.slice().reverse().forEach(function (l) {
      var li = el('li', l.przer ? 'dz-przerobiona' : '');
      li.appendChild(el('span', 'dz-lista-tekst', l.co));
      if (l.brak) li.appendChild(el('span', 'dz-lista-opis', 'Zabrakło: ' + l.brak));
      if (l.nast) li.appendChild(el('span', 'dz-lista-opis', 'Następnym razem: ' + l.nast));
      li.appendChild(el('span', 'dz-lista-opis', dataSlownie(l.d) + ' · ' + (l.przer ? 'przerobiona ' + dataSlownie(l.przer) : 'wraca ' + dataSlownie(l.wraca))));
      var u = el('button', 'dz-link', 'Usuń'); u.type = 'button';
      dwaRazy(u, 'Usunąć?', function () { stan.lekcje = stan.lekcje.filter(function (x) { return x.id !== l.id; }); zapisz(); rysuj(); });
      li.appendChild(u); lista.appendChild(li);
    });
  }

  function rysujOdpiete() {
    var lista = $('dz-odpiete-lista'); lista.textContent = '';
    var odp = Object.keys(stan.odpiete).length;
    $('dz-odpinanie-tytul').textContent = 'Odpinanie' + (odp ? ' · odpięte: ' + odp : '');
    Object.keys(PYTANIA).concat(Object.keys(OBSZARY)).forEach(function (k) {
      var li = el('li'), od = stan.odpiete[k], nazwa = PYTANIA[k] || OBSZARY[k];
      li.appendChild(el('span', 'dz-lista-tekst', nazwa.charAt(0).toUpperCase() + nazwa.slice(1)));
      li.appendChild(el('span', 'dz-lista-opis', od ? 'odpięte ' + dataSlownie(od) : OBSZARY[k] ? 'łuk na kole' : 'pytanie w Dziś'));
      var b = el('button', 'dz-link', od ? 'Przypnij z powrotem' : 'Odepnij'); b.type = 'button';
      b.addEventListener('click', function () { if (od) delete stan.odpiete[k]; else stan.odpiete[k] = dzis; zapisz(); rysuj(); });
      if (od) li.className = 'dz-odpiete';
      li.appendChild(b); lista.appendChild(li);
    });
    Object.keys(OBSZARY).forEach(function (k) {   // odpięty obszar: łuk zostaje (to wciąż część całości), ale przerywany
      var luk = document.querySelector('.kolo-luk[data-obszar="' + k + '"]');
      if (luk) luk.classList.toggle('odpiety', !!stan.odpiete[k]);
    });
  }

  /* ---------- Zdarzenia ---------- */
  document.querySelectorAll('[data-sen]').forEach(function (b) {
    b.addEventListener('click', function () { var d = dzien(); d.sen = d.sen === b.dataset.sen ? undefined : b.dataset.sen; if (!d.sen) delete d.sen; zapisz(); rysuj(); });
  });
  $('dz-sen-godz').addEventListener('change', function () {
    var d = dzien(), g = Number(String(this.value).replace(',', '.'));
    if (this.value === '' || !isFinite(g) || g <= 0 || g > 16) delete d.godz; else d.godz = Math.round(g * 2) / 2;
    zapisz(); this.blur(); rysuj();
  });
  $('dz-kawa-plus').addEventListener('click', function () { var d = dzien(); d.kawa = Math.min(30, (d.kawa || 0) + 1); zapisz(); rysuj(); });
  $('dz-kawa-minus').addEventListener('click', function () { var d = dzien(); d.kawa = Math.max(0, (d.kawa || 0) - 1); zapisz(); rysuj(); });
  document.querySelectorAll('[data-odepnij]').forEach(function (b) {
    dwaRazy(b, 'Odpiąć? Stuknij jeszcze raz', function () { stan.odpiete[b.dataset.odepnij] = dzis; zapisz(); rysuj(); });
  });
  $('dz-l-zapisz').addEventListener('click', function () {
    var co = tekst($('dz-l-co').value, 500);
    if (!co) { $('dz-l-co').focus(); return; }
    stan.lekcje.push({ id: nowyId(), d: dzis, co: co, brak: tekst($('dz-l-brak').value, 500), nast: tekst($('dz-l-nast').value, 500), wraca: dodajDni(dzis, 7), przer: null });
    dzien().lekcja = true;
    ['dz-l-co', 'dz-l-brak', 'dz-l-nast'].forEach(function (id) { $(id).value = ''; });
    zapisz(); rysuj();
  });
  function lekcjaWraca(przerobiona) {
    var id = $('dz-wraca').dataset.id;
    stan.lekcje.forEach(function (l) { if (l.id === id) { if (przerobiona) l.przer = dzis; else l.wraca = dodajDni(dzis, 7); } });
    zapisz(); rysuj();
  }
  $('dz-wraca-tak').addEventListener('click', function () { lekcjaWraca(true); });
  $('dz-wraca-nie').addEventListener('click', function () { lekcjaWraca(false); });
  $('dz-regularnie-tak').addEventListener('click', function () { var k = $('dz-regularnie').dataset.k; stan.odpiete[k] = dzis; stan.pytano[k] = dzis; zapisz(); rysuj(); });
  $('dz-regularnie-nie').addEventListener('click', function () { stan.pytano[$('dz-regularnie').dataset.k] = dzis; zapisz(); rysuj(); });
  $('dz-zacheta-nie').addEventListener('click', zamknijZachete);
  $('dz-wez').addEventListener('click', function () {   // jeden cukierek na wizytę — bez pętli „jeszcze raz”
    if (!stan.sukcesy.length) return;
    var s = stan.sukcesy[los(stan.sukcesy.length)];
    $('dz-wylosowany-tekst').textContent = '„' + s.t + '”';
    $('dz-wylosowany-opis').textContent = opisSukcesu(s);
    $('dz-wylosowany').hidden = false;
    this.disabled = true; this.textContent = 'Jeden cukierek na raz';
  });

  /* kopia w pliku */
  function komunikat(t, blad) { var k = $('dz-komunikat'); k.textContent = t; k.classList.toggle('blad', !!blad); }
  $('dz-plik-zapisz').addEventListener('click', function () {
    var url = URL.createObjectURL(new Blob([JSON.stringify({ aplikacja: 'solutor-teraz-dzis', v: 1, dane: stan }, null, 2)], { type: 'application/json' }));
    var a = el('a'); a.href = url; a.download = 'teraz-dzis-' + dzis + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    komunikat('Kopia zapisana w pobranych plikach.');
  });
  $('dz-plik-wczytaj').addEventListener('change', function () {
    var plik = this.files && this.files[0]; this.value = '';
    if (!plik) return;
    if (plik.size > 5 * 1024 * 1024) { komunikat('To nie jest kopia Dziś (plik za duży).', true); return; }
    var czytnik = new FileReader();
    czytnik.onload = function () {
      var o; try { o = JSON.parse(czytnik.result); } catch (e) { komunikat('Nie udało się odczytać pliku: to nie jest kopia Dziś.', true); return; }
      if (!o || o.aplikacja !== 'solutor-teraz-dzis' || !o.dane) { komunikat('Nieznany format pliku: to nie jest kopia Dziś.', true); return; }
      var nowy = popraw(o.dane);
      if (!confirm('Zastąpić obecne zapiski Dziś kopią z pliku (' + odmiana(nowy.sukcesy.length, 'sukces', 'sukcesy', 'sukcesów') + ', ' +
        odmiana(nowy.lekcje.length, 'lekcja', 'lekcje', 'lekcji') + ')?')) return;
      stan = nowy; zapisz(); cukierekWizyty = null; $('dz-zacheta').dataset.okres = ''; rysuj();
      komunikat('Wczytano kopię z pliku.');
    };
    czytnik.readAsText(plik);
  });
  dwaRazy($('dz-usun-wszystko'), 'Na pewno? Stuknij jeszcze raz', function () {
    stan = puste();
    try { localStorage.removeItem(KLUCZ); } catch (e) { /* nic */ }
    cukierekWizyty = null; $('dz-zacheta').dataset.okres = '';
    rysuj(); komunikat('Zapiski Dziś usunięte z tej przeglądarki.');
  });

  /* ---------- Start ---------- */
  planujZachete();
  planujCukierek();
  formularzSukcesu($('dz-sukces-form'), { etykieta: 'Co dziś Ci się udało', poZapisie: function () { dzien().sukces = true; } });
  formularzSukcesu($('dz-sloik-form'), { etykieta: 'Sukces do słoika' });
  rysuj();
})();
