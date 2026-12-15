/* Asystent nawyków, Jedzenie (dawniej Kuchenny asystent) — woda, sól i czas gotowania kasz, ryżu, soczewicy i makaronu, z minutnikiem dwuetapowym,
   oraz dziennik dnia: co i ile zjedzono, suma i paski do celów, które wpisał sam użytkownik.
   Wszystko w przeglądarce (localStorage, własne klucze):
     solutor.gotowanie.v1           ostatni wybór, waga, porcje, zakładka, stan minutnika,
     solutor.gotowanie.profil.v1    dane do szacunku energii — tylko gdy użytkownik zaznaczy „Zapamiętaj”,
     solutor.gotowanie.dziennik.v1  wpisy z ostatnich 30 dni (każdy z kopią wartości z chwili zapisu),
     solutor.gotowanie.etykiety.v1  wartości przepisane z etykiety — zastępują USDA dla danego produktu,
     solutor.gotowanie.wlasne.v1    produkty dodane z etykiety,
     solutor.gotowanie.cele.v1      cele wpisane przez użytkownika,
     solutor.gotowanie.miary.v1     zważona waga jednej sztuki (jajko, jabłko…) i ilość z ostatniego wpisu każdego produktu.
   Wartości odżywcze: USDA FoodData Central (SR Legacy, domena publiczna), liczby przepisane bez zmian, na 100 g.
   USDA podaje węglowodany razem z błonnikiem, polska etykieta bez — narzędzie wszędzie pokazuje i sumuje
   węglowodany bez błonnika (USDA: ogółem minus błonnik), żeby dane z USDA i z etykiet dało się dodawać.
   Szacunek energii: wzór Mifflina-St Jeora (1990) × zakres PAL z tabeli 5.3 FAO/WHO/UNU (2004).
   Narzędzie nie podsuwa celów, nie ocenia i nie komentuje — liczy i pokazuje.
   Minutnik liczy od godziny końca (nie odejmuje sekund), więc nie spóźnia się, gdy telefon przyhamuje stronę w tle. */
(function () {
  'use strict';

  var KLUCZ = 'solutor.gotowanie.v1';
  var KLUCZ_PROFIL = 'solutor.gotowanie.profil.v1';
  var KLUCZ_DZIENNIK = 'solutor.gotowanie.dziennik.v1';
  var KLUCZ_ETYKIETY = 'solutor.gotowanie.etykiety.v1';
  var KLUCZ_WLASNE = 'solutor.gotowanie.wlasne.v1';
  var KLUCZ_CELE = 'solutor.gotowanie.cele.v1';
  var KLUCZ_MIARY = 'solutor.gotowanie.miary.v1';
  var KLUCZ_RUCH = 'solutor.ruch.historia.v1';   // tylko odczyt: treningi z obszaru Ruch
  var DNI_PAMIECI = 30;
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
    169727: { opis: 'Pasta, fresh-refrigerated, plain, as purchased', pl: 'makaron świeży chłodzony, przed gotowaniem', kcal: 288, b: 11.3, t: 2.3, w: 54.7, bl: null },
    172205: { opis: 'Milk, reduced fat, fluid, 2% milkfat, without added vitamin A and vitamin D', pl: 'mleko 2%', kcal: 50, b: 3.3, t: 1.98, w: 4.8, bl: 0 },
    171284: { opis: 'Yogurt, plain, whole milk', pl: 'jogurt naturalny z mleka pełnego', kcal: 61, b: 3.47, t: 3.25, w: 4.66, bl: 0 },
    171241: { opis: 'Cheese, gouda', pl: 'ser gouda', kcal: 356, b: 24.9, t: 27.4, w: 2.22, bl: 0 },
    170845: { opis: 'Cheese, mozzarella, whole milk', pl: 'mozzarella z mleka pełnego', kcal: 299, b: 22.2, t: 22.1, w: 2.4, bl: 0 },
    173430: { opis: 'Butter, without salt', pl: 'masło niesolone', kcal: 717, b: 0.85, t: 81.1, w: 0.06, bl: 0 },
    171287: { opis: 'Egg, whole, raw, fresh', pl: 'jajko kurze, całe, surowe', kcal: 143, b: 12.6, t: 9.51, w: 0.72, bl: 0 },
    171077: { opis: 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', pl: 'pierś kurczaka bez skóry, surowa', kcal: 120, b: 22.5, t: 2.62, w: 0, bl: 0 },
    174515: { opis: 'Turkey, retail parts, breast, meat only, raw', pl: 'pierś indyka, samo mięso, surowa', kcal: 114, b: 23.3, t: 2.33, w: 0, bl: 0 },
    167818: { opis: 'Pork, fresh, loin, whole, separable lean and fat, raw', pl: 'schab wieprzowy z tłuszczem, surowy', kcal: 198, b: 19.7, t: 12.6, w: 0, bl: 0 },
    171796: { opis: 'Beef, ground, 85% lean meat / 15% fat, raw', pl: 'wołowina mielona 85/15, surowa', kcal: 215, b: 18.6, t: 15.0, w: 0, bl: 0 },
    175167: { opis: 'Fish, salmon, Atlantic, farmed, raw', pl: 'łosoś atlantycki hodowlany, surowy', kcal: 208, b: 20.4, t: 13.4, w: 0, bl: 0 },
    173709: { opis: 'Fish, tuna, light, canned in water, drained solids', pl: 'tuńczyk w wodzie, odsączony', kcal: 86, b: 19.4, t: 0.96, w: 0, bl: 0 },
    175119: { opis: 'Fish, mackerel, Atlantic, raw', pl: 'makrela atlantycka, surowa', kcal: 205, b: 18.6, t: 13.9, w: 0, bl: 0 },
    171955: { opis: 'Fish, cod, Atlantic, raw', pl: 'dorsz atlantycki, surowy', kcal: 82, b: 17.8, t: 0.67, w: 0, bl: 0 },
    175116: { opis: 'Fish, herring, Atlantic, raw', pl: 'śledź atlantycki, surowy', kcal: 158, b: 18.0, t: 9.04, w: 0, bl: 0 },
    172475: { opis: 'Tofu, raw, firm, prepared with calcium sulfate', pl: 'tofu twarde', kcal: 144, b: 17.3, t: 8.72, w: 2.78, bl: 2.3 },
    173800: { opis: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids', pl: 'ciecierzyca z puszki, odsączona', kcal: 139, b: 7.05, t: 2.77, w: 22.5, bl: 6.4 },
    174285: { opis: 'Beans, kidney, red, mature seeds, canned, drained solids', pl: 'fasola czerwona z puszki, odsączona', kcal: 124, b: 7.98, t: 1.05, w: 21.5, bl: 5.5 },
    170026: { opis: 'Potatoes, flesh and skin, raw', pl: 'ziemniaki ze skórką, surowe', kcal: 77, b: 2.05, t: 0.09, w: 17.5, bl: 2.1 },
    170457: { opis: 'Tomatoes, red, ripe, raw, year round average', pl: 'pomidory, surowe', kcal: 18, b: 0.88, t: 0.2, w: 3.89, bl: 1.2 },
    168409: { opis: 'Cucumber, with peel, raw', pl: 'ogórek ze skórką, surowy', kcal: 15, b: 0.65, t: 0.11, w: 3.63, bl: 0.5 },
    170393: { opis: 'Carrots, raw', pl: 'marchew, surowa', kcal: 41, b: 0.93, t: 0.24, w: 9.58, bl: 2.8 },
    170379: { opis: 'Broccoli, raw', pl: 'brokuł, surowy', kcal: 34, b: 2.82, t: 0.37, w: 6.64, bl: 2.6 },
    170108: { opis: 'Peppers, sweet, red, raw', pl: 'papryka czerwona, surowa', kcal: 26, b: 0.99, t: 0.3, w: 6.03, bl: 2.1 },
    170000: { opis: 'Onions, raw', pl: 'cebula, surowa', kcal: 40, b: 1.1, t: 0.1, w: 9.34, bl: 1.7 },
    168462: { opis: 'Spinach, raw', pl: 'szpinak, surowy', kcal: 23, b: 2.86, t: 0.39, w: 3.63, bl: 2.2 },
    171688: { opis: 'Apples, raw, with skin', pl: 'jabłko ze skórką', kcal: 52, b: 0.26, t: 0.17, w: 13.8, bl: 2.4 },
    173944: { opis: 'Bananas, raw', pl: 'banan', kcal: 89, b: 1.09, t: 0.33, w: 22.8, bl: 2.6 },
    167762: { opis: 'Strawberries, raw', pl: 'truskawki', kcal: 32, b: 0.67, t: 0.3, w: 7.68, bl: 2.0 },
    169097: { opis: 'Oranges, raw, all commercial varieties', pl: 'pomarańcza', kcal: 47, b: 0.94, t: 0.12, w: 11.8, bl: 2.4 },
    171711: { opis: 'Blueberries, raw', pl: 'borówka amerykańska', kcal: 57, b: 0.74, t: 0.33, w: 14.5, bl: 2.4 },
    172684: { opis: 'Bread, rye', pl: 'chleb żytni', kcal: 259, b: 8.5, t: 3.3, w: 48.3, bl: 5.8 },
    172688: { opis: 'Bread, whole-wheat, commercially prepared', pl: 'chleb pszenny pełnoziarnisty', kcal: 252, b: 12.4, t: 3.5, w: 42.7, bl: 6.0 },
    173904: { opis: 'Cereals, oats, regular and quick, not fortified, dry', pl: 'płatki owsiane, suche', kcal: 379, b: 13.2, t: 6.52, w: 67.7, bl: 10.1 },
    171413: { opis: 'Oil, olive, salad or cooking', pl: 'oliwa', kcal: 884, b: 0, t: 100, w: 0, bl: 0 },
    172336: { opis: 'Oil, canola', pl: 'olej rzepakowy', kcal: 884, b: 0, t: 100, w: 0, bl: 0 },
    170187: { opis: 'Nuts, walnuts, english', pl: 'orzechy włoskie', kcal: 654, b: 15.2, t: 65.2, w: 13.7, bl: 6.7 },
    170567: { opis: 'Nuts, almonds', pl: 'migdały', kcal: 579, b: 21.2, t: 49.9, w: 21.6, bl: 12.5 },
    172470: { opis: 'Peanut butter, smooth style, without salt', pl: 'masło orzechowe gładkie, bez soli', kcal: 598, b: 22.2, t: 51.4, w: 22.3, bl: 5.0 }
  };
  // FAO/WHO/UNU 2004, tabela 5.3: zakresy PAL dla trzech trybów życia dorosłych.
  var PAL = { 1: [1.40, 1.69], 2: [1.70, 1.99], 3: [2.00, 2.40] };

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

  // Produkty spoza garnka — tylko z dokładnym odpowiednikiem w USDA. Nazwa mówi, w jakim stanie się waży.
  var INNE = [
    { id: 'mleko2', kat: 'Nabiał i jajka', nazwa: 'Mleko 2%', usda: 172205 },
    { id: 'jogurt', kat: 'Nabiał i jajka', nazwa: 'Jogurt naturalny (z mleka pełnego)', usda: 171284 },
    { id: 'gouda', kat: 'Nabiał i jajka', nazwa: 'Ser gouda', usda: 171241 },
    { id: 'mozzarella', kat: 'Nabiał i jajka', nazwa: 'Mozzarella (z mleka pełnego)', usda: 170845, uwaga: 'Mozzarella w kulce, w zalewie, ma zwykle więcej wody niż ta z wpisu USDA — sprawdź etykietę.' },
    { id: 'maslo', kat: 'Nabiał i jajka', nazwa: 'Masło (niesolone)', usda: 173430 },
    { id: 'jajko', kat: 'Nabiał i jajka', nazwa: 'Jajko kurze (bez skorupki)', usda: 171287, uwaga: 'Waż bez skorupki.' },
    { id: 'kurczak', kat: 'Mięso i ryby', nazwa: 'Pierś z kurczaka bez skóry (surowa)', usda: 171077 },
    { id: 'indyk', kat: 'Mięso i ryby', nazwa: 'Pierś z indyka (surowa)', usda: 174515 },
    { id: 'schab', kat: 'Mięso i ryby', nazwa: 'Schab z tłuszczem (surowy)', usda: 167818 },
    { id: 'wolowina', kat: 'Mięso i ryby', nazwa: 'Wołowina mielona 15% tłuszczu (surowa)', usda: 171796 },
    { id: 'losos', kat: 'Mięso i ryby', nazwa: 'Łosoś hodowlany (surowy)', usda: 175167 },
    { id: 'tunczyk', kat: 'Mięso i ryby', nazwa: 'Tuńczyk w sosie własnym (odsączony)', usda: 173709 },
    { id: 'makrela', kat: 'Mięso i ryby', nazwa: 'Makrela (surowa)', usda: 175119, uwaga: 'Makrela wędzona ma inny skład — dodaj ją z etykiety.' },
    { id: 'dorsz', kat: 'Mięso i ryby', nazwa: 'Dorsz (surowy)', usda: 171955 },
    { id: 'sledz', kat: 'Mięso i ryby', nazwa: 'Śledź (surowy)', usda: 175116, uwaga: 'Śledź w oleju albo w occie ma inny skład — dodaj go z etykiety.' },
    { id: 'tofu', kat: 'Strączki i tofu', nazwa: 'Tofu twarde', usda: 172475 },
    { id: 'ciecierzyca', kat: 'Strączki i tofu', nazwa: 'Ciecierzyca z puszki (odsączona)', usda: 173800 },
    { id: 'fasola', kat: 'Strączki i tofu', nazwa: 'Fasola czerwona z puszki (odsączona)', usda: 174285 },
    { id: 'ziemniaki', kat: 'Warzywa', nazwa: 'Ziemniaki ze skórką (surowe)', usda: 170026 },
    { id: 'pomidor', kat: 'Warzywa', nazwa: 'Pomidor', usda: 170457 },
    { id: 'ogorek', kat: 'Warzywa', nazwa: 'Ogórek ze skórką', usda: 168409 },
    { id: 'marchew', kat: 'Warzywa', nazwa: 'Marchew (surowa)', usda: 170393 },
    { id: 'brokul', kat: 'Warzywa', nazwa: 'Brokuł (surowy)', usda: 170379 },
    { id: 'papryka', kat: 'Warzywa', nazwa: 'Papryka czerwona', usda: 170108 },
    { id: 'cebula', kat: 'Warzywa', nazwa: 'Cebula', usda: 170000 },
    { id: 'szpinak', kat: 'Warzywa', nazwa: 'Szpinak (surowy)', usda: 168462 },
    { id: 'jablko', kat: 'Owoce', nazwa: 'Jabłko ze skórką', usda: 171688 },
    { id: 'banan', kat: 'Owoce', nazwa: 'Banan (bez skórki)', usda: 173944 },
    { id: 'truskawki', kat: 'Owoce', nazwa: 'Truskawki', usda: 167762 },
    { id: 'pomarancza', kat: 'Owoce', nazwa: 'Pomarańcza (bez skórki)', usda: 169097 },
    { id: 'borowki', kat: 'Owoce', nazwa: 'Borówka amerykańska', usda: 171711 },
    { id: 'chleb_zytni', kat: 'Pieczywo i płatki', nazwa: 'Chleb żytni', usda: 172684, uwaga: 'Wpis USDA opisuje chleb żytni z rynku amerykańskiego; polski chleb może się wyraźnie różnić — najlepiej przepisz etykietę.' },
    { id: 'chleb_pelnoziarnisty', kat: 'Pieczywo i płatki', nazwa: 'Chleb pszenny pełnoziarnisty', usda: 172688, uwaga: 'Wpis USDA opisuje chleb z rynku amerykańskiego; polski może się różnić — najlepiej przepisz etykietę.' },
    { id: 'owsiane', kat: 'Pieczywo i płatki', nazwa: 'Płatki owsiane (suche)', usda: 173904 },
    { id: 'oliwa', kat: 'Tłuszcze i orzechy', nazwa: 'Oliwa', usda: 171413, uwaga: 'Łyżka oliwy waży ok. 13–14 g — najdokładniej zważyć.' },
    { id: 'rzepakowy', kat: 'Tłuszcze i orzechy', nazwa: 'Olej rzepakowy', usda: 172336 },
    { id: 'wloskie', kat: 'Tłuszcze i orzechy', nazwa: 'Orzechy włoskie', usda: 170187 },
    { id: 'migdaly', kat: 'Tłuszcze i orzechy', nazwa: 'Migdały', usda: 170567 },
    { id: 'maslo_orzechowe', kat: 'Tłuszcze i orzechy', nazwa: 'Masło orzechowe (gładkie, bez soli)', usda: 172470 }
  ];
  var KATEGORIE_INNE = ['Nabiał i jajka', 'Mięso i ryby', 'Strączki i tofu', 'Warzywa', 'Owoce', 'Pieczywo i płatki', 'Tłuszcze i orzechy'];
  // Produkty liczone na sztuki: co zważyć za pierwszym razem (waga tej części, której dotyczą liczby USDA).
  var SZTUKI = {
    jajko: 'jedno jajko bez skorupki', jablko: 'jedno jabłko bez ogryzka', banan: 'jednego banana bez skórki',
    pomarancza: 'jedną pomarańczę bez skórki', pomidor: 'jednego pomidora', ogorek: 'jednego ogórka',
    marchew: 'jedną marchew', cebula: 'jedną cebulę bez łupiny', papryka: 'jedną paprykę bez gniazda nasiennego',
    ziemniaki: 'jednego ziemniaka', chleb_zytni: 'jedną kromkę', chleb_pelnoziarnisty: 'jedną kromkę'
  };

  function $(id) { return document.getElementById(id); }
  function produkt(id) { return PRODUKTY.filter(function (p) { return p.id === id; })[0] || PRODUKTY[0]; }
  function przecinek(x) { return String(x).replace('.', ','); }
  function r2(x) { return Math.round(x * 100) / 100; }
  function czytaj(klucz) { try { return JSON.parse(localStorage.getItem(klucz) || 'null'); } catch (e) { return null; } }
  function pisz(klucz, wartosc) { try { localStorage.setItem(klucz, JSON.stringify(wartosc)); } catch (e) { /* pamięć niedostępna */ } }
  function usun(klucz) { try { localStorage.removeItem(klucz); } catch (e) { /* jak wyżej */ } }
  // [kcal, białko, tłuszcz, węglowodany bez błonnika, błonnik|null] — sprawdza, czy z pamięci nie przyszły śmieci
  function dobreWartosci(v) {
    return Array.isArray(v) && v.length === 5 && v.every(function (x, i) {
      return (i === 4 && x === null) || (typeof x === 'number' && isFinite(x) && x >= 0 && x <= (i === 0 ? 900 : 100));
    });
  }

  /* ---------- Pamięć przeglądarki ---------- */
  var stan = { kat: 'Kasze', prod: 'kasza_gryczana', waga: 100, porcje: 1, zakl: 'gotowanie', dzProd: 'kasza_gryczana' };
  var mt = null;   // minutnik: { prod, etap: 'gotowanie'|'odstawienie', dlugosc, zostalo, koniec, ruszony }
  var etykiety = {};   // id produktu › [kcal, b, t, w, bl]
  var wlasne = [];     // [{ id, n: nazwa, v: [kcal, b, t, w, bl] }]
  var dziennik = {};   // 'RRRR-MM-DD' › [{ id, n, g, h, z: 'u'|'e'|'w', v, wOg }]
  var cele = {};       // { tryb: 'kcal'|'proc', kcal, proc, b, t, w, bl } — teksty z pól, sprawdzane przy liczeniu
  var miary = { sztuki: {}, ostatnie: {} };   // sztuki: id › waga jednej sztuki; ostatnie: id › { g, s } z ostatniego wpisu
  function dobraWaga(g) { return typeof g === 'number' && isFinite(g) && g > 0 && g <= 5000; }
  function dobraLiczbaSztuk(s) { return s === undefined || (typeof s === 'number' && s % 1 === 0 && s >= 1 && s <= 20); }

  function wczytaj() {
    var z = czytaj(KLUCZ);
    if (z && typeof z === 'object') {
      if (KATEGORIE.indexOf(z.kat) >= 0) stan.kat = z.kat;
      if (PRODUKTY.some(function (p) { return p.id === z.prod; })) stan.prod = z.prod;
      if (typeof z.waga === 'number' && z.waga >= 10 && z.waga <= 2000) stan.waga = z.waga;
      if (typeof z.porcje === 'number' && z.porcje >= 1 && z.porcje <= 12) stan.porcje = Math.round(z.porcje);
      if (z.zakl === 'dziennik') stan.zakl = 'dziennik';
      if (typeof z.dzProd === 'string') stan.dzProd = z.dzProd;
      if (z.mt && typeof z.mt === 'object' && PRODUKTY.some(function (p) { return p.id === z.mt.prod; })) mt = z.mt;
    }
    var e = czytaj(KLUCZ_ETYKIETY);
    if (e && typeof e === 'object') Object.keys(e).forEach(function (id) { if (dobreWartosci(e[id]) && zywnosc(id)) etykiety[id] = e[id]; });
    var w = czytaj(KLUCZ_WLASNE);
    if (Array.isArray(w)) wlasne = w.filter(function (x) {
      return x && /^w[0-9a-z]{1,20}$/.test(x.id) && typeof x.n === 'string' && x.n.length && x.n.length <= 60 && dobreWartosci(x.v);
    });
    var d = czytaj(KLUCZ_DZIENNIK);
    if (d && typeof d === 'object') Object.keys(d).forEach(function (dzien) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dzien) || !Array.isArray(d[dzien])) return;
      var wpisy = d[dzien].filter(function (x) {
        return x && typeof x.n === 'string' && x.n.length <= 60 && typeof x.g === 'number' && x.g > 0 && x.g <= 5000 &&
          typeof x.h === 'string' && /^(\d{2}:\d{2})?$/.test(x.h) && 'uew'.indexOf(x.z) >= 0 && x.z.length === 1 && dobreWartosci(x.v) && dobraLiczbaSztuk(x.s);
      });
      if (wpisy.length) dziennik[dzien] = wpisy;
    });
    przytnijDziennik();
    var c = czytaj(KLUCZ_CELE);
    if (c && typeof c === 'object') ['tryb', 'kcal', 'proc', 'b', 't', 'w', 'bl'].forEach(function (k) {
      if (typeof c[k] === 'string' && c[k].length <= 8) cele[k] = c[k];
    });
    if (cele.tryb !== 'proc') cele.tryb = 'kcal';
    var m = czytaj(KLUCZ_MIARY);
    if (m && typeof m === 'object') {
      if (m.sztuki && typeof m.sztuki === 'object') Object.keys(m.sztuki).forEach(function (id) {
        if (SZTUKI[id] && dobraWaga(m.sztuki[id]) && m.sztuki[id] <= 2000) miary.sztuki[id] = m.sztuki[id];
      });
      if (m.ostatnie && typeof m.ostatnie === 'object') Object.keys(m.ostatnie).forEach(function (id) {
        var o = m.ostatnie[id];
        if (o && dobraWaga(o.g) && dobraLiczbaSztuk(o.s) && /^[a-z0-9_]{1,30}$/.test(id)) miary.ostatnie[id] = o.s ? { g: o.g, s: o.s } : { g: o.g };
      });
    }
  }
  function zapiszMiary() { pisz(KLUCZ_MIARY, miary); }
  function zapisz() {
    pisz(KLUCZ, { kat: stan.kat, prod: stan.prod, waga: stan.waga, porcje: stan.porcje, zakl: stan.zakl, dzProd: stan.dzProd, mt: mt });
  }

  /* ---------- Katalog i wartości odżywcze ---------- */
  function zywnosc(id) {
    var p = PRODUKTY.filter(function (x) { return x.id === id; })[0];
    if (p) return { id: p.id, nazwa: p.pelna + ', przed gotowaniem', usda: p.usda, uwaga: p.uwagaUsda };
    var i = INNE.filter(function (x) { return x.id === id; })[0];
    if (i) return { id: i.id, nazwa: i.nazwa, usda: i.usda, uwaga: i.uwaga };
    var w = wlasne.filter(function (x) { return x.id === id; })[0];
    if (w) return { id: w.id, nazwa: w.n, wlasny: true };
    return null;
  }
  // Wartości na 100 g według etykiety, Twojego produktu albo USDA: { v: [kcal, b, t, w bez błonnika, bl], z, wOg }
  function wartosci(id) {
    var w = wlasne.filter(function (x) { return x.id === id; })[0];
    if (w) return { v: w.v, z: 'w', wOg: false };
    if (etykiety[id]) return { v: etykiety[id], z: 'e', wOg: false };
    var u = USDA[zywnosc(id).usda];
    return u.bl === null
      ? { v: [u.kcal, u.b, u.t, u.w, null], z: 'u', wOg: true }   // brak danych o błonniku: węglowodany zostają ogółem
      : { v: [u.kcal, u.b, u.t, r2(u.w - u.bl), u.bl], z: 'u', wOg: false };
  }
  function gramy(x) { return przecinek(x < 100 ? Math.round(x * 10) / 10 : Math.round(x)) + ' g'; }   // 11,7 g; 75 g; 113 g
  function opisNa100(v) {
    return Math.round(v[0]) + ' kcal, białko ' + gramy(v[1]) + ', tłuszcz ' + gramy(v[2]) + ', węglowodany ' + gramy(v[3]) +
      ', błonnik ' + (v[4] === null ? '— brak danych' : gramy(v[4]));
  }
  // Źródło do akapitu pod liczbami: tekst + odnośnik do wpisu USDA.
  function pokazZrodlo(el, id) {
    var z = zywnosc(id), w = wartosci(id);
    el.textContent = '';
    if (w.z === 'w') { el.textContent = 'Twój produkt z etykiety, na 100 g: ' + opisNa100(w.v) + '.'; return; }
    if (w.z === 'e') { el.textContent = 'Źródło: Twoja etykieta, na 100 g: ' + opisNa100(w.v) + '. Dane USDA dla tego produktu nie są używane.'; return; }
    var u = USDA[z.usda];
    el.textContent = 'Źródło: USDA FoodData Central, wpis „' + u.opis + '” (' + u.pl + '), na 100 g: ' + opisNa100(w.v) +
      (w.wOg ? ' (USDA nie podaje błonnika, więc węglowodany są tu ogółem)' : ' (USDA: węglowodany ogółem ' + gramy(u.w) + ' minus błonnik)') +
      '. ' + (z.uwaga ? z.uwaga + ' ' : '');
    var a = document.createElement('a');
    a.href = 'https://fdc.nal.usda.gov/food-search?type=SR%20Legacy&query=' + encodeURIComponent(u.opis);
    a.textContent = 'Znajdź wpis w bazie USDA (FDC ' + z.usda + ')';
    el.appendChild(a);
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

  /* ---------- Wartości odżywcze porcji ---------- */
  function gramyPorcji() { return Math.round(stan.waga / stan.porcje * 10) / 10; }
  function rysujOdzywcze() {
    var w = wartosci(stan.prod), v = w.v, n = stan.porcje, k = gramyPorcji() / 100;
    if (document.activeElement !== $('porcje')) $('porcje').value = n;
    $('odz-co').textContent = stan.waga + ' g produktu' + (n > 1 ? ', na 1 z ' + n + ' porcji (' + gramy(gramyPorcji()) + ')' : ', całość');
    var kcal = v[0] * k;
    $('odz-kcal').textContent = Math.round(kcal) + ' kcal';
    $('odz-bialko').textContent = gramy(v[1] * k);
    $('odz-tluszcz').textContent = gramy(v[2] * k);
    $('odz-wegle').textContent = gramy(v[3] * k);
    $('odz-wegle-pod').textContent = w.wOg ? 'ogółem (brak danych o błonniku)' : 'bez błonnika';
    $('odz-blonnik').textContent = v[4] === null ? 'brak danych' : gramy(v[4] * k);
    $('odz-etykieta').textContent = w.z === 'e' ? 'Moja etykieta (zmień)' : 'Moja etykieta';
    pokazZrodlo($('odz-zrodlo'), stan.prod);

    var e = wynikEnergii(), ud = $('odz-udzial');
    if (e && e.max) {
      var od = Math.round(kcal / e.max * 100), doo = Math.round(kcal / e.min * 100);
      ud.textContent = 'Ta porcja to ok. ' + (od === doo ? od : od + '–' + doo) + '% szacowanego dziennego zapotrzebowania z kalkulatora w dzienniku.';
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
    rysujCele();
  }

  function zapiszProfil() {
    if (!$('en-pamietaj').checked) { usun(KLUCZ_PROFIL); return; }
    pisz(KLUCZ_PROFIL, { plec: plec(), wiek: $('en-wiek').value, wzrost: $('en-wzrost').value, masa: $('en-masa').value, tryb: $('en-tryb').value });
  }
  function wczytajProfil() {
    var z = czytaj(KLUCZ_PROFIL);
    if (!z || typeof z !== 'object') return;
    if (z.plec === 'k' || z.plec === 'm') document.querySelector('input[name="plec"][value="' + z.plec + '"]').checked = true;
    [['en-wiek', z.wiek], ['en-wzrost', z.wzrost], ['en-masa', z.masa]].forEach(function (x) {
      if (typeof x[1] === 'string' && /^[0-9]{1,3}([.,][0-9])?$/.test(x[1])) $(x[0]).value = x[1];
    });
    if (PAL[z.tryb]) $('en-tryb').value = z.tryb;
    $('en-pamietaj').checked = true;
  }

  function ustawWage(v) {
    var n = parseInt(v, 10);
    if (!(n > 0)) return;
    stan.waga = Math.max(10, Math.min(2000, n));
    zapisz(); rysujWynik();
  }

  /* ---------- Cele (wpisane przez użytkownika) ---------- */
  var POLA_CELOW = { kcal: 'cel-kcal', proc: 'cel-proc', b: 'cel-b', t: 'cel-t', w: 'cel-w', bl: 'cel-bl' };
  var ZAKRESY_CELOW = { kcal: 10000, proc: 300, b: 1000, t: 1000, w: 2000, bl: 300 };
  function celLiczba(k) {
    var s = (cele[k] || '').replace(',', '.'), n = Number(s);
    return s !== '' && isFinite(n) && n > 0 && n <= ZAKRESY_CELOW[k] ? n : null;
  }
  // Cel energii: null (brak) albo { min, max } — przy procencie szacunku to zakres, bo szacunek jest zakresem.
  function celEnergii() {
    if (cele.tryb === 'proc') {
      var p = celLiczba('proc'), e = wynikEnergii();
      if (p === null || !e || !e.max) return null;
      return { min: e.min * p / 100, max: e.max * p / 100 };
    }
    var k = celLiczba('kcal');
    return k === null ? null : { min: k, max: k };
  }
  function rysujCele() {
    var proc = cele.tryb === 'proc';
    document.querySelector('input[name="cel-tryb"][value="' + cele.tryb + '"]').checked = true;
    $('cel-kcal-pole').hidden = proc; $('cel-proc-pole').hidden = !proc;
    var info = $('cel-proc-info');
    if (proc) {
      var e = wynikEnergii(), c = celEnergii();
      info.textContent = !e || !e.max ? 'Procent liczy się od szacunku poniżej — uzupełnij tam swoje dane.'
        : c ? 'To daje ' + dziesiatki(c.min) + '–' + dziesiatki(c.max) + ' kcal (szacunek ' + dziesiatki(e.min) + '–' + dziesiatki(e.max) + ' kcal × ' + przecinek(celLiczba('proc')) + '%).'
        : 'Szacunek ze wzoru: ' + dziesiatki(e.min) + '–' + dziesiatki(e.max) + ' kcal.';
      info.hidden = false;
    } else info.hidden = true;
    rysujDziennik();
  }
  function zapiszCele() { pisz(KLUCZ_CELE, cele); }

  /* ---------- Dziennik dnia ---------- */
  function kluczDnia(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dzis() { return kluczDnia(new Date()); }
  function przesun(klucz, o) { var c = klucz.split('-').map(Number); return kluczDnia(new Date(c[0], c[1] - 1, c[2] + o)); }
  function najstarszy() { return przesun(dzis(), -(DNI_PAMIECI - 1)); }
  function przytnijDziennik() {
    var od = najstarszy();
    Object.keys(dziennik).forEach(function (k) { if (k < od || !dziennik[k].length) delete dziennik[k]; });
  }
  function zapiszDziennik() { przytnijDziennik(); pisz(KLUCZ_DZIENNIK, dziennik); }

  var ogladany = null;   // klucz oglądanego dnia; null = dziś (także po północy)
  function dzien() { var d = ogladany || dzis(); return d < najstarszy() ? najstarszy() : d; }

  function dodajDoDziennika(klucz, id, g, s) {
    var z = zywnosc(id), w = wartosci(id), teraz = new Date();
    var wpis = { id: id, n: z.nazwa.slice(0, 60), g: g, h: klucz === dzis() ? String(teraz.getHours()).padStart(2, '0') + ':' + String(teraz.getMinutes()).padStart(2, '0') : '',
      z: w.z, v: w.v.slice(), wOg: w.wOg };
    if (s) wpis.s = s;   // liczba sztuk, tylko do opisu wpisu — liczy się waga
    (dziennik[klucz] = dziennik[klucz] || []).push(wpis);
    zapiszDziennik();
    return wpis;
  }
  function sumaDnia(wpisy) {
    var s = [0, 0, 0, 0, 0], bezBl = [], wOg = [];
    wpisy.forEach(function (x) {
      for (var i = 0; i < 5; i++) if (x.v[i] !== null) s[i] += x.v[i] * x.g / 100;
      if (x.v[4] === null && bezBl.indexOf(x.n) < 0) bezBl.push(x.n);
      if (x.wOg && wOg.indexOf(x.n) < 0) wOg.push(x.n);
    });
    return { s: s, bezBl: bezBl, wOg: wOg };
  }

  function wiersz(nazwa, wartosc, cel, jednostka) {
    var d = document.createElement('div'); d.className = 'dz-wiersz';
    var g = document.createElement('div'); g.className = 'dz-wiersz-gora';
    var e = document.createElement('span'); e.className = 'kafel-etykieta'; e.textContent = nazwa;
    var b = document.createElement('b'); b.textContent = jednostka === 'kcal' ? Math.round(wartosc) + ' kcal' : gramy(wartosc);
    g.appendChild(e); g.appendChild(b);
    if (cel) {
      var t = document.createElement('span'); t.className = 'dz-cel';
      var f = function (x) { return jednostka === 'kcal' ? dziesiatki(x) : Math.round(x); };
      if (Math.round(cel.min) === Math.round(cel.max)) t.textContent = Math.round(wartosc / cel.max * 100) + '% z ' + f(cel.max) + ' ' + jednostka;
      else t.textContent = Math.round(wartosc / cel.max * 100) + '–' + Math.round(wartosc / cel.min * 100) + '% z ' + f(cel.min) + '–' + f(cel.max) + ' ' + jednostka;
      g.appendChild(t);
    }
    d.appendChild(g);
    if (cel) {
      var p = document.createElement('div'); p.className = 'pasek';
      p.setAttribute('role', 'img');
      p.setAttribute('aria-label', nazwa + ': ' + b.textContent + ', ' + g.lastChild.textContent);
      var s = document.createElement('span'); s.className = 'pasek-wyp';
      s.style.width = Math.min(100, wartosc / cel.max * 100) + '%';
      p.appendChild(s);
      if (Math.round(cel.min) !== Math.round(cel.max)) {   // początek zakresu celu
        var z = document.createElement('span'); z.className = 'pasek-znak';
        z.style.left = (cel.min / cel.max * 100) + '%';
        p.appendChild(z);
      }
      d.appendChild(p);
    }
    return d;
  }

  /* Ruch tego dnia — sama informacja obok jedzenia, jak prędkościomierz: nic nie jest odejmowane ani oceniane. */
  function rysujRuch(k) {
    var h = czytaj(KLUCZ_RUCH), box = $('dz-ruch');
    var tr = (Array.isArray(h) ? h : []).filter(function (x) { return x && x.d === k && !x.odpusc; });
    box.textContent = '';
    box.hidden = !tr.length;
    if (!tr.length) return;
    var kcal = 0, bez = false;
    tr.forEach(function (x) { if (typeof x.kcal === 'number') kcal += x.kcal; else bez = true; });
    var g = document.createElement('div'); g.className = 'dz-wiersz-gora';
    var e = document.createElement('span'); e.className = 'kafel-etykieta'; e.textContent = 'Ruch';
    var b = document.createElement('b'); b.textContent = 'ok. ' + Math.round(kcal) + ' kcal';
    var a = document.createElement('a'); a.href = '../ruch/'; a.className = 'dz-cel';
    a.textContent = tr.map(function (x) { return x.r === 'tabata' ? 'Tabata' : x.n; }).filter(function (n, i, t) { return t.indexOf(n) === i; }).join(', ');
    g.appendChild(e); g.appendChild(b); g.appendChild(a);
    var p = document.createElement('p'); p.className = 'drobny';
    p.textContent = 'Szacunek wysiłku z treningów (Compendium of Physical Activities), pokazany obok — narzędzie niczego nie odejmuje od zjedzonego. ' +
      'Szacunek dziennej energii ze wzoru obejmuje już Twoją zwykłą aktywność.' + (bez ? ' Część treningów bez podanej masy ciała nie ma szacunku.' : '');
    box.appendChild(g); box.appendChild(p);
  }

  function rysujDziennik() {
    var k = dzien(), wpisy = dziennik[k] || [], d = new Date(k + 'T12:00:00');
    var nazwa = d.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
    $('dz-tytul').textContent = (k === dzis() ? 'Dziś, ' : k === przesun(dzis(), -1) ? 'Wczoraj, ' : '') + nazwa;
    $('dz-wstecz').disabled = k <= najstarszy();
    $('dz-dalej').disabled = k >= dzis();

    var su = sumaDnia(wpisy), s = su.s, sum = $('dz-suma');
    sum.textContent = '';
    sum.appendChild(wiersz('Energia', s[0], celEnergii(), 'kcal'));
    [['Białko', 1, 'b'], ['Tłuszcz', 2, 't'], ['Węglowodany', 3, 'w'], ['Błonnik', 4, 'bl']].forEach(function (x) {
      var c = celLiczba(x[2]);
      sum.appendChild(wiersz(x[0], s[x[1]], c === null ? null : { min: c, max: c }, 'g'));
    });
    var uw = [];
    if (su.wOg.length) uw.push('Węglowodany w sumie obejmują błonnik tych produktów, bo źródło go nie podaje: ' + su.wOg.join(', ') + '.');
    if (su.bezBl.length) uw.push('Bez danych o błonniku: ' + su.bezBl.join(', ') + '.');
    $('dz-uwaga').textContent = uw.join(' ');
    $('dz-uwaga').hidden = !uw.length;
    rysujRuch(k);

    var lista = $('dz-wpisy'); lista.textContent = '';
    wpisy.forEach(function (x, i) {
      var li = document.createElement('li');
      var h = document.createElement('span'); h.className = 'dz-godz'; h.textContent = x.h || '—';
      var o = document.createElement('span'); o.className = 'dz-opis';
      var n = document.createElement('span'); n.className = 'dz-nazwa'; n.textContent = x.n;
      var m = document.createElement('small');
      var f = x.g / 100;
      m.textContent = (x.s ? x.s + ' szt. · ' : '') + gramy(x.g) + ' · B ' + gramy(x.v[1] * f) + ' · T ' + gramy(x.v[2] * f) + ' · W ' + gramy(x.v[3] * f) +
        ' · ' + { u: 'USDA', e: 'Twoja etykieta', w: 'Twój produkt' }[x.z];
      o.appendChild(n); o.appendChild(m);
      var b = document.createElement('b'); b.textContent = Math.round(x.v[0] * f) + ' kcal';
      var u = document.createElement('button'); u.type = 'button'; u.className = 'przycisk maly'; u.textContent = 'Usuń';
      u.dataset.usun = String(i); u.setAttribute('aria-label', 'Usuń wpis: ' + x.n + ', ' + gramy(x.g));
      li.appendChild(h); li.appendChild(o); li.appendChild(b); li.appendChild(u);
      lista.appendChild(li);
    });
    $('dz-pusto').hidden = wpisy.length > 0;
    $('dz-pusto').textContent = k === dzis() ? 'Dziś nic jeszcze nie zapisano.' : 'Tego dnia nic nie zapisano.';
  }

  function rysujWyborDziennika() {
    var s = $('dz-produkt'); s.textContent = '';
    function grupa(etykieta, pozycje) {
      if (!pozycje.length) return;
      var g = document.createElement('optgroup'); g.label = etykieta;
      pozycje.forEach(function (x) { var o = document.createElement('option'); o.value = x[0]; o.textContent = x[1]; g.appendChild(o); });
      s.appendChild(g);
    }
    grupa('Twoje produkty', wlasne.map(function (x) { return [x.id, x.n]; }));
    KATEGORIE.forEach(function (k) {
      grupa(k + ' (przed gotowaniem)', PRODUKTY.filter(function (p) { return p.kat === k; }).map(function (p) { return [p.id, p.pelna + (etykiety[p.id] ? ' · etykieta' : '')]; }));
    });
    KATEGORIE_INNE.forEach(function (k) {
      grupa(k, INNE.filter(function (p) { return p.kat === k; }).map(function (p) { return [p.id, p.nazwa + (etykiety[p.id] ? ' · etykieta' : '')]; }));
    });
    if (!zywnosc(stan.dzProd)) stan.dzProd = PRODUKTY[0].id;
    s.value = stan.dzProd;
    rysujSztuki(); rysujInfo();
  }
  function gramyDziennika() {
    var n = Number(($('dz-gramy').value || '').replace(',', '.'));
    return n > 0 && n <= 5000 ? Math.round(n * 10) / 10 : null;
  }
  function rysujInfo() {
    var id = stan.dzProd, w = wartosci(id), z = zywnosc(id), g = gramyDziennika(), el = $('dz-info');
    pokazZrodlo(el, id);
    if (g) el.insertBefore(document.createTextNode('Dla ' + gramy(g) + ': ' + Math.round(w.v[0] * g / 100) + ' kcal. '), el.firstChild);
    $('dz-etykieta').textContent = z.wlasny ? 'Zmień mój produkt' : w.z === 'e' ? 'Moja etykieta (zmień)' : 'Moja etykieta';
    $('dz-usun-produkt').hidden = !z.wlasny;
  }

  /* ---------- Sztuki i ilość z ostatniego wpisu ---------- */
  // Najpierw zachęta do zważenia jednej sztuki; potem przyciski „1 szt.”, „2 szt.”… z tą wagą.
  var wybraneSztuki = null;   // liczba sztuk ustawiona przyciskiem; ręczna zmiana gramów ją kasuje
  function rysujSztuki() {
    var id = stan.dzProd, opis = SZTUKI[id], w = miary.sztuki[id], pole = $('dz-sztuki');
    pole.textContent = '';
    pole.hidden = !(opis && w);
    $('dz-zacheta').hidden = !(opis && !w);
    if (!opis) return;
    if (!w) { $('dz-zacheta-tekst').textContent = 'Zważ ' + opis + ' i wpisz wagę. To raz — potem wystarczy wybrać liczbę sztuk, a liczyć się będzie Twoja waga, nie tabelka.'; return; }
    [1, 2, 3, 4].forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'przycisk maly'; b.dataset.sztuki = String(n);
      b.textContent = n + ' szt. · ' + gramy(Math.round(n * w * 10) / 10);
      b.setAttribute('aria-pressed', String(wybraneSztuki === n));
      pole.appendChild(b);
    });
    var p = document.createElement('button');
    p.type = 'button'; p.className = 'przycisk maly dz-zwaz'; p.dataset.zwaz = '1';
    p.textContent = 'Zważ jeszcze raz (teraz 1 szt. = ' + gramy(w) + ')';
    pole.appendChild(p);
  }
  function ustawSztuki(n) {
    wybraneSztuki = n;
    $('dz-gramy').value = przecinek(Math.round(n * miary.sztuki[stan.dzProd] * 10) / 10);
    rysujSztuki(); rysujInfo();
  }
  // Po wyborze produktu: ilość z ostatniego wpisu jako domyślna.
  function podpowiedzIlosc() {
    var o = miary.ostatnie[stan.dzProd], el = $('dz-ostatnio');
    wybraneSztuki = o && o.s && miary.sztuki[stan.dzProd] ? o.s : null;
    $('dz-gramy').value = o ? przecinek(o.g) : '';
    el.textContent = o ? 'Wpisane jak ostatnio: ' + (o.s ? o.s + ' szt., ' : '') + gramy(o.g) + '.' : '';
    el.hidden = !o;
    $('dz-zapamietaj-szt').checked = true;
    rysujSztuki(); rysujInfo();
  }
  function wybierzProduktDziennika(id) {
    stan.dzProd = id; zapisz();
    $('dz-produkt').value = id;
    $('dz-komunikat').textContent = '';
    podpowiedzIlosc();
  }

  /* ---------- Wyszukiwanie produktu ---------- */
  // Bez polskich znaków i wielkości liter: „zolty” znajdzie „żółty”.
  function bezOgonkow(s) {
    return s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function wszystkieProdukty() {
    return wlasne.map(function (x) { return { id: x.id, nazwa: x.n, kat: 'Twoje produkty' }; })
      .concat(PRODUKTY.map(function (p) { return { id: p.id, nazwa: p.pelna, kat: p.kat + ', przed gotowaniem' }; }))
      .concat(INNE.map(function (p) { return { id: p.id, nazwa: p.nazwa, kat: p.kat }; }));
  }
  // Każde wpisane słowo musi pasować do nazwy albo działu. Słowa dłuższe niż 3 litery bez ostatniej litery,
  // żeby odmiana nie przeszkadzała: „jajka” znajdzie „jajko”, „pomidory” — „pomidor”.
  function szukaj(tekst) {
    var slowa = bezOgonkow(tekst).split(/[^a-z0-9%]+/).filter(Boolean).map(function (s) { return s.length > 3 ? s.slice(0, -1) : s; });
    if (!slowa.length) return null;
    function pasuje(t) { t = bezOgonkow(t); return slowa.every(function (s) { return t.indexOf(s) >= 0; }); }
    // Najpierw nazwy; dział („mięso”, „owoce”) tylko wtedy, gdy żadna nazwa nie pasuje — „jajka” to jajko, nie cały nabiał.
    var wszystkie = wszystkieProdukty(), wNazwie = wszystkie.filter(function (p) { return pasuje(p.nazwa); });
    var znalezione = wNazwie.length ? wNazwie : wszystkie.filter(function (p) { return pasuje(p.nazwa + ' ' + p.kat); });
    // Na górę nazwy, w których jakieś słowo zaczyna się od wpisanego tekstu („ma” › Makaron przed basmati).
    function odPoczatku(p) { var t = ' ' + bezOgonkow(p.nazwa).replace(/[^a-z0-9%]+/g, ' '); return slowa.every(function (s) { return t.indexOf(' ' + s) >= 0; }) ? 0 : 1; }
    return znalezione.map(function (p, i) { return { p: p, k: odPoczatku(p), i: i }; })
      .sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (x) { return x.p; });
  }
  var wyniki = [];
  function rysujWyniki() {
    var tekst = $('dz-szukaj').value, lista = $('dz-wyniki'), pusto = $('dz-brak');
    wyniki = szukaj(tekst) || [];
    lista.textContent = '';
    wyniki.slice(0, 10).forEach(function (p) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.dataset.wybierz = p.id;
      b.appendChild(document.createTextNode(p.nazwa + (etykiety[p.id] ? ' · etykieta' : '')));
      var s = document.createElement('small'); s.textContent = p.kat; b.appendChild(s);
      li.appendChild(b); lista.appendChild(li);
    });
    lista.hidden = !wyniki.length;
    pusto.hidden = !(tekst.trim() && !wyniki.length);
    if (wyniki.length > 10) {
      var li = document.createElement('li'); li.className = 'dz-wiecej';
      li.textContent = 'I jeszcze ' + (wyniki.length - 10) + ' — dopisz kolejne słowo.';
      lista.appendChild(li);
    }
  }
  function wybierzZWyszukiwania(id) {
    $('dz-szukaj').value = ''; rysujWyniki();
    wybierzProduktDziennika(id);
    $('dz-gramy').focus();
  }

  /* ---------- Okno etykiety ---------- */
  var okno = null;   // { tryb: 'etykieta'|'nowy'|'wlasny', id }
  var POLA_OKNA = ['okno-kcal', 'okno-b', 'okno-t', 'okno-w', 'okno-bl'];
  function otworzOkno(tryb, id, nazwaNowego) {
    okno = { tryb: tryb, id: id };
    var z = id ? zywnosc(id) : null, v = tryb === 'wlasny' ? wartosci(id).v : tryb === 'etykieta' ? etykiety[id] : null;
    $('okno-tytul').textContent = tryb === 'nowy' ? 'Nowy produkt z etykiety' : tryb === 'wlasny' ? 'Twój produkt' : 'Moja etykieta: ' + z.nazwa;
    $('okno-opis').textContent = tryb === 'etykieta'
      ? 'Te liczby zastąpią dane USDA dla tego produktu — w gotowaniu i w nowych wpisach dziennika. Wpisy już zapisane się nie zmienią.'
      : tryb === 'wlasny' ? 'Zmiana dotyczy nowych wpisów; wpisy już zapisane się nie zmienią.'
      : 'Produkt pojawi się na liście w dzienniku jako „Twoje produkty”.';
    $('okno-nazwa-pole').hidden = tryb === 'etykieta';
    $('okno-nazwa').value = tryb === 'wlasny' ? z.nazwa : (nazwaNowego || '');
    POLA_OKNA.forEach(function (p, i) { $(p).value = v && v[i] !== null ? przecinek(v[i]) : ''; });
    $('okno-usda').hidden = !(tryb === 'etykieta' && etykiety[id]);
    $('okno-blad').textContent = '';
    var d = $('okno-etykieta');
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    (tryb === 'etykieta' ? $('okno-kcal') : $('okno-nazwa')).focus();
  }
  function zamknijOkno() {
    var d = $('okno-etykieta');
    if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
    okno = null;
  }
  function zapiszOkno() {
    var v = POLA_OKNA.map(function (p) {
      var s = $(p).value.replace(',', '.').trim();
      return s === '' ? null : Number(s);
    });
    var blad = '';
    if (v.slice(0, 4).some(function (x) { return x === null; })) blad = 'Wpisz energię, białko, tłuszcz i węglowodany (błonnik — jeśli jest na etykiecie).';
    else if (v.some(function (x, i) { return x !== null && !(isFinite(x) && x >= 0 && x <= (i === 0 ? 900 : 100)); })) blad = 'Sprawdź liczby: energia 0–900 kcal, pozostałe 0–100 g w 100 g produktu.';
    else if (v[1] + v[2] + v[3] + (v[4] || 0) > 100.5) blad = 'Białko, tłuszcz, węglowodany i błonnik razem nie mogą przekroczyć 100 g w 100 g produktu.';
    var nazwa = $('okno-nazwa').value.trim().replace(/\s+/g, ' ');
    if (!blad && okno.tryb !== 'etykieta' && !nazwa) blad = 'Wpisz nazwę produktu.';
    if (blad) { $('okno-blad').textContent = blad; return; }
    v = v.map(function (x) { return x === null ? null : r2(x); });
    if (okno.tryb === 'etykieta') { etykiety[okno.id] = v; pisz(KLUCZ_ETYKIETY, etykiety); }
    else if (okno.tryb === 'wlasny') {
      wlasne.forEach(function (x) { if (x.id === okno.id) { x.n = nazwa.slice(0, 60); x.v = v; } });
      pisz(KLUCZ_WLASNE, wlasne);
    } else {
      var id = 'w' + Date.now().toString(36);
      wlasne.push({ id: id, n: nazwa.slice(0, 60), v: v });
      pisz(KLUCZ_WLASNE, wlasne);
      stan.dzProd = id; zapisz();
    }
    var nowy = okno.tryb === 'nowy';
    zamknijOkno(); poZmianieProduktow();
    if (nowy) podpowiedzIlosc();
  }
  function poZmianieProduktow() { rysujWyborDziennika(); rysujOdzywcze(); }

  // Przycisk, który trzeba kliknąć dwa razy (bez okien potwierdzenia przeglądarki).
  function dwaRazy(przycisk, pytanie, akcja) {
    var tekst = przycisk.textContent, czas = null;
    przycisk.addEventListener('click', function () {
      if (przycisk.dataset.pyta) { clearTimeout(czas); delete przycisk.dataset.pyta; przycisk.textContent = tekst; akcja(); return; }
      przycisk.dataset.pyta = '1'; przycisk.textContent = pytanie;
      czas = setTimeout(function () { delete przycisk.dataset.pyta; przycisk.textContent = tekst; }, 5000);
    });
  }

  /* ---------- Zakładki ---------- */
  function pokazZakladke(z, fokus) {
    stan.zakl = z; zapisz();
    ['gotowanie', 'dziennik'].forEach(function (n) {
      var t = $('zakl-' + n), wl = n === z;
      t.setAttribute('aria-selected', String(wl)); t.tabIndex = wl ? 0 : -1;
      $('panel-' + n).hidden = !wl;
      if (wl && fokus) t.focus();
    });
    if (z === 'dziennik') rysujDziennik();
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
    document.title = biegnie() ? mmss(r) + ' · Jedzenie' : 'Jedzenie — Asystent nawyków — Solutor';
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

  /* ---------- Zdarzenia: gotowanie ---------- */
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
    $('odz-komunikat').textContent = '';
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
  document.querySelectorAll('[data-waga]').forEach(function (b) {
    b.addEventListener('click', function () { ustawWage(b.dataset.waga); });
  });
  $('odz-dodaj').addEventListener('click', function () {
    var w = dodajDoDziennika(dzis(), stan.prod, gramyPorcji());
    $('odz-komunikat').textContent = 'Dodano do dzisiejszego dziennika: ' + gramy(w.g) + ', ' + Math.round(w.v[0] * w.g / 100) + ' kcal.';
    rysujDziennik();
  });
  $('odz-etykieta').addEventListener('click', function () { otworzOkno('etykieta', stan.prod); });

  /* ---------- Zdarzenia: energia i cele ---------- */
  ['en-wiek', 'en-wzrost', 'en-masa'].forEach(function (id) { $(id).addEventListener('input', rysujEnergie); });
  $('en-tryb').addEventListener('change', rysujEnergie);
  document.querySelectorAll('input[name="plec"]').forEach(function (r) { r.addEventListener('change', rysujEnergie); });
  $('en-pamietaj').addEventListener('change', zapiszProfil);
  Object.keys(POLA_CELOW).forEach(function (k) {
    $(POLA_CELOW[k]).addEventListener('input', function () { cele[k] = this.value.slice(0, 8); zapiszCele(); rysujCele(); });
  });
  document.querySelectorAll('input[name="cel-tryb"]').forEach(function (r) {
    r.addEventListener('change', function () { cele.tryb = r.value; zapiszCele(); rysujCele(); });
  });

  /* ---------- Zdarzenia: dziennik ---------- */
  $('dz-wstecz').addEventListener('click', function () { ogladany = przesun(dzien(), -1); rysujDziennik(); });
  $('dz-dalej').addEventListener('click', function () { var n = przesun(dzien(), 1); ogladany = n >= dzis() ? null : n; rysujDziennik(); });
  $('dz-produkt').addEventListener('change', function () { wybierzProduktDziennika(this.value); });
  $('dz-gramy').addEventListener('input', function () { wybraneSztuki = null; rysujSztuki(); rysujInfo(); });
  $('dz-sztuki').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sztuki]');
    if (b) { ustawSztuki(Number(b.dataset.sztuki)); return; }
    if (e.target.closest('[data-zwaz]')) {
      delete miary.sztuki[stan.dzProd]; zapiszMiary();
      wybraneSztuki = null; $('dz-gramy').value = ''; $('dz-zapamietaj-szt').checked = true;
      rysujSztuki(); rysujInfo(); $('dz-gramy').focus();
    }
  });
  function dodajZFormularza() {
    var g = gramyDziennika(), k = $('dz-komunikat');
    k.classList.remove('blad');
    if (!g) { k.classList.add('blad'); k.textContent = 'Wpisz, ile gramów (1–5000).'; $('dz-gramy').focus(); return; }
    var id = stan.dzProd, s = null, nowaSztuka = false;
    if (SZTUKI[id] && !miary.sztuki[id]) {
      if ($('dz-zapamietaj-szt').checked && g <= 2000) { miary.sztuki[id] = g; s = 1; nowaSztuka = true; }
    } else if (wybraneSztuki && miary.sztuki[id] && Math.abs(wybraneSztuki * miary.sztuki[id] - g) < 0.06) s = wybraneSztuki;
    miary.ostatnie[id] = s ? { g: g, s: s } : { g: g };
    zapiszMiary();
    var w = dodajDoDziennika(dzien(), id, g, s);
    k.textContent = 'Dodano: ' + w.n + ', ' + (s ? s + ' szt., ' : '') + gramy(g) + ', ' + Math.round(w.v[0] * g / 100) + ' kcal.' +
      (nowaSztuka ? ' Zapamiętana waga jednej sztuki: ' + gramy(g) + '.' : '');
    podpowiedzIlosc(); rysujDziennik();
  }
  $('dz-dodaj').addEventListener('click', dodajZFormularza);
  $('dz-gramy').addEventListener('keydown', function (e) { if (e.key === 'Enter') dodajZFormularza(); });
  $('dz-wpisy').addEventListener('click', function (e) {
    var b = e.target.closest('[data-usun]'); if (!b) return;
    var k = dzien(), i = Number(b.dataset.usun);
    if (dziennik[k] && dziennik[k][i]) { dziennik[k].splice(i, 1); zapiszDziennik(); rysujDziennik(); }
  });
  $('dz-etykieta').addEventListener('click', function () { otworzOkno(zywnosc(stan.dzProd).wlasny ? 'wlasny' : 'etykieta', stan.dzProd); });
  $('dz-nowy').addEventListener('click', function () { otworzOkno('nowy', null); });
  $('dz-szukaj').addEventListener('input', rysujWyniki);
  $('dz-szukaj').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && wyniki.length) { e.preventDefault(); wybierzZWyszukiwania(wyniki[0].id); }
    if (e.key === 'Escape') { this.value = ''; rysujWyniki(); }
  });
  $('dz-wyniki').addEventListener('click', function (e) {
    var b = e.target.closest('[data-wybierz]'); if (b) wybierzZWyszukiwania(b.dataset.wybierz);
  });
  $('dz-brak-nowy').addEventListener('click', function () {
    var n = $('dz-szukaj').value.trim().replace(/\s+/g, ' ').slice(0, 60);
    $('dz-szukaj').value = ''; rysujWyniki();
    otworzOkno('nowy', null, n);
  });
  dwaRazy($('dz-usun-produkt'), 'Na pewno? Kliknij jeszcze raz', function () {
    wlasne = wlasne.filter(function (x) { return x.id !== stan.dzProd; });
    pisz(KLUCZ_WLASNE, wlasne);
    delete miary.ostatnie[stan.dzProd]; zapiszMiary();
    stan.dzProd = PRODUKTY[0].id; zapisz();
    poZmianieProduktow(); podpowiedzIlosc();
    $('dz-komunikat').textContent = 'Produkt usunięty z listy. Zapisane wpisy zostały.';
  });
  dwaRazy($('usun-wszystko'), 'Na pewno? Kliknij jeszcze raz', function () {
    [KLUCZ_DZIENNIK, KLUCZ_ETYKIETY, KLUCZ_WLASNE, KLUCZ_CELE, KLUCZ_MIARY].forEach(usun);
    dziennik = {}; etykiety = {}; wlasne = []; cele = { tryb: 'kcal' }; miary = { sztuki: {}, ostatnie: {} };
    Object.keys(POLA_CELOW).forEach(function (k) { $(POLA_CELOW[k]).value = ''; });
    stan.dzProd = PRODUKTY[0].id; zapisz();
    $('usun-komunikat').textContent = 'Usunięto. Dane do szacunku energii usuwa odznaczenie „Zapamiętaj”.';
    poZmianieProduktow(); podpowiedzIlosc(); rysujCele();
  });

  /* ---------- Zdarzenia: okno etykiety ---------- */
  $('okno-zapisz').addEventListener('click', zapiszOkno);
  $('okno-anuluj').addEventListener('click', zamknijOkno);
  $('okno-etykieta').addEventListener('close', function () { okno = null; });
  $('okno-etykieta').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') zapiszOkno(); });
  $('okno-usda').addEventListener('click', function () {
    delete etykiety[okno.id]; pisz(KLUCZ_ETYKIETY, etykiety);
    zamknijOkno(); poZmianieProduktow();
  });

  /* ---------- Zdarzenia: zakładki ---------- */
  ['gotowanie', 'dziennik'].forEach(function (n) {
    $('zakl-' + n).addEventListener('click', function () { pokazZakladke(n); });
    $('zakl-' + n).addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pokazZakladke(n === 'gotowanie' ? 'dziennik' : 'gotowanie', true);
    });
  });

  /* ---------- Zdarzenia: minutnik ---------- */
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
    if (document.visibilityState === 'visible') {
      if (biegnie()) { tik(); trzymajEkran(); }
      if (stan.zakl === 'dziennik') rysujDziennik();   // po północy „Dziś” przechodzi na nowy dzień
    }
  });

  /* ---------- Start ---------- */
  wczytaj();
  wczytajProfil();
  Object.keys(POLA_CELOW).forEach(function (k) { if (cele[k]) $(POLA_CELOW[k]).value = cele[k]; });
  if (!mt) nowyMinutnik(produkt(stan.prod));
  $('ekran').textContent = 'wakeLock' in navigator
    ? 'Gdy minutnik działa, ekran telefonu nie zgaśnie.'
    : 'Ta przeglądarka może wygasić ekran. Minutnik liczy dalej, ale sygnał usłyszysz dopiero po włączeniu ekranu.';
  rysujWybor(); rysujWynik(); rysujMinutnik(); rysujWyborDziennika(); podpowiedzIlosc(); rysujEnergie();
  pokazZakladke(stan.zakl);
  if (mt.koniec) {
    if (mt.koniec <= Date.now()) koniecEtapu(false);
    else { tykanie = setInterval(tik, 250); trzymajEkran(); }   // dźwięk wróci po pierwszym kliknięciu na stronie
  }
  document.addEventListener('click', zapewnijDzwiek, { once: true });
})();
