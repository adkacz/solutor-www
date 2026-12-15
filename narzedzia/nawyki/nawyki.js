/* Asystent nawyków — wspólne dla obszarów (Jedzenie, Ruch, Duch).
   Pamięta ostatnio otwarty obszar (localStorage: solutor.nawyki.v1), a strona wejściowa /nawyki/ przenosi do niego. */
(function () {
  'use strict';
  var KLUCZ = 'solutor.nawyki.v1', OBSZARY = ['jedzenie', 'ruch', 'duch'];
  var obszar = document.body.dataset.obszar;
  try {
    if (OBSZARY.indexOf(obszar) >= 0) localStorage.setItem(KLUCZ, JSON.stringify(obszar));
    else if (obszar === 'wejscie') {
      var z = JSON.parse(localStorage.getItem(KLUCZ) || 'null');
      location.replace((OBSZARY.indexOf(z) >= 0 ? z : 'jedzenie') + '/');
    }
  } catch (e) {
    if (obszar === 'wejscie') location.replace('jedzenie/');
  }
})();
