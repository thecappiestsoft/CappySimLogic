# Dostępność: CappySimLogic

Cel: WCAG 2.2, poziom AA. Wzorzec: cappy-a11y v1.
Ostatni przegląd: 2026-12-27 (axe-core w Chrome, skrypt przechodzący ekran startowy klawiszem Tab, szerokość 320 px czyli powiększenie 400%).

Czytnik ekranu (NVDA) i test ręczny: jeszcze nie wykonane.

Błędy WCAG w axe przed i po poprawkach: 126 → 0. Liczone łącznie na 76 ekranach, po polsku i angielsku, przy 1280 i 320 px. Test automatyczny wykrywa tylko część problemów.

## Spełnione

- [x] Jest link „Przejdź do treści” (2.4.1), główny obszar strony, nagłówek główny (1.3.1)
- [x] Język strony zmienia się razem z PL/EN (3.1.1)
- [x] Klawisz Tab w oknie startowym przechodzi przez 13 elementów i wraca na początek. Każdy ma nazwę (2.1.1, 2.1.2, 4.1.2)
- [x] Sprawdzone okno ma nazwę, przejmuje fokus (2.4.3, 4.1.2)
- [x] „Lista elementów” pokazuje słowami wszystko z płótna. Można z niej dodać, zaznaczyć, połączyć i usunąć elementy bez myszy (1.1.1, 2.1.1, 2.5.7). Wejścia i wyjścia bramek mają osobne pozycje
- [x] Płótno z klawiatury: Page Down i Page Up chodzą po elementach, strzałki przesuwają, a czytnik słyszy nazwę i położenie (2.1.1, 4.1.3)
- [x] Enter i spacja dodają element z palety
- [x] Enter na płótnie zmienia zaznaczony przełącznik. Wiersze tabeli prawdy i pola mapy Karnaugha działają z klawiatury

## Do zrobienia

- [ ] Test z NVDA i ręczny test klawiaturą.
- [ ] Zamykanie okien klawiszem Esc i powrót fokusu: w teście nie potwierdzone.
- [ ] Klawiatura na dalszych ekranach: skrypt sprawdził tylko ekran startowy i jedno okno.

## Znane ograniczenia

- Okna startowego nie zamyka Esc: trzeba wybrać szablon albo pusty projekt.

## Zgłaszanie problemów

Problemy z dostępnością: zakładka Issues w tym repozytorium albo kontakt przez cappysoft.pl.
