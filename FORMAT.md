# Format pliku lekcji (korki-lekcja, wersja 1)

Jedna lekcja to jeden plik JSON. Wzorem jest `lekcje/calki.json`. Lekcję dodaje się na dwa sposoby:
- na stałe, dla wszystkich: plik do `lekcje/` i jego nazwa do `lekcje/index.json`;
- w jednej przeglądarce: zakładka „Lekcje”, przycisk „Wybierz plik”.

Przed wydaniem sprawdź plik: `Mat.waliduj(lekcja)` z `mat.js` ma zwrócić pustą listę, a każda pułapka ma trafiać w swój komentarz.

## Pola lekcji
`format` "korki-lekcja", `wersja` 1, `id` (małe litery, cyfry, myślniki), `tytul`, `przedmiot`, `opis`, `cel` {tekst, wzor},
`umiejetnosci` [{id, nazwa, modul, sukces}], `bledy` {kod: {nazwa, rada, modul, um}}, `moduly`, `sciaga` [{dzial, opis?, wpisy: [{id, nazwa, wzor, opis}]}].

## Moduł
`id`, `tytul`, `opis`, `um` [umiejętności], `wzory` [id wpisów ściągi], `skrot` (reguła w dwóch zdaniach, tryb „Skrót”), `kroki`, `test` (1–2 zadania, tryb „Sprawdź”).
Moduł z zadaniami samodzielnymi zamiast kroków ma `typ` "trening", `wstep` i `zadania` z polem `poziom` 1–3.
Krok z `"min": true` zostaje w trybie „Skrót”.

## Kroki (`typ`)
- `info`: tekst, dalej (napis na przycisku)
- `wybor`: pytanie, opcje [{t, ok?, k (komentarz), kod?}]
- `wpisz`: pytanie, wzor (TeX), tryb, ok, podpowiedzi [], rozwiazanie, pulapki [{w, kod, m}], um
  - tryb `calka` (domyślny): f, F, rozpisane? Uznaje każdą poprawną postać, pilnuje + C i modułu, sam rozpoznaje typowe błędy.
  - tryb `rownosc`: odp, bez ["pierw", "ulamek"], skladniki, zC, kod. Do pochodnych, przekształceń, wzorów funkcji.
  - tryb `liczba`: odp, także "inf", "-inf", "nie istnieje". Do granic i pojedynczych wartości.
  - tryb `tekst`: odp (napis albo lista napisów). Do przedziałów, np. "(-inf;1)".
  - `klocki`: [id wcześniejszych kroków], których wyniki można wstawić dotknięciem; `punkty`: własne x do sprawdzania (min. 3), gdy dziedzina jest wąska.
- `blad`: pytanie, linie [TeX], bledna (indeks od 0), ok, inne {indeks: komentarz}, kod
- `dopasuj`: pytanie, pary [[lewa, prawa]], ok, kod
- `widget`: tekst, rodzaj `pole` (f, F, od, do, start, osX, gora, goraJ, dol, dolJ, wniosek), `stalaC` (F, od, do, x0), `cykl` (punkty, przod, tyl)

Teksty: `$wzór$`, `$$wzór$$`, `**pogrubienie**`, pusta linia to nowy akapit. Wyrażenia do sprawdzania (f, F, odp, w) zapisuje się tak, jak wpisuje je uczeń: x^(2/3), √[7](x^4), ln|x|, tg x.

Postępy ucznia są przypięte do `id` lekcji, modułu i kolejności kroków. W wydanej lekcji nowe kroki dopisuj na końcu listy.
