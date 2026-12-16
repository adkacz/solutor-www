/* Teraz (dawniej Asystent nawyków), Ruch — prowadzenie treningu seria po serii.
   Ćwiczenia na powtórzenia (kettlebell: swing, martwy ciąg, przysiad goblet, clean, military press, snatch, wiosłowanie,
   turkish get-up; pompki, przysiady), na czas (deska), tabata i własne.
   Odpoczynek: „do uspokojenia oddechu” (stoper w górę, kolejna seria na przycisk) albo „co pełną minutę”
   (seria startuje sama co ustalony czas, liczy serie aż do zatrzymania).
   Kalorie = MET × masa × czas pracy; MET z 2024 Adult Compendium of Physical Activities.
   Wszystko w przeglądarce (localStorage, własne klucze):
     solutor.ruch.v1           ustawienia: ćwiczenie, plany, ciężary, rodzaj odpoczynku, plan tygodnia, własne ćwiczenia, masa,
     solutor.ruch.historia.v1  zapisane treningi i świadomie odpuszczone dni (Jedzenie czyta stąd kalorie dnia),
     solutor.ruch.trening.v1   trwający trening — żeby przeładowanie strony albo telefon w tle go nie przerwały.
   Zegary liczą od znaczników czasu (nie odejmują sekund), więc nie spóźniają się, gdy telefon przyhamuje stronę. */
(function () {
  'use strict';

  var KLUCZ = 'solutor.ruch.v1', KLUCZ_HIST = 'solutor.ruch.historia.v1', KLUCZ_TR = 'solutor.ruch.trening.v1';
  var KLUCZ_PROFIL_JEDZENIA = 'solutor.gotowanie.profil.v1';
  var PRZYGOTOWANIE_S = 5;            // przed serią na czas: tyle sekund na ustawienie się w pozycji
  var ZMIANA_WSKAZOWKI_MS = 8000;
  var DOBY_TRENINGU_H = 6;            // trening otwarty dłużej uznajemy za porzucony

  var INTENSYWNOSC = {
    lekka: { met: 2.8, kod: '02024' },
    umiarkowana: { met: 3.8, kod: '02022' },
    intensywna: { met: 7.5, kod: '02020' }
  };

  var CWICZENIA = [
    /* Kettlebell: jeden przycisk na górze, pod nim osobne ćwiczenia (grupa 'kb').
       Kolejność: od rozgrzewki i ćwiczeń siłowych do najbardziej technicznych (swing, clean, snatch).
       strony: true — seria to obie ręce po kolei, powtórzenia liczone na stronę, ciężar przerzucony × 2;
       strony: 'w każdą stronę' — to samo, ale strony to kierunki ruchu (Around the World, Halo).
       wariant — odmiana innego ćwiczenia: bez własnego przycisku, wybierana przełącznikiem pod nim. */
    { id: 'kb-atw', grupa: 'kb', nazwa: 'Around the World', rodzaj: 'powt', ciezar: true, strony: 'w każdą stronę', met: 3.5, kod: '02054',
      opis: 'Podawanie odważnika z ręki do ręki wokół bioder — rozgrzewka i pewny chwyt. Powtórzenia liczysz w każdą stronę.',
      plan: { g: { serie: 2, powt: 5 }, t: { serie: 2, powt: 5 } }, kg: 12,
      wsk: ['Biodra i tułów nieruchome — rusza się tylko odważnik.',
        'Brzuch spięty, plecy proste.',
        'Przekładaj odważnik pewnie, nie w biegu.'] },
    { id: 'kb-halo', grupa: 'kb', nazwa: 'Halo', rodzaj: 'powt', ciezar: true, strony: 'w każdą stronę', met: 3.5, kod: '02054',
      opis: 'Krążenie odważnikiem trzymanym oburącz za rogi wokół głowy — rozgrzewka barków. Powtórzenia liczysz w każdą stronę.',
      plan: { g: { serie: 2, powt: 5 }, t: { serie: 2, powt: 5 } }, kg: 8,
      wsk: ['Odważnik blisko głowy, łokcie blisko siebie.',
        'Zepnij brzuch i pośladki — tułów się nie wygina.',
        'Powoli, pełnym kołem.'] },
    { id: 'kb-martwy', grupa: 'kb', nazwa: 'Martwy ciąg', rodzaj: 'powt', ciezar: true, met: 5.0, kod: '02052',
      opis: 'Odważnik między stopami, ruch z bioder — dobry pierwszy krok przed swingiem.',
      plan: { g: { serie: 4, powt: 10 }, t: { serie: 2, powt: 8 } }, kg: 24,
      wsk: ['Biodra w tył, plecy proste, wzrok przed siebie.',
        'Wstajesz, wypychając podłogę stopami — nie ciągniesz plecami.',
        'W górze zepnij pośladki, bez odchylania się do tyłu.'] },
    { id: 'kb-goblet', grupa: 'kb', nazwa: 'Przysiad goblet', rodzaj: 'powt', ciezar: true, met: 5.0, kod: '02052',
      opis: 'Przysiad z odważnikiem trzymanym oburącz przy klatce.',
      plan: { g: { serie: 4, powt: 10 }, t: { serie: 2, powt: 8 } }, kg: 16,
      wsk: ['Na dole łokcie między kolanami.',
        'Pięty na ziemi, kolana idą w kierunku palców stóp.',
        'Odważnik blisko klatki, plecy proste.'] },
    { id: 'kb-wioslowanie', grupa: 'kb', nazwa: 'Wiosłowanie', rodzaj: 'powt', ciezar: true, strony: true, met: 3.5, kod: '02054',
      opis: 'Przyciąganie odważnika w pochyleniu, drugą ręką oparty np. o krzesło. Powtórzenia liczysz na stronę.',
      plan: { g: { serie: 3, powt: 10 }, t: { serie: 2, powt: 8 } }, kg: 16,
      wsk: ['Plecy proste, mniej więcej równolegle do podłogi.',
        'Ciągnij łokciem do biodra, nie do barku.',
        'Nie skręcaj tułowia.'] },
    { id: 'kb-press', grupa: 'kb', nazwa: 'Military Press', rodzaj: 'powt', ciezar: true, strony: true, met: 3.5, kod: '02054',
      opis: 'Wyciskanie nad głowę z pozycji przy barku, na stojąco, jedną ręką. Powtórzenia liczysz na stronę.',
      plan: { g: { serie: 4, powt: 5 }, t: { serie: 2, powt: 5 } }, kg: 12,
      wsk: ['Zepnij pośladki i brzuch — nie odchylaj się do tyłu.',
        'Nadgarstek prosty, przedramię pionowo pod odważnikiem.',
        'W górze ręka prosta przy uchu; opuszczaj pod kontrolą.'] },
    { id: 'kb-getup', grupa: 'kb', nazwa: 'Turkish get-up', rodzaj: 'powt', ciezar: true, strony: true, met: 3.5, kod: '02054',
      opis: 'Wstawanie z leżenia z odważnikiem nad głową i powrót — powoli, etap po etapie. Zacznij lekko albo bez ciężaru. Powtórzenia liczysz na stronę.',
      plan: { g: { serie: 3, powt: 2 }, t: { serie: 2, powt: 1 } }, kg: 12,
      wsk: ['Wzrok na odważniku przez cały czas.',
        'Ręka z odważnikiem prosta i zablokowana.',
        'Powoli — każdy etap pod kontrolą.'] },
    { id: 'swing', grupa: 'kb', nazwa: 'Swing', rodzaj: 'powt', ciezar: true, met: 9.8, kod: '02058',
      opis: 'Swing oburącz. Ruch z bioder, nie z rąk i pleców. W każdej serii zostaw 2–3 powtórzenia zapasu.',
      plan: { g: { serie: 4, powt: 20 }, t: { serie: 2, powt: 15 } }, kg: 16,
      wsk: ['Czekaj na odważnik: cofnij biodra dopiero, gdy przedramiona dotkną ud.',
        'Deska w górze: w szczycie ruchu mocno zepnij pośladki, brzuch i uda.',
        'Luźne barki: ręce to tylko liny, łopatki ściągnięte w dół.'] },
    { id: 'kb-swing1', grupa: 'kb', wariant: 'swing', nazwa: 'Swing jednorącz', rodzaj: 'powt', ciezar: true, strony: true, met: 9.8, kod: '02058',
      opis: 'Swing jedną ręką. Ruch z bioder jak oburącz; nie pozwól, żeby tułów skręcał się za odważnikiem. Powtórzenia liczysz na stronę.',
      plan: { g: { serie: 4, powt: 10 }, t: { serie: 2, powt: 8 } }, kg: 12,
      wsk: ['Barki równo — tułów nie skręca się za odważnikiem.',
        'Wolna ręka blisko ciała albo idzie za ruchem, nie zwisa luźno.',
        'Ruch z bioder, ręka to tylko lina.'] },
    { id: 'kb-clean', grupa: 'kb', nazwa: 'Clean', rodzaj: 'powt', ciezar: true, strony: true, met: 6.0, kod: '02050',
      opis: 'Zarzut odważnika do pozycji przy barku (rack), jedną ręką. Seria to obie ręce po kolei, powtórzenia liczysz na stronę.',
      plan: { g: { serie: 4, powt: 6 }, t: { serie: 2, powt: 5 } }, kg: 16,
      wsk: ['Ruch z bioder jak w swingu, łokieć blisko tułowia.',
        'Odważnik ma się owinąć wokół dłoni — nie może uderzać w przedramię.',
        'Przy barku: nadgarstek prosty, łokieć przy żebrach.'] },
    { id: 'kb-snatch', grupa: 'kb', nazwa: 'Snatch', rodzaj: 'powt', ciezar: true, strony: true, met: 6.0, kod: '02050',
      opis: 'Rwanie: z zamachu jednym ruchem nad głowę, jedną ręką. Najpierw opanuj swing i clean. Powtórzenia liczysz na stronę.',
      plan: { g: { serie: 4, powt: 6 }, t: { serie: 2, powt: 5 } }, kg: 16,
      wsk: ['Ruch z bioder, odważnik prowadź blisko ciała.',
        'W górze wsuń dłoń w uchwyt, żeby odważnik nie uderzał w przedramię.',
        'Gdy technika siada, kończ serię.'] },
    { id: 'pompki', nazwa: 'Pompki', rodzaj: 'powt', met: 6.5, kod: '02057',
      opis: 'Pełny zakres ruchu, ciało w jednej linii. Za trudne? Zacznij od pompek z rękami na podwyższeniu.',
      plan: { g: { serie: 4, powt: 10 }, t: { serie: 2, powt: 8 } },
      wsk: ['Ciało w jednej linii od pięt do głowy — biodra nie opadają.',
        'Łokcie około 45° od tułowia, nie na boki.',
        'Schodź pod kontrolą, wypychaj podłogę od siebie.'] },
    { id: 'przysiady', nazwa: 'Przysiady', rodzaj: 'powt', met: 6.5, kod: '02057',
      opis: 'Bez obciążenia. Schodź tak nisko, jak pozwala technika.',
      plan: { g: { serie: 4, powt: 15 }, t: { serie: 2, powt: 10 } },
      wsk: ['Pięty na ziemi, ciężar na środku stopy.',
        'Kolana idą w kierunku palców stóp.',
        'Plecy proste, klatka do przodu.'] },
    { id: 'deska', nazwa: 'Deska (plank)', rodzaj: 'czas', met: 2.8, kod: '02024',
      opis: 'Seria na czas. Po starcie masz 5 s na ułożenie się, potem zegar odlicza i daje sygnał na koniec.',
      plan: { g: { serie: 3, czas: 30 }, t: { serie: 2, czas: 20 } },
      wsk: ['Łokcie pod barkami.',
        'Zepnij pośladki i brzuch — biodra ani w górę, ani w dół.',
        'Oddychaj spokojnie, nie wstrzymuj oddechu.'] },
    { id: 'tabata', nazwa: 'Tabata', rodzaj: 'tabata', met: 11.0, kod: '02214',
      opis: 'Klasycznie 8 rund: 20 s pracy na pełnej mocy i 10 s przerwy — razem 4 minuty. Bardzo intensywna: tylko po rozgrzewce i z ruchem, który dobrze znasz.',
      wsk: ['Przy zmęczeniu technika siada pierwsza — wybierz prosty ruch.',
        'Pełna moc w pracy, w przerwie tylko oddech.',
        'Bez rozgrzewki nie zaczynaj.'] }
  ];
  var RUCHY_TABATY = ['Przysiady', 'Pajacyki', 'Wspinaczka (mountain climbers)', 'Pompki', 'Burpees', 'Swing (kettlebell)', 'Bieg w miejscu'];
  var GRUPY = { kb: 'Kettlebell' };
  var WSK_WLASNE = ['Ruch pod kontrolą — zostaw 2–3 powtórzenia zapasu.', 'Oddychaj, nie wstrzymuj oddechu.', 'Gdy technika siada, kończ serię.'];

  var LISTA_PRZED = [
    'Od wstania z łóżka minęło co najmniej 45–60 minut (zwykle zalecane przed ćwiczeniami z pochylaniem tułowia).',
    'Rozgrzewka: 10 przysiadów bez ciężaru, kilka skłonów z prostymi plecami, krążenia bioder.',
    'Nic nie boli, plecy nie są sztywne.'
  ];
  var DNI = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

  /* ---------- Pomocnicze ---------- */
  function $(id) { return document.getElementById(id); }
  function czytaj(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function pisz(k, w) { try { localStorage.setItem(k, JSON.stringify(w)); } catch (e) { /* pamięć niedostępna */ } }
  function usun(k) { try { localStorage.removeItem(k); } catch (e) { /* jak wyżej */ } }
  function przecinek(x) { return String(x).replace('.', ','); }
  function kluczDnia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dzis() { return kluczDnia(new Date()); }
  function przesun(k, o) { var c = k.split('-').map(Number); return kluczDnia(new Date(c[0], c[1] - 1, c[2] + o)); }
  function dzienTygodnia(k) { var c = k.split('-').map(Number); return (new Date(c[0], c[1] - 1, c[2]).getDay() + 6) % 7; }
  function godzina(ts) { var d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function calk(v, min, max) { var n = Number(String(v).replace(',', '.')); return isFinite(n) && n >= min && n <= max ? n : null; }
  function odmiana(n, jeden, kilka, wiele) {
    var d = n % 10, s = n % 100;
    return n + ' ' + (n === 1 ? jeden : d >= 2 && d <= 4 && (s < 12 || s > 14) ? kilka : wiele);
  }
  function el(tag, klasa, tekst) { var e = document.createElement(tag); if (klasa) e.className = klasa; if (tekst !== undefined) e.textContent = tekst; return e; }
  function dwaRazy(przycisk, pytanie, akcja) {
    var tekst = null, czas = null;
    przycisk.addEventListener('click', function () {
      if (przycisk.dataset.pyta) { clearTimeout(czas); delete przycisk.dataset.pyta; przycisk.textContent = tekst; akcja(); return; }
      tekst = przycisk.textContent; przycisk.dataset.pyta = '1'; przycisk.textContent = pytanie;
      czas = setTimeout(function () { delete przycisk.dataset.pyta; przycisk.textContent = tekst; }, 5000);
    });
  }

  /* ---------- Ustawienia i historia ---------- */
  var ust = { cw: 'swing', kb: 'swing', masa: '', plany: {}, kg: {}, odp: {}, interwal: {}, tydzien: ['g', 't', 'g', 't', 'g', 'g', 't'],
    tabata: { praca: 20, przerwa: 10, rundy: 8, ruch: 'Przysiady' }, wlasne: [], lista: { d: '', z: [] } };
  var historia = [];
  var typDnia = 'g';

  function wczytaj() {
    var z = czytaj(KLUCZ);
    if (z && typeof z === 'object') {
      ['plany', 'kg', 'odp', 'interwal'].forEach(function (k) { if (z[k] && typeof z[k] === 'object') ust[k] = z[k]; });
      if (typeof z.cw === 'string') ust.cw = z.cw;
      if (typeof z.kb === 'string') ust.kb = z.kb;
      if (typeof z.masa === 'string' && calk(z.masa, 30, 300) !== null) ust.masa = z.masa;
      if (Array.isArray(z.tydzien) && z.tydzien.length === 7) ust.tydzien = z.tydzien.map(function (x) { return x === 't' || x === 'w' ? x : 'g'; });
      if (z.tabata && typeof z.tabata === 'object') {
        ust.tabata.praca = calk(z.tabata.praca, 5, 120) || 20;
        ust.tabata.przerwa = calk(z.tabata.przerwa, 5, 120) || 10;
        ust.tabata.rundy = calk(z.tabata.rundy, 1, 30) || 8;
        if (typeof z.tabata.ruch === 'string') ust.tabata.ruch = z.tabata.ruch === 'Swing z odważnikiem' ? 'Swing (kettlebell)' : z.tabata.ruch;
      }
      if (Array.isArray(z.wlasne)) ust.wlasne = z.wlasne.filter(function (w) {
        return w && typeof w.id === 'string' && typeof w.nazwa === 'string' && (w.rodzaj === 'powt' || w.rodzaj === 'czas') && INTENSYWNOSC[w.int];
      });
      if (z.lista && z.lista.d === dzis() && Array.isArray(z.lista.z)) ust.lista = z.lista;
    }
    if (!ust.masa) {   // podpowiedź z profilu w Jedzeniu (tylko gdy użytkownik go zapamiętał)
      var p = czytaj(KLUCZ_PROFIL_JEDZENIA);
      if (p && typeof p.masa === 'string' && calk(p.masa, 30, 300) !== null) ust.masa = p.masa;
    }
    var h = czytaj(KLUCZ_HIST);
    if (Array.isArray(h)) historia = h.filter(function (x) { return x && typeof x.d === 'string'; });
  }
  function zapiszUst() { pisz(KLUCZ, ust); }
  function zapiszHist() { pisz(KLUCZ_HIST, historia); }

  function wszystkie() {
    return CWICZENIA.concat(ust.wlasne.map(function (w) {
      var i = INTENSYWNOSC[w.int];
      return { id: w.id, nazwa: w.nazwa, rodzaj: w.rodzaj, ciezar: !!w.ciezar, met: i.met, kod: i.kod, wlasne: true,
        opis: 'Twoje ćwiczenie · intensywność ' + w.int + '.', kg: 10,
        plan: { g: { serie: 3, powt: 10, czas: 30 }, t: { serie: 2, powt: 8, czas: 20 } }, wsk: WSK_WLASNE };
    }));
  }
  function cwiczenie(id) { return wszystkie().filter(function (c) { return c.id === id; })[0] || CWICZENIA[0]; }
  function biezace() { return cwiczenie(ust.cw); }
  function plan(c, t) {
    var p = (ust.plany[c.id] || {})[t] || {}, d = c.plan[t];
    return { serie: calk(p.serie, 1, 30) || d.serie, powt: calk(p.powt, 1, 200) || d.powt || 10, czas: calk(p.czas, 5, 600) || d.czas || 30 };
  }
  function kg(c) { return c.ciezar ? (calk(ust.kg[c.id], 1, 100) || c.kg) : null; }
  function odpoczynek(c) { return ust.odp[c.id] === 'minuta' ? 'minuta' : 'oddech'; }
  function interwal(c) { return calk(ust.interwal[c.id], 20, 300) || 60; }
  function masa() { return calk(ust.masa, 30, 300); }
  function kcal(met, sekundy, m) { return m ? met * m * sekundy / 3600 : null; }

  /* ---------- Rysowanie ustawień ---------- */
  function rysujCwiczenia() {
    var box = $('cw-lista'), pod = $('cw-pod'), biez = biezace(), byly = {};
    box.textContent = ''; pod.textContent = '';
    function przycisk(tekst, wcisniety, akcja) {
      var b = el('button', '', tekst); b.type = 'button';
      b.setAttribute('aria-pressed', String(wcisniety));
      b.addEventListener('click', akcja);
      return b;
    }
    wszystkie().forEach(function (c) {
      if (!c.grupa) {
        box.appendChild(przycisk(c.nazwa, c.id === ust.cw, function () { ust.cw = c.id; zapiszUst(); rysujUstawienia(); }));
        return;
      }
      if (!byly[c.grupa]) {   // grupa: jeden przycisk w miejscu pierwszego ćwiczenia, otwiera ostatnio wybrane z grupy
        byly[c.grupa] = true;
        box.appendChild(przycisk(GRUPY[c.grupa], biez.grupa === c.grupa, function () {
          var ost = cwiczenie(ust[c.grupa]);
          ust.cw = ost.grupa === c.grupa ? ost.id : c.id; zapiszUst(); rysujUstawienia();
        }));
      }
      if (biez.grupa === c.grupa && !c.wariant) pod.appendChild(przycisk(c.nazwa, c.id === ust.cw || biez.wariant === c.id, function () {
        ust.cw = c.id; ust[c.grupa] = c.id; zapiszUst(); rysujUstawienia();
      }));
    });
    pod.hidden = !biez.grupa;
    var baza = biez.wariant || biez.id, odmiany = wszystkie().filter(function (c) { return c.wariant === baza; }), wr = $('cw-wariant');
    wr.textContent = ''; wr.hidden = !odmiany.length;
    if (odmiany.length) [cwiczenie(baza)].concat(odmiany).forEach(function (c) {
      wr.appendChild(przycisk(c.wariant ? c.nazwa.replace(cwiczenie(baza).nazwa + ' ', '') : 'oburącz', c.id === ust.cw, function () {
        ust.cw = c.id; if (c.grupa) ust[c.grupa] = c.id; zapiszUst(); rysujUstawienia();
      }));
    });
    if (biez.grupa) pod.setAttribute('aria-label', 'Ćwiczenia: ' + GRUPY[biez.grupa]);
  }
  function strony(s) { return s === true ? 'na stronę' : s; }
  function nazwaPelna(c) { return c.grupa ? GRUPY[c.grupa] + ': ' + c.nazwa : c.nazwa; }

  function rysujUstawienia() {
    var c = biezace();
    rysujCwiczenia();
    $('cw-opis').textContent = c.opis;
    var tab = c.rodzaj === 'tabata';
    $('grupa-dzien').hidden = tab;
    $('grupa-tabata').hidden = !tab;
    $('wl-usun').hidden = !c.wlasne;
    if (tab) {
      $('tb-praca').value = ust.tabata.praca; $('tb-przerwa').value = ust.tabata.przerwa; $('tb-rundy').value = ust.tabata.rundy;
      var s = $('tb-ruch'); s.textContent = '';
      RUCHY_TABATY.forEach(function (r) { var o = el('option', '', r); o.value = r; s.appendChild(o); });
      s.value = RUCHY_TABATY.indexOf(ust.tabata.ruch) >= 0 ? ust.tabata.ruch : RUCHY_TABATY[0];
    } else {
      document.querySelectorAll('#typ-dnia button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.typ === typDnia)); });
      var wt = ust.tydzien[dzienTygodnia(dzis())];
      $('plan-dzis').textContent = 'Dziś w planie: ' + { g: 'dzień główny', t: 'dzień techniczny', w: 'wolne' }[wt];
      var p = plan(c, typDnia);
      $('pl-serie').value = p.serie;
      $('pl-powt').value = p.powt; $('pl-czas').value = p.czas;
      $('pl-powt-pole').hidden = c.rodzaj !== 'powt';
      $('pl-czas-pole').hidden = c.rodzaj !== 'czas';
      $('pl-kg-pole').hidden = !c.ciezar;
      $('pl-powt-pole').firstChild.textContent = c.strony ? 'Powtórzeń ' + strony(c.strony) : 'Powtórzeń w serii';
      if (c.ciezar) $('pl-kg').value = kg(c);
      var o = odpoczynek(c);
      document.querySelector('input[name="odp"][value="' + o + '"]').checked = true;
      $('interwal-pole').hidden = o !== 'minuta';
      $('interwal').value = interwal(c);
      $('pl-serie').closest('label').firstChild.textContent = o === 'minuta' ? 'Serie (cel, licznik idzie dalej)' : 'Serie';
    }
    $('masa').value = ust.masa;
  }

  function zmienPlan(pole, min, max) {
    var c = biezace(), v = calk($('pl-' + pole).value, min, max);
    if (v === null) return;
    ust.plany[c.id] = ust.plany[c.id] || {};
    ust.plany[c.id][typDnia] = ust.plany[c.id][typDnia] || {};
    ust.plany[c.id][typDnia][pole] = v;
    zapiszUst();
  }

  function rysujListe() {
    var box = $('lista-przed'); box.textContent = '';
    LISTA_PRZED.forEach(function (t, i) {
      var l = el('label', 'pole-wyboru'), x = el('input');
      x.type = 'checkbox'; x.checked = ust.lista.z.indexOf(i) >= 0;
      x.addEventListener('change', function () {
        ust.lista = { d: dzis(), z: ust.lista.d === dzis() ? ust.lista.z.filter(function (n) { return n !== i; }) : [] };
        if (x.checked) ust.lista.z.push(i);
        zapiszUst();
      });
      l.appendChild(x); l.appendChild(document.createTextNode(' ' + t));
      box.appendChild(l);
    });
  }

  function rysujTydzien() {
    var box = $('tydzien'); box.textContent = '';
    DNI.forEach(function (n, i) {
      var l = el('label', 'pole'), s = el('select');
      l.appendChild(document.createTextNode(n));
      [['g', 'dzień główny'], ['t', 'dzień techniczny'], ['w', 'wolne']].forEach(function (x) {
        var o = el('option', '', x[1]); o.value = x[0]; s.appendChild(o);
      });
      s.value = ust.tydzien[i];
      s.addEventListener('change', function () { ust.tydzien[i] = s.value; zapiszUst(); rysujUstawienia(); rysujHistorie(); });
      l.appendChild(s); box.appendChild(l);
    });
  }

  /* ---------- Historia i statystyki ---------- */
  function opisWpisu(x) {
    if (x.odpusc) return 'Świadomie odpuszczony dzień (' + (x.powod === 'bol' ? 'ból' : 'zmęczenie') + ')';
    if (x.r === 'tabata') return x.ruch + ' · ' + x.rundy + ' z ' + odmiana(x.plan.rundy, 'rundy', 'rund', 'rund') + ' (' + x.plan.praca + '/' + x.plan.przerwa + ' s)';
    var s = x.serie || [], txt;
    if (x.r === 'czas') txt = s.map(function (y) { return Math.round(y.s) + ' s'; }).join(' + ');
    else {
      var rowne = s.every(function (y) { return y.p === s[0].p; });
      txt = s.length ? (rowne ? s.length + ' × ' + s[0].p : s.map(function (y) { return y.p; }).join(' + ')) : 'bez serii';
    }
    return txt + (x.st === 2 ? ' ' + (x.se || 'na stronę') : '') + (x.kg ? ' · ' + przecinek(x.kg) + ' kg' : '') + (x.tryb === 'minuta' ? ' · co ' + x.interwal + ' s' : '');
  }
  function powtorzenia(x) { return (x.serie || []).reduce(function (a, y) { return a + (y.p || 0); }, 0); }
  function tonaz(x) { return x.kg ? powtorzenia(x) * x.kg * (x.st || 1) : 0; }
  function nazwaWpisu(x) {   // dawne wpisy („Swing z odważnikiem”) pokazujemy pod obecną nazwą ćwiczenia
    var c = wszystkie().filter(function (y) { return y.id === x.cw; })[0];
    return c ? nazwaPelna(c) : x.n;
  }

  function seriaDni() {
    var dni = {};
    historia.forEach(function (x) { dni[x.d] = true; });
    var k = dzis(), n = 0, i = 0;
    if (!dni[k]) k = przesun(k, -1);   // dziś jeszcze bez treningu nie przerywa serii
    for (; i < 3660; i++) {
      if (dni[k]) n++;
      else if (ust.tydzien[dzienTygodnia(k)] !== 'w') break;   // dzień wolny w planie nie przerywa, ale też się nie liczy
      k = przesun(k, -1);
    }
    return n;
  }

  function rysujHistorie() {
    var st = $('statystyki'); st.textContent = '';
    var tr = historia.filter(function (x) { return !x.odpusc; });
    var sumaKcal = 0, bezKcal = false, sumaT = 0, poCw = {};
    tr.forEach(function (x) {
      if (x.kcal === null || x.kcal === undefined) bezKcal = true; else sumaKcal += x.kcal;
      sumaT += tonaz(x);
      var k = x.r === 'tabata' ? 'Tabata' : nazwaWpisu(x);
      poCw[k] = poCw[k] || { powt: 0, s: 0, r: x.r };
      poCw[k].powt += powtorzenia(x);
      poCw[k].s += x.praca || 0;
    });
    function kafel(etykieta, liczba, pod) {
      var d = el('div', 'kafel');
      d.appendChild(el('span', 'kafel-etykieta', etykieta)); d.appendChild(el('b', '', liczba));
      if (pod) d.appendChild(el('span', 'kafel-pod', pod));
      return d;
    }
    var n = seriaDni();
    st.appendChild(kafel('Seria dni', String(n), n === 1 ? 'dzień z rzędu' : 'dni z rzędu'));
    st.appendChild(kafel('Treningi', String(tr.length), ''));
    if (sumaT) st.appendChild(kafel('Przerzucony ciężar', przecinek((sumaT / 1000).toFixed(sumaT < 10000 ? 2 : 1)) + ' t', 'powtórzenia × kg'));
    st.appendChild(kafel('Kalorie', 'ok. ' + Math.round(sumaKcal) + ' kcal', bezKcal ? 'część treningów bez masy ciała' : 'szacunek'));
    Object.keys(poCw).forEach(function (k) {
      var x = poCw[k];
      st.appendChild(kafel(k, x.r === 'powt' ? x.powt + ' powt.' : mmss(x.s), x.r === 'powt' ? 'łącznie' : 'łączny czas pracy'));
    });

    var lista = $('historia'); lista.textContent = '';
    historia.slice().reverse().slice(0, 30).forEach(function (x) {
      var li = el('li');
      var dz = x.d === dzis() ? 'dziś' : x.d === przesun(dzis(), -1) ? 'wczoraj' : x.d.slice(8, 10) + '.' + x.d.slice(5, 7);
      li.appendChild(el('span', 'dz-godz', dz + ' ' + (x.h || '')));
      var o = el('span', 'dz-opis');
      o.appendChild(el('span', 'dz-nazwa', x.odpusc ? 'Odpoczynek' : (x.r === 'tabata' ? 'Tabata' : nazwaWpisu(x)) + (x.przerwany ? ' · przerwany' : '')));
      o.appendChild(el('small', '', opisWpisu(x)));
      li.appendChild(o);
      li.appendChild(el('b', '', x.odpusc ? '' : x.kcal === null || x.kcal === undefined ? '—' : 'ok. ' + Math.round(x.kcal) + ' kcal'));
      var u = el('button', 'przycisk maly', 'Usuń'); u.type = 'button';
      u.setAttribute('aria-label', 'Usuń wpis z ' + dz);
      dwaRazy(u, 'Na pewno?', function () { historia.splice(historia.indexOf(x), 1); zapiszHist(); rysujHistorie(); });
      li.appendChild(u);
      lista.appendChild(li);
    });
    $('hist-pusto').hidden = historia.length > 0;
  }

  /* ---------- Dźwięk, wibracja, ekran ---------- */
  var dzwiek = null, blokada = null;
  function zapewnijDzwiek() {   // tylko po kliknięciu: przeglądarki nie grają bez gestu użytkownika
    try {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      if (!dzwiek) dzwiek = new A();
      if (dzwiek.state === 'suspended') dzwiek.resume();
    } catch (e) { dzwiek = null; }
  }
  function ton(czestotliwosci, dlugosc, glosnosc) {
    if (!dzwiek) return;
    try {
      var t0 = dzwiek.currentTime;
      czestotliwosci.forEach(function (f, i) {
        var o = dzwiek.createOscillator(), g = dzwiek.createGain(), t = t0 + i * (dlugosc * 0.7);
        o.type = 'sine'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(glosnosc, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + dlugosc);
        o.connect(g); g.connect(dzwiek.destination);
        o.start(t); o.stop(t + dlugosc + 0.01);
      });
    } catch (e) { /* bez dźwięku */ }
  }
  function wibruj(w) {
    try {
      var gest = !navigator.userActivation || navigator.userActivation.hasBeenActive;   // bez dotknięcia strony przeglądarka i tak zablokuje
      if (navigator.vibrate && gest) navigator.vibrate(w);
    } catch (e) { /* bez wibracji */ }
  }
  function sygnalStart() { ton([880, 1318.51], 0.3, 0.3); wibruj([250, 100, 250]); }       // praca!
  function sygnalStop() { ton([1318.51, 880], 0.3, 0.25); wibruj(300); }                  // koniec pracy
  function sygnalOdliczanie() { ton([660], 0.12, 0.18); }                                  // 3, 2, 1
  function sygnalKoniec() { ton([880, 1108.73, 1318.51], 0.35, 0.25); wibruj([220, 120, 220, 120, 300]); }

  function trzymajEkran() {
    if (!('wakeLock' in navigator) || blokada || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (b) {
      blokada = b; b.addEventListener('release', function () { blokada = null; });
    }).catch(function () { blokada = null; });
  }
  function puscEkran() { if (blokada) { blokada.release().catch(function () {}); blokada = null; } }

  /* ---------- Trening ---------- */
  var tr = null, tykanie = null, ostatniSygnal = '', podsumowanie = null;

  function zapiszTr() { if (tr) pisz(KLUCZ_TR, tr); else usun(KLUCZ_TR); }

  function startTreningu() {
    zapewnijDzwiek();
    var c = biezace(), teraz = Date.now(), p = c.rodzaj === 'tabata' ? null : plan(c, typDnia);
    tr = { cw: c.id, n: nazwaPelna(c), r: c.rodzaj, st: c.strony ? 2 : 1, se: c.strony ? strony(c.strony) : '', met: c.met, kod: c.kod, typ: typDnia, start: teraz, fazaOd: teraz, serie: [], wsk: c.wsk };
    if (c.rodzaj === 'tabata') {
      tr.tryb = 'tabata'; tr.faza = 'tabata';
      tr.plan = { praca: ust.tabata.praca, przerwa: ust.tabata.przerwa, rundy: ust.tabata.rundy };
      tr.ruch = ust.tabata.ruch;
    } else {
      tr.tryb = odpoczynek(c); tr.interwal = interwal(c);
      tr.plan = { serie: p.serie, powt: p.powt, czas: p.czas };
      tr.kg = kg(c); tr.powtTeraz = p.powt;
      tr.faza = c.rodzaj === 'czas' ? 'gotow' : 'praca';
      if (tr.faza === 'praca' && tr.tryb === 'minuta') sygnalStart();
    }
    ostatniSygnal = '';
    zapiszTr(); uruchom();
  }
  function uruchom() {
    $('trening').hidden = false; document.body.classList.add('trening-trwa');
    clearInterval(tykanie); tykanie = setInterval(tik, 200);
    trzymajEkran(); rysujTrening();
  }

  function nastepnaGranica(od) { var I = tr.interwal * 1000; return tr.start + (Math.floor((od - tr.start) / I) + 1) * I; }

  function sygnalRaz(klucz, f) { if (ostatniSygnal !== klucz) { ostatniSygnal = klucz; f(); } }
  function odliczaj(doKonca, klucz) {   // krótkie piknięcia 3, 2, 1 przed zmianą
    var s = Math.ceil(doKonca / 1000);
    if (s >= 1 && s <= 3) sygnalRaz(klucz + ':' + s, sygnalOdliczanie);
  }

  function stanTabaty(teraz) {
    var P = PRZYGOTOWANIE_S * 1000 * 2, W = tr.plan.praca * 1000, R = tr.plan.przerwa * 1000, N = tr.plan.rundy;
    var t = teraz - tr.start;
    if (t < P) return { faza: 'przygotowanie', runda: 0, doZmiany: P - t, bloku: 0, calosc: t };
    var u = t - P, k = Math.floor(u / (W + R)), w = u - k * (W + R), koniec = N * (W + R) - R;
    if (u >= koniec) return { faza: 'koniec', runda: N, doZmiany: 0, bloku: koniec, calosc: P + koniec };
    if (w < W) return { faza: 'praca', runda: k + 1, doZmiany: W - w, bloku: u, calosc: t };
    return { faza: 'przerwa', runda: k + 1, doZmiany: W + R - w, bloku: u, calosc: t };
  }

  function tik() {
    if (!tr) return;
    var teraz = Date.now();
    if (tr.tryb === 'tabata') {
      var s = stanTabaty(teraz);
      if (s.faza === 'koniec') { sygnalKoniec(); zakonczTrening(false, teraz); return; }
      var klucz = s.faza + s.runda + '|';
      if (ostatniSygnal.indexOf(klucz) !== 0) {   // weszliśmy w nową fazę
        if (s.faza === 'praca') sygnalStart(); else if (s.faza === 'przerwa') sygnalStop();
        ostatniSygnal = klucz;
      }
      odliczaj(s.doZmiany, klucz);
    } else if (tr.faza === 'gotow') {
      var g = tr.fazaOd + PRZYGOTOWANIE_S * 1000;
      odliczaj(g - teraz, 'gotow' + tr.serie.length);
      if (teraz >= g) {
        tr.faza = 'praca'; tr.fazaOd = g;
        if (tr.tryb === 'minuta' && !tr.serie.length) tr.start = g;   // rytm minut liczy się od pierwszej serii
        sygnalStart(); zapiszTr();
      }
    } else if (tr.faza === 'praca' && tr.r === 'czas') {
      var k = tr.fazaOd + tr.plan.czas * 1000;
      odliczaj(k - teraz, 'czas' + tr.serie.length);
      if (teraz >= k) { sygnalStop(); koniecSerii(k); return; }
    } else if (tr.faza === 'odpoczynek' && tr.tryb === 'minuta') {
      var b = nastepnaGranica(tr.fazaOd);
      odliczaj(b - teraz, 'min' + tr.serie.length);
      if (teraz >= b) { tr.faza = 'praca'; tr.fazaOd = b; tr.powtTeraz = tr.plan.powt; sygnalStart(); zapiszTr(); }
    }
    rysujTrening();
  }

  function koniecSerii(kiedy) {
    var s = Math.round((kiedy - tr.fazaOd) / 100) / 10;
    tr.serie.push(tr.r === 'powt' ? { p: tr.powtTeraz, s: s } : { s: s });
    tr.powtTeraz = tr.plan.powt;
    if (tr.tryb === 'oddech' && tr.serie.length >= tr.plan.serie) tr.faza = 'plan';
    else { tr.faza = 'odpoczynek'; tr.fazaOd = kiedy; }
    zapiszTr(); rysujTrening();
  }
  function kolejnaSeria() {
    zapewnijDzwiek();
    tr.faza = tr.r === 'czas' ? 'gotow' : 'praca'; tr.fazaOd = Date.now(); tr.powtTeraz = tr.plan.powt;
    zapiszTr(); rysujTrening();
  }

  function liczTr(teraz) {   // liczniki na żywo i do zapisu
    var m = masa(), praca = 0, powt = 0, rundy = 0, calosc = (teraz - tr.start) / 1000;
    if (tr.tryb === 'tabata') {
      var s = stanTabaty(teraz);
      praca = s.bloku / 1000; calosc = s.calosc / 1000;
      rundy = s.faza === 'koniec' ? tr.plan.rundy : s.faza === 'przerwa' ? s.runda : Math.max(0, s.runda - 1);
    } else {
      tr.serie.forEach(function (x) { praca += x.s; powt += x.p || 0; });
      if (tr.faza === 'praca') praca += (teraz - tr.fazaOd) / 1000;   // trwająca seria liczy się do kalorii na żywo
    }
    return { praca: praca, powt: powt, rundy: rundy, kcal: kcal(tr.met, praca, m), tonaz: tr.kg ? powt * tr.kg * (tr.st || 1) : 0, calosc: Math.max(0, calosc) };
  }

  function zakonczTrening(przerwany, teraz) {
    teraz = teraz || Date.now();
    if (tr.tryb !== 'tabata' && tr.faza === 'praca' && tr.r === 'czas') {   // przerwana deska: liczy się czas, który wytrzymałeś
      var s = (teraz - tr.fazaOd) / 1000;
      if (s >= 3) tr.serie.push({ s: Math.round(s * 10) / 10 });
    }
    if (tr.faza === 'praca' && tr.r === 'powt') tr.faza = 'odpoczynek';   // niezakończona seria na powtórzenia się nie liczy
    var l = liczTr(teraz);
    var cos = tr.tryb === 'tabata' ? l.praca > 0 : tr.serie.length > 0;
    var wpis = null;
    if (cos) {
      wpis = { d: kluczDnia(new Date(tr.start)), h: godzina(tr.start), cw: tr.cw, n: tr.n, r: tr.r, typ: tr.typ, tryb: tr.tryb,
        met: tr.met, kod: tr.kod, praca: Math.round(l.praca), calosc: Math.round(l.calosc),
        kcal: l.kcal === null ? null : Math.round(l.kcal * 10) / 10, przerwany: !!przerwany };
      if (tr.tryb === 'tabata') { wpis.plan = tr.plan; wpis.ruch = tr.ruch; wpis.rundy = l.rundy; }
      else { wpis.serie = tr.serie; wpis.kg = tr.kg; if (tr.st === 2) { wpis.st = 2; wpis.se = tr.se; } if (tr.tryb === 'minuta') wpis.interwal = tr.interwal; }
      historia.push(wpis); zapiszHist();
    }
    podsumowanie = { l: l, przerwany: przerwany, zapisany: !!wpis, n: tr.tryb === 'tabata' ? 'Tabata · ' + tr.ruch : tr.n, r: tr.r, kg: tr.kg, st: tr.st, se: tr.se, serie: tr.serie.length };
    tr = null; zapiszTr();
    clearInterval(tykanie); puscEkran();
    rysujPodsumowanie(); rysujHistorie();
  }

  function zamknijTrening() {
    podsumowanie = null;
    $('trening').hidden = true; document.body.classList.remove('trening-trwa');
    document.title = 'Ruch — Teraz — Solutor';
  }

  function licznikiHTML(l, kgOk, se) {
    var box = $('tr-liczniki'); box.textContent = '';
    function poz(e, w) { var d = el('div'); d.appendChild(el('span', '', e)); d.appendChild(el('b', '', w)); box.appendChild(d); }
    if (l.powt || kgOk) poz(se ? 'Powt. ' + se : 'Powtórzenia', String(l.powt));
    if (kgOk) poz('Ciężar', przecinek(Math.round(l.tonaz)) + ' kg');
    poz('Kalorie', l.kcal === null ? 'podaj masę' : 'ok. ' + Math.round(l.kcal));
    poz('Czas', mmss(l.calosc));
  }

  function rysujTrening() {
    if (!tr) return;
    var teraz = Date.now(), l = liczTr(teraz);
    var zegar = '', faza = '', seria = '', podp = '', glowny = '', drugi = '', koniec = '', ciemny = false, wskazowka = '';
    var wsk = tr.wsk[Math.floor(teraz / ZMIANA_WSKAZOWKI_MS) % tr.wsk.length];
    $('tr-cw').textContent = tr.tryb === 'tabata' ? 'Tabata · ' + tr.ruch : tr.n;
    if (tr.tryb === 'tabata') {
      var s = stanTabaty(teraz);
      seria = s.runda ? 'Runda ' + s.runda + ' z ' + tr.plan.rundy : odmiana(tr.plan.rundy, 'runda', 'rundy', 'rund');
      faza = { przygotowanie: 'Przygotuj się', praca: 'Praca', przerwa: 'Przerwa' }[s.faza];
      zegar = mmss(Math.ceil(s.doZmiany / 1000));
      podp = s.faza === 'praca' ? 'Pełna moc.' : s.faza === 'przerwa' ? 'Oddychaj. Za chwilę kolejna runda.' : 'Zaczynamy za chwilę.';
      ciemny = s.faza !== 'praca';
      wskazowka = s.faza === 'praca' ? '' : wsk;
      koniec = 'Zakończ trening';
    } else {
      seria = tr.tryb === 'minuta' ? 'Seria ' + (tr.serie.length + (tr.faza === 'praca' || tr.faza === 'gotow' ? 1 : 0)) + ' · co ' + tr.interwal + ' s'
        : (function () {
          var w = tr.faza === 'praca' || tr.faza === 'gotow', n = tr.serie.length + (w ? 1 : 0);
          if (!w) return 'Za Tobą ' + n + (n <= tr.plan.serie ? ' z ' + tr.plan.serie : ' · plan: ' + tr.plan.serie);
          return 'Seria ' + n + (n <= tr.plan.serie ? ' z ' + tr.plan.serie : ' · ponad plan');
        })();
      if (tr.faza === 'gotow') {
        faza = 'Przygotuj się'; zegar = mmss(Math.ceil((tr.fazaOd + PRZYGOTOWANIE_S * 1000 - teraz) / 1000));
        podp = 'Ustaw się w pozycji — zegar ruszy sam.'; wskazowka = wsk;
      } else if (tr.faza === 'praca' && tr.r === 'czas') {
        faza = 'Trzymaj'; zegar = mmss(Math.ceil((tr.fazaOd + tr.plan.czas * 1000 - teraz) / 1000));
        podp = 'Sygnał na koniec serii.'; drugi = 'Koniec serii wcześniej';
      } else if (tr.faza === 'praca') {
        faza = 'Seria'; zegar = mmss((teraz - tr.fazaOd) / 1000);
        glowny = (tr.tryb === 'minuta' ? 'Seria zrobiona' : 'Zakończyłem serię') + ' (' + tr.powtTeraz + ')';
        if (tr.tryb === 'minuta') {
          var nad = (teraz - tr.fazaOd) / 1000 - tr.interwal;
          podp = nad > 0 ? 'Minęło ' + mmss(nad) + ' ponad rytm — kolejna seria ruszy z następną pełną minutą.' : (tr.interwal === 60 ? 'Po serii odpoczywasz do pełnej minuty.' : 'Po serii odpoczywasz do pełnych ' + tr.interwal + ' s.');
        } else podp = 'Zostaw 2–3 powtórzenia zapasu.';
      } else if (tr.faza === 'odpoczynek' && tr.tryb === 'minuta') {
        faza = 'Odpoczynek'; zegar = mmss(Math.ceil((nastepnaGranica(tr.fazaOd) - teraz) / 1000));
        podp = 'Kolejna seria ruszy sama, z sygnałem.'; ciemny = true; wskazowka = wsk;
      } else if (tr.faza === 'odpoczynek') {
        var od = (teraz - tr.fazaOd) / 1000;
        faza = 'Odpoczynek'; zegar = mmss(od);
        podp = 'Odpoczywaj do pełnego uspokojenia oddechu (zwykle 60–90 s).';
        glowny = 'Rozpocznij kolejną serię'; ciemny = true; wskazowka = wsk;
      } else if (tr.faza === 'plan') {
        faza = 'Plan wykonany'; zegar = mmss(l.calosc);
        podp = 'Dobra robota. Możesz zakończyć albo — jeśli zostało dużo zapasu — zrobić jeszcze jedną serię.';
        glowny = 'Zakończ i zapisz'; drugi = 'Jeszcze jedna seria'; ciemny = true;
      }
      koniec = tr.faza === 'plan' ? '' : tr.tryb === 'minuta' ? 'Zakończ trening' : 'Przerwij trening wcześniej';
    }
    $('tr-seria').textContent = seria;
    $('tr-faza').textContent = faza;
    $('tr-zegar').textContent = zegar;
    $('tr-podpowiedz').textContent = podp;
    $('tr-wskazowka').textContent = wskazowka;
    var g = $('tr-glowny'); g.hidden = !glowny; g.textContent = glowny;
    var d = $('tr-drugi'); d.hidden = !drugi; d.textContent = drugi;
    var k = $('tr-koniec');
    if (!k.dataset.pyta) k.textContent = koniec;
    k.hidden = !koniec;
    $('tr-powt').hidden = !(tr.r === 'powt' && tr.faza === 'praca');
    $('tr-powt-liczba').textContent = tr.powtTeraz;
    $('tr-powt-opis').textContent = tr.st === 2 ? 'powt. ' + (tr.se || 'na stronę') : 'powt. w tej serii';
    $('trening').classList.toggle('spokoj', ciemny);
    licznikiHTML(l, !!tr.kg, tr.st === 2 && (tr.se || 'na stronę'));
    document.title = zegar + ' · ' + faza + ' · Ruch';
  }

  function rysujPodsumowanie() {
    var p = podsumowanie, l = p.l;
    $('tr-cw').textContent = p.n;
    $('tr-seria').textContent = p.r === 'tabata' ? odmiana(l.rundy, 'runda', 'rundy', 'rund') : odmiana(p.serie, 'seria', 'serie', 'serii');
    $('tr-faza').textContent = p.przerwany ? 'Przerwany wcześniej' : 'Koniec treningu';
    $('tr-zegar').textContent = mmss(l.calosc);
    $('tr-podpowiedz').textContent = p.przerwany
      ? 'Mądra decyzja! Zostawienie zapasu sił chroni plecy i pozwala ćwiczyć jutro.'
      : 'Zapisane. Jutro kolejny krok.';
    if (!p.zapisany) $('tr-podpowiedz').textContent += ' Nie było ukończonej serii, więc nic nie zapisano.';
    $('tr-wskazowka').textContent = l.kcal === null ? 'Podaj masę ciała pod ćwiczeniem, żeby zobaczyć szacunek kalorii.' : '';
    $('tr-glowny').hidden = false; $('tr-glowny').textContent = 'Zamknij';
    $('tr-drugi').hidden = true; $('tr-koniec').hidden = true; $('tr-powt').hidden = true;
    $('trening').classList.add('spokoj');
    licznikiHTML(l, !!p.kg, p.st === 2 && (p.se || 'na stronę'));
    document.title = 'Koniec treningu · Ruch';
  }

  function odpusc(powod) {
    historia.push({ d: dzis(), h: godzina(Date.now()), odpusc: true, powod: powod });
    zapiszHist(); rysujHistorie();
    $('odpusc').hidden = true;
    $('start-komunikat').textContent = 'Zapisane. Odpoczynek to też część planu — seria dni trwa.';
  }

  /* ---------- Zdarzenia ---------- */
  document.querySelectorAll('#typ-dnia button').forEach(function (b) {
    b.addEventListener('click', function () { typDnia = b.dataset.typ; rysujUstawienia(); });
  });
  $('pl-serie').addEventListener('change', function () { zmienPlan('serie', 1, 30); });
  $('pl-powt').addEventListener('change', function () { zmienPlan('powt', 1, 200); });
  $('pl-czas').addEventListener('change', function () { zmienPlan('czas', 5, 600); });
  $('pl-kg').addEventListener('change', function () {
    var v = calk($('pl-kg').value, 1, 100); if (v !== null) { ust.kg[biezace().id] = v; zapiszUst(); }
  });
  document.querySelectorAll('input[name="odp"]').forEach(function (r) {
    r.addEventListener('change', function () { ust.odp[biezace().id] = r.value; zapiszUst(); rysujUstawienia(); });
  });
  $('interwal').addEventListener('change', function () {
    var v = calk($('interwal').value, 20, 300); if (v !== null) { ust.interwal[biezace().id] = v; zapiszUst(); }
  });
  [['tb-praca', 'praca', 5, 120], ['tb-przerwa', 'przerwa', 5, 120], ['tb-rundy', 'rundy', 1, 30]].forEach(function (x) {
    $(x[0]).addEventListener('change', function () { var v = calk($(x[0]).value, x[2], x[3]); if (v !== null) { ust.tabata[x[1]] = v; zapiszUst(); } });
  });
  $('tb-ruch').addEventListener('change', function () { ust.tabata.ruch = $('tb-ruch').value; zapiszUst(); });
  $('masa').addEventListener('change', function () {
    var v = $('masa').value.replace(',', '.');
    ust.masa = v === '' || calk(v, 30, 300) === null ? '' : v; zapiszUst();
  });

  $('start').addEventListener('click', function () { $('start-komunikat').textContent = ''; startTreningu(); });
  $('boli').addEventListener('click', function () { $('odpusc').hidden = !$('odpusc').hidden; });
  $('odpusc-bol').addEventListener('click', function () { odpusc('bol'); });
  $('odpusc-zmecz').addEventListener('click', function () { odpusc('zmeczenie'); });

  $('tr-glowny').addEventListener('click', function () {
    if (podsumowanie) { zamknijTrening(); return; }
    if (!tr) return;
    zapewnijDzwiek();
    if (tr.faza === 'praca') koniecSerii(Date.now());
    else if (tr.faza === 'odpoczynek' && tr.tryb === 'oddech') kolejnaSeria();
    else if (tr.faza === 'plan') { sygnalKoniec(); zakonczTrening(false); }
  });
  $('tr-drugi').addEventListener('click', function () {
    if (!tr) return;
    if (tr.faza === 'plan') kolejnaSeria();
    else if (tr.faza === 'praca' && tr.r === 'czas') koniecSerii(Date.now());
  });
  $('tr-minus').addEventListener('click', function () { if (tr && tr.powtTeraz > 1) { tr.powtTeraz--; zapiszTr(); rysujTrening(); } });
  $('tr-plus').addEventListener('click', function () { if (tr && tr.powtTeraz < 200) { tr.powtTeraz++; zapiszTr(); rysujTrening(); } });
  dwaRazy($('tr-koniec'), 'Stuknij jeszcze raz, żeby zakończyć', function () { if (tr) zakonczTrening(tr.tryb !== 'minuta'); });

  $('wl-dodaj').addEventListener('click', function () {
    var n = $('wl-nazwa').value.trim().replace(/\s+/g, ' ');
    if (!n) { $('wl-komunikat').textContent = 'Wpisz nazwę ćwiczenia.'; return; }
    if (wszystkie().some(function (c) { return c.nazwa.toLowerCase() === n.toLowerCase(); })) { $('wl-komunikat').textContent = 'Takie ćwiczenie już jest.'; return; }
    var id = 'w' + Date.now().toString(36);
    ust.wlasne.push({ id: id, nazwa: n, rodzaj: $('wl-rodzaj').value, int: $('wl-int').value, ciezar: $('wl-ciezar').checked });
    ust.cw = id; zapiszUst();
    $('wl-nazwa').value = ''; $('wl-komunikat').textContent = 'Dodane i wybrane.';
    rysujUstawienia();
  });
  dwaRazy($('wl-usun'), 'Na pewno? Historia zostanie', function () {
    var id = ust.cw;
    ust.wlasne = ust.wlasne.filter(function (w) { return w.id !== id; });
    delete ust.plany[id]; delete ust.kg[id]; delete ust.odp[id]; delete ust.interwal[id];
    ust.cw = 'swing'; zapiszUst(); rysujUstawienia();
  });
  dwaRazy($('usun-wszystko'), 'Na pewno? Stuknij jeszcze raz', function () {
    [KLUCZ, KLUCZ_HIST, KLUCZ_TR].forEach(usun);
    location.reload();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (tr) { tik(); trzymajEkran(); }
    else { rysujHistorie(); }
  });

  /* ---------- Start ---------- */
  wczytaj();
  var wt = ust.tydzien[dzienTygodnia(dzis())];
  typDnia = wt === 't' ? 't' : 'g';
  rysujUstawienia(); rysujListe(); rysujTydzien(); rysujHistorie();
  $('ekran').textContent = 'wakeLock' in navigator
    ? 'W trakcie treningu ekran telefonu nie zgaśnie. Sygnały dźwiękowe zagrają po pierwszym stuknięciu w stronę.'
    : 'Ta przeglądarka może wygasić ekran — zegar liczy dalej, ale sygnał usłyszysz dopiero po włączeniu ekranu.';
  var zapisany = czytaj(KLUCZ_TR);
  if (zapisany && typeof zapisany.start === 'number' && Array.isArray(zapisany.serie) && zapisany.plan) {
    tr = zapisany;
    if (Date.now() - tr.start > DOBY_TRENINGU_H * 3600000) zakonczTrening(true, tr.start + 3600000);
    else uruchom();
  }
  document.addEventListener('click', zapewnijDzwiek, { once: true });
})();
