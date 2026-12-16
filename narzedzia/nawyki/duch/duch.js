/* Teraz (dawniej Asystent nawyków), Duch — chwila wyciszenia: modlitwa głębi albo medytacja.
   Użytkownik zapisuje własne, nazwane chwile (rodzaj, czas, dzwonki). W trakcie: czarny ekran bez zegara
   (stuknięcie pokazuje go na chwilę), dzwonek misy na początek (1 uderzenie) i koniec (3), przy medytacji
   opcjonalny cichy dzwonek co kilka minut, przy modlitwie głębi chwila przejścia po dzwonku końcowym.
   Zapis bez serii dni: lista chwil i łączny czas w tygodniu; notatka po chwili — opcjonalna.
   Wszystko w przeglądarce (localStorage, własne klucze):
     solutor.duch.v1           chwile i ustawienia (głośność, pytanie o notatkę),
     solutor.duch.historia.v1  zapisane chwile z notatkami,
     solutor.duch.sesja.v1     trwająca chwila — żeby przeładowanie strony jej nie przerwało.
   Zegar liczy od znaczników czasu, więc się nie spóźnia, gdy telefon przyhamuje stronę. */
(function () {
  'use strict';

  var KLUCZ = 'solutor.duch.v1', KLUCZ_HIST = 'solutor.duch.historia.v1', KLUCZ_SESJA = 'solutor.duch.sesja.v1';
  var SPOZNIENIE_MS = 5000;        // dzwonek spóźniony bardziej (strona była wstrzymana) już nie gra
  var PORZUCONA_H = 12;            // chwila otwarta dłużej uznajemy za porzuconą
  var ZEGAR_WIDOCZNY_MS = 5000;
  var GLOSNOSC = { 1: 0.25, 2: 0.5, 3: 0.9 };
  var RODZAJE = { modlitwa: 'modlitwa głębi', medytacja: 'medytacja' };
  var DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];

  /* ---------- Pomocnicze ---------- */
  function $(id) { return document.getElementById(id); }
  function czytaj(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function pisz(k, w) { try { localStorage.setItem(k, JSON.stringify(w)); } catch (e) { /* pamięć niedostępna */ } }
  function usun(k) { try { localStorage.removeItem(k); } catch (e) { /* jak wyżej */ } }
  function kluczDnia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dataDnia(k) { var c = k.split('-').map(Number); return new Date(c[0], c[1] - 1, c[2]); }
  function godzina(ts) { var d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function mmss(s) {
    s = Math.max(0, Math.floor(s));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
  }
  function czasSlownie(s) {
    var m = Math.round(s / 60);
    if (s > 0 && m < 1) return 'niecała minuta';
    if (m < 60) return m + ' min';
    return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
  }
  function odmiana(n, jeden, kilka, wiele) {
    var d = n % 10, s = n % 100;
    return n + ' ' + (n === 1 ? jeden : d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele);
  }
  function calk(v, min, max) { var n = Number(String(v).replace(',', '.')); return isFinite(n) && n >= min && n <= max ? Math.round(n) : null; }
  function el(tag, klasa, tekst) { var e = document.createElement(tag); if (klasa) e.className = klasa; if (tekst !== undefined) e.textContent = tekst; return e; }
  function dwaRazy(przycisk, pytanie, akcja) {
    var tekst = null, czas = null;
    przycisk.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (przycisk.dataset.pyta) { clearTimeout(czas); delete przycisk.dataset.pyta; przycisk.textContent = tekst; akcja(); return; }
      tekst = przycisk.textContent; przycisk.dataset.pyta = '1'; przycisk.textContent = pytanie;
      czas = setTimeout(function () { delete przycisk.dataset.pyta; przycisk.textContent = tekst; }, 5000);
    });
  }

  /* ---------- Chwile, ustawienia, zapis ---------- */
  function domyslne() {
    return [
      { id: 'c1', nazwa: 'Modlitwa głębi', rodzaj: 'modlitwa', min: 20, otwarta: false, wejscie: 20, przejscie: 2, co: 0, slowo: '' },
      { id: 'c2', nazwa: 'Medytacja', rodzaj: 'medytacja', min: 10, otwarta: false, wejscie: 20, przejscie: 0, co: 0, slowo: '' }
    ];
  }
  function popraw(c) {   // dane z localStorage mogą być stare albo zmienione ręcznie
    if (!c || typeof c.id !== 'string' || typeof c.nazwa !== 'string') return null;
    return {
      id: c.id, nazwa: c.nazwa.slice(0, 40),
      rodzaj: c.rodzaj === 'medytacja' ? 'medytacja' : 'modlitwa',
      min: calk(c.min, 1, 120) || 20,
      otwarta: c.rodzaj === 'medytacja' && c.otwarta === true,
      wejscie: [0, 10, 20, 30, 60].indexOf(c.wejscie) >= 0 ? c.wejscie : 20,
      przejscie: [0, 1, 2, 3].indexOf(c.przejscie) >= 0 ? c.przejscie : 2,
      co: [0, 5, 10, 15].indexOf(c.co) >= 0 ? c.co : 0,
      slowo: typeof c.slowo === 'string' ? c.slowo.slice(0, 30) : ''
    };
  }

  var ust = { chwile: domyslne(), wybrana: 'c1', glosnosc: 2, notatka: true };
  var historia = [];

  function wczytaj() {
    var z = czytaj(KLUCZ);
    if (z && typeof z === 'object') {
      if (Array.isArray(z.chwile)) {
        var ch = z.chwile.map(popraw).filter(Boolean);
        if (ch.length) ust.chwile = ch;
      }
      if (typeof z.wybrana === 'string') ust.wybrana = z.wybrana;
      if (GLOSNOSC[z.glosnosc]) ust.glosnosc = z.glosnosc;
      if (typeof z.notatka === 'boolean') ust.notatka = z.notatka;
    }
    if (!wybrana()) ust.wybrana = ust.chwile[0].id;
    var h = czytaj(KLUCZ_HIST);
    if (Array.isArray(h)) historia = h.filter(function (x) { return x && typeof x.d === 'string' && typeof x.ts === 'number' && typeof x.s === 'number'; });
  }
  function zapiszUst() { pisz(KLUCZ, ust); }
  function zapiszHist() { pisz(KLUCZ_HIST, historia); }
  function wybrana() { for (var i = 0; i < ust.chwile.length; i++) if (ust.chwile[i].id === ust.wybrana) return ust.chwile[i]; return null; }

  /* ---------- Formularz chwili ---------- */
  function rysujChwile() {
    var lista = $('ch-lista'); lista.textContent = '';
    ust.chwile.forEach(function (c) {
      var b = el('button', '', c.nazwa || 'Bez nazwy');
      b.type = 'button';
      b.setAttribute('aria-pressed', c.id === ust.wybrana ? 'true' : 'false');
      b.addEventListener('click', function () { ust.wybrana = c.id; zapiszUst(); rysujChwile(); rysujFormularz(); });
      lista.appendChild(b);
    });
  }
  function rysujFormularz() {
    var c = wybrana(), mod = c.rodzaj === 'modlitwa';
    $('ch-nazwa').value = c.nazwa;
    document.querySelectorAll('input[name="rodzaj"]').forEach(function (r) { r.checked = r.value === c.rodzaj; });
    $('ch-min').value = c.min;
    $('ch-min').disabled = c.otwarta;
    $('ch-wejscie').value = String(c.wejscie);
    $('ch-otwarta').checked = c.otwarta;
    $('ch-otwarta-pole').hidden = mod;
    $('ch-slowo').value = c.slowo;
    $('ch-przejscie').value = String(c.przejscie);
    $('ch-co').value = String(c.co);
    $('grupa-modlitwa').hidden = !mod;
    $('grupa-medytacja').hidden = mod;
    $('instr-modlitwa').hidden = !mod;
    $('instr-medytacja').hidden = mod;
    $('ch-usun').hidden = ust.chwile.length < 2;
    $('start').textContent = 'Rozpocznij: ' + (c.nazwa || 'chwila') + ' · ' + (c.otwarta ? 'bez ustalonego czasu' : c.min + ' min');
  }
  function zmien(pole, wartosc) {
    var c = wybrana(); c[pole] = wartosc;
    if (pole === 'rodzaj' && wartosc === 'modlitwa') c.otwarta = false;
    zapiszUst(); rysujFormularz();
    if (pole === 'nazwa') rysujChwile();
  }

  $('ch-nazwa').addEventListener('input', function () { zmien('nazwa', this.value.replace(/\s+/g, ' ').slice(0, 40)); });
  $('ch-nazwa').addEventListener('change', function () {
    var c = wybrana(); c.nazwa = c.nazwa.trim() || 'Moja chwila'; zapiszUst(); rysujChwile(); rysujFormularz();
  });
  document.querySelectorAll('input[name="rodzaj"]').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) zmien('rodzaj', r.value); });
  });
  $('ch-min').addEventListener('change', function () { var n = calk(this.value, 1, 120); zmien('min', n || wybrana().min); });
  $('ch-wejscie').addEventListener('change', function () { zmien('wejscie', Number(this.value)); });
  $('ch-otwarta').addEventListener('change', function () { zmien('otwarta', this.checked); });
  $('ch-slowo').addEventListener('input', function () { var c = wybrana(); c.slowo = this.value.slice(0, 30); zapiszUst(); });
  $('ch-slowo').addEventListener('change', function () { var c = wybrana(); c.slowo = c.slowo.trim(); zapiszUst(); rysujFormularz(); });
  $('ch-przejscie').addEventListener('change', function () { zmien('przejscie', Number(this.value)); });
  $('ch-co').addEventListener('change', function () { zmien('co', Number(this.value)); });

  $('ch-nowa').addEventListener('click', function () {
    var n = ust.chwile.length + 1, nazwa = 'Moja chwila ' + n;
    while (ust.chwile.some(function (c) { return c.nazwa === nazwa; })) nazwa = 'Moja chwila ' + (++n);
    var c = { id: 'c' + Date.now().toString(36), nazwa: nazwa, rodzaj: 'medytacja', min: 10, otwarta: false, wejscie: 20, przejscie: 0, co: 0, slowo: '' };
    ust.chwile.push(c); ust.wybrana = c.id; zapiszUst(); rysujChwile(); rysujFormularz();
    $('ch-nazwa').focus(); $('ch-nazwa').select();
  });
  dwaRazy($('ch-usun'), 'Na pewno? Zapis chwil zostanie', function () {
    if (ust.chwile.length < 2) return;
    ust.chwile = ust.chwile.filter(function (c) { return c.id !== ust.wybrana; });
    ust.wybrana = ust.chwile[0].id; zapiszUst(); rysujChwile(); rysujFormularz();
  });

  /* ---------- Zapis chwil ---------- */
  function poczatekTygodnia(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
  function sumaTygodnia(od) {
    var p = od.getTime(), k = new Date(od.getFullYear(), od.getMonth(), od.getDate() + 7).getTime(), s = 0, n = 0;
    historia.forEach(function (h) { var t = dataDnia(h.d).getTime(); if (t >= p && t < k) { s += h.s; n++; } });
    return { s: s, n: n };
  }
  function rysujHistorie() {
    var od = poczatekTygodnia(new Date()), ten = sumaTygodnia(od),
      pop = sumaTygodnia(new Date(od.getFullYear(), od.getMonth(), od.getDate() - 7));
    var t = $('tydzien'); t.textContent = '';
    t.appendChild(el('b', '', 'Ten tydzień: '));
    t.appendChild(document.createTextNode(ten.n ? czasSlownie(ten.s) + ' w ' + odmiana(ten.n, 'chwili', 'chwilach', 'chwilach') : 'jeszcze nic'));
    if (pop.n) t.appendChild(el('span', 'drobny', ' · poprzedni: ' + czasSlownie(pop.s) + ' w ' + odmiana(pop.n, 'chwili', 'chwilach', 'chwilach')));

    var box = $('historia'); box.textContent = '';
    var posortowane = historia.slice().sort(function (a, b) { return b.ts - a.ts; }).slice(0, 40), dzien = '', ul = null;
    posortowane.forEach(function (h) {
      if (h.d !== dzien) {
        dzien = h.d;
        var d = dataDnia(h.d);
        box.appendChild(el('h3', 'hi-dzien', DNI[d.getDay()] + ', ' + d.getDate() + '.' + String(d.getMonth() + 1).padStart(2, '0')));
        ul = el('ul', 'hi-wpisy'); box.appendChild(ul);
      }
      var li = el('li');
      var gora = el('div', 'hi-gora');
      gora.appendChild(el('span', 'hi-godz', godzina(h.ts)));
      var opis = el('span', 'hi-opis');
      opis.appendChild(el('b', '', h.n || 'Chwila'));
      opis.appendChild(document.createTextNode(' · ' + (RODZAJE[h.r] || '') + ' · ' + czasSlownie(h.s)));
      gora.appendChild(opis);
      var b = el('button', 'przycisk maly hi-usun', 'Usuń');
      b.type = 'button';
      dwaRazy(b, 'Na pewno?', function () {
        historia = historia.filter(function (x) { return x !== h; }); zapiszHist(); rysujHistorie();
      });
      gora.appendChild(b);
      li.appendChild(gora);
      if (h.nt) li.appendChild(el('p', 'hi-notatka', h.nt));
      ul.appendChild(li);
    });
    $('hist-pusto').hidden = historia.length > 0;
    if (historia.length > posortowane.length) box.appendChild(el('p', 'drobny', 'Widać ostatnie ' + posortowane.length + ' chwil; starsze są zapisane i liczą się w sumach tygodni.'));
  }

  /* ---------- Dzwonek misy ---------- */
  var dzwiek = null, blokada = null;
  function zapewnijDzwiek() {   // tylko po stuknięciu: przeglądarki nie grają bez gestu użytkownika
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      if (!dzwiek) dzwiek = new A();
      if (dzwiek.state === 'suspended') dzwiek.resume();
    } catch (e) { dzwiek = null; }
  }
  /* Misa: kilka niecałkowitych składowych o różnym czasie wybrzmiewania, każda z parą lekko rozstrojonych tonów
     (powolne „falowanie” dźwięku). Podstawa ok. 330 Hz — niżej głośnik telefonu prawie nie gra. */
  var SKLADOWE = [[1, 1, 7], [2.76, 0.45, 4.5], [5.4, 0.2, 2.6], [8.93, 0.08, 1.4]];
  function uderzenie(t, sila) {
    var f0 = 330, glosnosc = GLOSNOSC[ust.glosnosc] * sila;
    SKLADOWE.forEach(function (s) {
      [-0.6, 0.6].forEach(function (roz) {
        var o = dzwiek.createOscillator(), g = dzwiek.createGain(), f = f0 * s[0] + roz * s[0];
        o.type = 'sine'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(glosnosc * s[1] * 0.5, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + s[2]);
        o.connect(g); g.connect(dzwiek.destination);
        o.start(t); o.stop(t + s[2] + 0.05);
      });
    });
  }
  function dzwon(ile, sila) {
    if (!dzwiek) return;
    try {
      if (dzwiek.state === 'suspended') dzwiek.resume();
      var t0 = dzwiek.currentTime + 0.05;
      for (var i = 0; i < ile; i++) uderzenie(t0 + i * 4.5, sila);
    } catch (e) { /* bez dźwięku */ }
  }
  function trzymajEkran() {
    if (!('wakeLock' in navigator) || blokada || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (b) {
      blokada = b; b.addEventListener('release', function () { blokada = null; });
    }).catch(function () { blokada = null; });
  }
  function puscEkran() { if (blokada) { blokada.release().catch(function () {}); blokada = null; } }

  /* ---------- Chwila w toku ---------- */
  var se = null, tykanie = null, zegarDo = 0;

  function zapiszSe() { if (se) pisz(KLUCZ_SESJA, se); else usun(KLUCZ_SESJA); }
  /* Granice faz od startu: M — pierwszy dzwonek, E — dzwonek końcowy, P — koniec chwili przejścia. */
  function granice(s) {
    var M = s.start + s.c.wejscie * 1000;
    if (s.c.otwarta) return { M: M, E: Infinity, P: Infinity };
    var E = M + s.c.min * 60000;
    return { M: M, E: E, P: E + (s.c.rodzaj === 'modlitwa' ? s.c.przejscie : 0) * 60000 };
  }
  function dzwonekGdyPora(klucz, kiedy, teraz, ile, sila) {
    if (se.zagrane[klucz] || teraz < kiedy) return;
    se.zagrane[klucz] = 1; zapiszSe();
    if (teraz - kiedy < SPOZNIENIE_MS) dzwon(ile, sila);
  }
  function tik() {
    if (!se || se.koniec) return;
    var teraz = Date.now(), g = granice(se), c = se.c;
    dzwonekGdyPora('start', g.M, teraz, 1, 1);
    if (c.rodzaj === 'medytacja' && c.co && teraz >= g.M) {
      var k = Math.floor((Math.min(teraz, g.E) - g.M) / (c.co * 60000));
      var kiedy = g.M + k * c.co * 60000;
      if (k >= 1 && kiedy < g.E) dzwonekGdyPora('co' + k, kiedy, teraz, 1, 0.45);
    }
    dzwonekGdyPora('koniec', g.E, teraz, 3, 1);
    if (g.P > g.E) dzwonekGdyPora('po', g.P, teraz, 1, 0.45);
    if (teraz >= g.P) { zakoncz(g.P); return; }
    rysujSesje();
  }
  function rysujSesje() {
    var teraz = Date.now(), g = granice(se), c = se.c, faza, tekst = '', zegar;
    $('se-nazwa').textContent = c.nazwa;
    if (se.koniec) {
      faza = 'Koniec';
      var pusta = se.s === 0;
      tekst = pusta ? 'Chwila przerwana przed pierwszym dzwonkiem.' : czasSlownie(se.s) + ' w ciszy.';
      $('se-faza').textContent = faza; $('se-tekst').textContent = tekst;
      $('se-zegar').hidden = true; $('se-po').hidden = false; $('se-koniec').hidden = true;
      $('se-notatka-pole').hidden = !ust.notatka || pusta;
      $('se-zapisz').hidden = pusta;
      $('se-nie').textContent = pusta ? 'Zamknij' : 'Nie zapisuj tej chwili';
      $('sesja').classList.add('po');
      return;
    }
    $('sesja').classList.remove('po');
    $('se-po').hidden = true; $('se-koniec').hidden = false;
    if (!$('se-koniec').dataset.pyta) $('se-koniec').textContent = 'Zakończ';
    if (teraz < g.M) {
      faza = 'Usiądź wygodnie';
      tekst = (c.rodzaj === 'modlitwa' && c.slowo ? 'Twoje słowo: ' + c.slowo + '. ' : '') + 'Za chwilę dzwonek.';
      zegar = 'dzwonek za ' + mmss((g.M - teraz) / 1000 + 0.999);
    } else if (teraz < g.E) {
      faza = 'Trwa';
      zegar = c.otwarta ? mmss((teraz - g.M) / 1000) : 'zostało ' + mmss((g.E - teraz) / 1000 + 0.999);
    } else {
      faza = 'Chwila przejścia';
      tekst = 'Zostań jeszcze w ciszy, z zamkniętymi oczami.';
      zegar = 'zostało ' + mmss((g.P - teraz) / 1000 + 0.999);
    }
    if (!dzwiek || dzwiek.state !== 'running') tekst = (tekst ? tekst + ' ' : '') + 'Stuknij w ekran, żeby dzwonek mógł zagrać.';
    $('se-faza').textContent = faza;
    $('se-tekst').textContent = tekst;
    $('se-zegar').textContent = zegar;
    $('se-zegar').hidden = teraz > zegarDo;
  }
  function uruchom() {
    document.body.classList.add('sesja-trwa');
    $('sesja').hidden = false;
    trzymajEkran();
    clearInterval(tykanie);
    if (!se.koniec) tykanie = setInterval(tik, 250);
    tik(); rysujSesje();
  }
  function start() {
    zapewnijDzwiek();
    var c = wybrana();
    se = { c: JSON.parse(JSON.stringify(c)), start: Date.now(), zagrane: {} };
    zegarDo = 0;
    zapiszSe(); uruchom();
  }
  function zakoncz(kiedy) {
    var g = granice(se), koniec = Math.min(kiedy || Date.now(), g.P);
    se.koniec = koniec;
    se.s = Math.max(0, Math.round((koniec - g.M) / 1000));
    clearInterval(tykanie); tykanie = null;
    zapiszSe(); rysujSesje();
    var cel = se.s === 0 ? 'se-nie' : ust.notatka ? 'se-notatka' : 'se-zapisz';
    setTimeout(function () { $(cel).focus(); }, 50);
  }
  function zamknij(zapisac) {
    if (zapisac && se.s > 0) {
      var nt = $('se-notatka').value.trim().slice(0, 500);
      var wpis = { d: kluczDnia(new Date(se.start)), ts: se.start, n: se.c.nazwa, r: se.c.rodzaj, s: se.s };
      if (ust.notatka && nt) wpis.nt = nt;
      historia.push(wpis); zapiszHist();
    }
    se = null; zapiszSe();
    $('se-notatka').value = '';
    $('sesja').hidden = true;
    document.body.classList.remove('sesja-trwa');
    puscEkran(); rysujHistorie();
  }

  $('start').addEventListener('click', start);
  $('posluchaj').addEventListener('click', function () { zapewnijDzwiek(); dzwon(1, 1); });
  $('sesja').addEventListener('click', function (ev) {   // stuknięcie w ekran pokazuje zegar na chwilę
    if (!se || se.koniec || ev.target.closest('button, textarea, label')) return;
    zapewnijDzwiek();
    zegarDo = Date.now() + ZEGAR_WIDOCZNY_MS; rysujSesje();
  });
  dwaRazy($('se-koniec'), 'Stuknij jeszcze raz, żeby zakończyć', function () { if (se && !se.koniec) zakoncz(); });
  $('se-zapisz').addEventListener('click', function () { zamknij(true); });
  $('se-nie').addEventListener('click', function () { zamknij(false); });
  $('glosnosc').addEventListener('change', function () { ust.glosnosc = Number(this.value); zapiszUst(); });
  $('pytaj-notatka').addEventListener('change', function () { ust.notatka = this.checked; zapiszUst(); });
  dwaRazy($('usun-wszystko'), 'Na pewno? Stuknij jeszcze raz', function () {
    [KLUCZ, KLUCZ_HIST, KLUCZ_SESJA].forEach(usun);
    location.reload();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (se) { tik(); trzymajEkran(); } else rysujHistorie();
  });

  /* ---------- Start strony ---------- */
  wczytaj();
  rysujChwile(); rysujFormularz(); rysujHistorie();
  $('glosnosc').value = String(ust.glosnosc);
  $('pytaj-notatka').checked = ust.notatka;
  $('ekran').textContent = 'wakeLock' in navigator
    ? 'W trakcie chwili ekran telefonu nie zgaśnie sam.'
    : 'Ta przeglądarka może sama wygasić ekran — wtedy dzwonek nie zagra. Wyłącz na ten czas wygaszanie ekranu w ustawieniach telefonu.';
  var zapisana = czytaj(KLUCZ_SESJA);
  if (zapisana && typeof zapisana.start === 'number' && popraw(zapisana.c) && zapisana.zagrane) {
    se = zapisana; se.c = popraw(se.c);
    if (!se.koniec && Date.now() - se.start > PORZUCONA_H * 3600000) { se = null; zapiszSe(); }
    else uruchom();
  }
  document.addEventListener('click', zapewnijDzwiek, { once: true });
})();
