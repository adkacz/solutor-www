/* Teraz (dawniej Asystent nawyków; adres /narzedzia/nawyki/ bez zmian) — wspólne dla obszarów (Jedzenie, Ruch, Duch).
   Pamięta ostatnio otwarty obszar (localStorage: solutor.nawyki.v1); strona wejściowa /nawyki/ pokazuje koło
   z trzema obszarami i wyróżnia na nim ostatnio używany (bez przekierowania). */
(function () {
  'use strict';
  var KLUCZ = 'solutor.nawyki.v1', OBSZARY = ['jedzenie', 'ruch', 'duch'];
  var NAZWY = { jedzenie: 'Jedzenie', ruch: 'Ruch', duch: 'Duch' };
  var obszar = document.body.dataset.obszar;
  try {
    if (OBSZARY.indexOf(obszar) >= 0) localStorage.setItem(KLUCZ, JSON.stringify(obszar));
    else if (obszar === 'wejscie') {
      var z = JSON.parse(localStorage.getItem(KLUCZ) || 'null');
      if (OBSZARY.indexOf(z) < 0) return;
      var luk = document.querySelector('.kolo-luk[data-obszar="' + z + '"]');
      if (luk) luk.classList.add('ostatnio');
      var p = document.getElementById('ostatnio');
      if (p) {
        p.textContent = 'Ostatnio: ';
        var a = document.createElement('a'); a.href = z + '/'; a.textContent = NAZWY[z];
        p.appendChild(a); p.hidden = false;
      }
    }
  } catch (e) { /* bez pamięci przeglądarki koło działa tak samo, tylko bez wyróżnienia */ }
})();
