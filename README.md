# 🦫 CappySimLogic

🌐 **Opis, zrzuty ekranu i wskazówki dla nauczycieli:** [CappySimLogic na CappySoft.pl](https://cappysoft.pl/2026/12/18/cappysimlogic/)

**Symulator układów logicznych w przeglądarce.** Przeciągasz na planszę przełączniki, bramki i diody, łączysz je przewodami i od razu widzisz, jak płynie sygnał: zielony przewód to 1, szary to 0. Program sam układa **tabelę prawdy**, wyprowadza **wyrażenie logiczne**, **upraszcza** je i rysuje **mapę Karnaugha**. Działa też w drugą stronę: z wyrażenia albo z tabeli prawdy zbuduje gotowy układ.

Program jest pomyślany dla uczniów (informatyka, technika, technik informatyk i elektronik) i nauczycieli. Działa bez instalacji i bez internetu, a pliki zostają na Twoim komputerze.

👉 **Uruchom:** otwórz `index.html` albo jednoplikową wersję `dist/CappySimLogic.html`.

---

## Co potrafi

### Elementy
| Grupa | Elementy |
|---|---|
| 🎚 Wejścia | przełącznik, przycisk chwilowy, zegar (z okresem), stała 0/1, liczba wielobitowa (▲▼) |
| 🔣 Bramki | AND, OR, NOT, NAND, NOR, XOR, XNOR, bufor; 2–8 wejść |
| 💡 Wyjścia | dioda LED (kolory), wyświetlacz 7-segmentowy, wyświetlacz HEX, liczba |
| 🧠 Pamięć | zatrzask SR, zatrzask D, przerzutniki D, JK i T (zbocze narastające), licznik 4-bitowy |
| 🧩 Bloki | półsumator, sumator pełny, sumator 4-bitowy, multipleksery 2:1 i 4:1, dekoder 2→4, dekoder na 7 segmentów, komparator |
| 📝 Inne | napis, karteczka |

- Symbole bramek do wyboru: **amerykańskie (ANSI)** albo **prostokątne (IEC, jak w normach PN-EN)**.
- Każdy element można obracać. Po zaznaczeniu bramki panel pokazuje, jak działa, razem z jej tabelą prawdy.

### Edycja
- Elementy przeciągasz z palety (z wyszukiwarką) albo dodajesz kliknięciem. Siatka przyciąga elementy.
- **Przewód** rysujesz, przeciągając od kropki wyjścia do kółka wejścia. Wolne wejścia mają czerwone kółko. Przeciągnięcie końca przewodu przepina go albo odłącza.
- Przewody prowadzą się same pod kątem prostym, a pionowy odcinek można przesunąć ręcznie.
- Dostępne są: zaznaczanie ramką, kopiuj / wklej / duplikuj, cofanie i ponawianie, podpisy (A, B, C… nadawane automatycznie) oraz przesuwanie i powiększanie planszy.

### Symulacja
- Sygnały rozchodzą się falami, tak jak w prawdziwym układzie: wszystkie elementy liczą równocześnie. Dzięki temu przerzutniki taktowane wspólnym zegarem działają poprawnie.
- Program wykrywa **oscylację** (np. bramka NOT połączona sama ze sobą) i **wyścig sygnałów** (np. S i R zatrzasku puszczone naraz). Wyjaśnia, co się stało, a migoczące elementy zaznacza na czerwono.
- Zegar ma przyciski ▶ Start / ⏸ Pauza, ⏭ jeden takt i ⟲ zerowanie, a szybkość wynosi od 0,5 do 10 Hz.

### Analiza (panel na dole)
- **📋 Tabela prawdy** do 10 wejść. Bieżący stan jest podświetlony, a kliknięcie wiersza ustawia przełączniki.
- **🧮 Wyrażenia** w czterech zapisach (`A·B + ¬C`, `A ∧ B ∨ ¬C`, `A AND B`, `A && !B`):
  - wyrażenie odczytane z budowy układu,
  - postać kanoniczna (suma iloczynów),
  - **najprostsza postać** z minimalizacji metodą Quine’a–McCluskeya.

  Jednym kliknięciem zbudujesz **uproszczony układ** albo jego wersję **tylko z bramek NAND** lub **tylko z NOR**.
- **🗺 Mapa Karnaugha** dla 2–4 wejść, z kolorowymi grupami (także przez brzeg mapy) i legendą iloczynów.
- **📈 Przebiegi czasowe** wejść, przerzutników i wyjść.

### Budowa układu
- **Z wyrażenia** (`Y = A·B + ¬C`, także kilka wyjść naraz). Rozumie zapisy `AND OR NOT XOR`, `oraz lub nie albo`, `· * & ∧`, `+ | ∨`, `¬ ! ~`, `A'`, `⊕ ^`, `AB`. Układ można zbudować dokładnie wg zapisu, uproszczony albo tylko z NAND / NOR.
- **Z tabeli prawdy**: klikasz zera i jedynki (1–5 wejść, 1–3 wyjścia), a program sam znajduje najprostsze wyrażenia.

## Zapis, eksport, import i druk

| Rodzaj | Formaty |
|---|---|
| Projekt | **`.CappySimLogic`** (JSON) z autozapisem i listą ostatnich projektów |
| Obrazy | PNG, JPG, SVG schematu; SVG przebiegów czasowych |
| Dokumenty | PDF (schemat i tabela prawdy), **Word – gotowe sprawozdanie** (schemat, tabela, wyrażenia, mapy Karnaugha), **PowerPoint**, strona HTML, Markdown |
| Tabela prawdy | CSV, **Excel** |
| Języki opisu sprzętu | **Verilog** (`.v`) i **VHDL** (`.vhd`): do symulatorów i układów FPGA, łącznie z przerzutnikami i licznikami |
| Import | `.CappySimLogic`, **tabela prawdy CSV** (program buduje z niej układ), plik `.txt` z wyrażeniami |

**🖨️ Druk** (Ctrl+P) obejmuje schemat i opcjonalnie tabelę prawdy, mapy Karnaugha i przebiegi. Tryb **🖤 oszczędzania tuszu** daje czarne linie i białe wypełnienia, a przewody z 1 są grubsze. Jest on widoczny w podglądzie.

## Gotowe przykłady
- 🚨 alarm w domu (pierwszy układ: (drzwi lub okno) i uzbrojony);
- 🗳️ głosowanie większością (2 z 3);
- 🔐 zamek szyfrowy (kod 1011);
- ➕ półsumator i 🧮 sumator pełny;
- 🔢 sumator liczb 4-bitowych;
- 🧠 pamięć: zatrzask SR z bramek NOR;
- ⏱️ licznik 0–15 z przerzutników T z wyświetlaczem HEX;
- 8️⃣ dekoder wyświetlacza 7-segmentowego.

## Skróty

| Klawisz | Działanie |
|---|---|
| R / Shift+R | obróć |
| Del | usuń |
| Ctrl+C / X / V / D | kopiuj / wytnij / wklej / duplikuj |
| Ctrl+Z / Ctrl+Y | cofnij / ponów |
| Ctrl+A | zaznacz wszystko |
| strzałki (Shift) | przesuń o 10 (50) |
| 0 / 1 | ustaw zaznaczony przełącznik |
| P / T | uruchom / zatrzymaj zegar; jeden takt |
| kółko myszy, spacja + przeciągnij | przesuwanie planszy |
| Ctrl + kółko, + / − | powiększenie |
| Ctrl+0 | pokaż cały układ |
| Ctrl+S / Ctrl+O / Ctrl+E / Ctrl+P | zapisz / otwórz / eksport / druk |
| F1 | pomoc |

Adres `index.html?template=counter&lang=en` otwiera wybrany przykład i język. `?expr=Y=A LUB NIE B;Z=A ORAZ B` buduje układ z wyrażeń (`&title=…`, `&note=…` – notatka obok, `&tab=table|expr|kmap|timing` – zakładka na dole). Parametry można też podać po `#`. Z `&embed=1` program działa w trybie osadzonym w kursie CappyPasta – Algorytmy: nie zapisuje projektu ani listy ostatnich, a Esc zamyka okno laboratorium.

## Budowa

Czysty JavaScript bez bibliotek i bez kroku budowania.

- `js/kapi-office.js`: wspólny moduł CappyOffice (DOCX, PDF, PPTX, XLSX, ZIP, BMP, druk); nie zmieniać w aplikacji
- `js/util.js`: tekst, pobieranie
- `js/model.js`: projekt, elementy, obroty, piny, trasy przewodów, historia
- `js/comps.js`: 33 elementy, czyli rysunek (ANSI i IEC), piny i działanie
- `js/sim.js`: symulacja falami, rozstrzyganie wyścigów, wykrywanie oscylacji, zegar, przebiegi, obliczenia do tabeli prawdy
- `js/render.js`: rysowanie układu, kropki rozgałęzień, SVG do eksportu
- `js/analyze.js`: tabela prawdy, wyrażenia z budowy układu, Quine–McCluskey, mapa Karnaugha, parser wyrażeń, budowa układu, zamiana na NAND / NOR
- `js/templates.js`: przykłady
- `js/office.js`: podłączenie CappyOffice do aplikacji
- `js/editor.js`: plansza, zaznaczanie, przewody, mysz i klawiatura
- `js/io.js`: eksporty (w tym Verilog i VHDL), importy, druk
- `js/ui.js`: menu, paleta, panel właściwości, panel analizy, okna
- `js/app.js`: start, zapis i odczyt, autozapis, logo
- `tools/test.py`: testy w Chromium (Playwright):
  - elementy w obu stylach i 4 obrotach, tabele prawdy bramek,
  - przykłady (sumatory, licznik, zatrzask, przerzutnik D, dekoder), oscylacja,
  - parser, minimalizacja, NAND / NOR, budowa z wyrażenia i tabeli,
  - mysz (paleta, przewody, przełączniki, przesuwanie, ramka), panel analizy,
  - druk czarno-biały, wszystkie eksporty i importy, LibreOffice
- `tools/safe-test.js`: spreparowany plik, tabela CSV, autozapis, schowek, ustawienia i adres niczego nie uruchamiają w aplikacji ani w eksportach, a zwykłe pliki otwierają się bez zmian (`node tools/safe-test.js`, bez bibliotek, potrzebny Chrome lub Edge)
- `tools/bundle.js`: wersja w jednym pliku `dist/CappySimLogic.html`

```
pip install playwright pypdf python-docx python-pptx openpyxl
python -m playwright install chromium
python tools/test.py
```

## Źródła

- C. E. Shannon, *A Symbolic Analysis of Relay and Switching Circuits*, Transactions of the AIEE 57, 1938: algebra Boole’a w układach przełączających.
- M. Karnaugh, *The Map Method for Synthesis of Combinational Logic Circuits*, Transactions of the AIEE 72, 1953.
- W. V. Quine, *The Problem of Simplifying Truth Functions*, American Mathematical Monthly 59, 1952; E. J. McCluskey, *Minimization of Boolean Functions*, Bell System Technical Journal 35, 1956.
- J. Kalisz, *Podstawy elektroniki cyfrowej*, WKŁ: bramki, przerzutniki, liczniki i minimalizacja w ujęciu podręcznikowym.
- M. M. Mano, M. D. Ciletti, *Digital Design*, Pearson: projektowanie układów kombinacyjnych i sekwencyjnych.
- IEC 60617 / PN-EN 60617-12, *Symbole graficzne stosowane w schematach – elementy logiczne binarne*; IEEE Std 91-1984, *Graphic Symbols for Logic Functions*.
- IEEE Std 1364, *Verilog Hardware Description Language*; IEEE Std 1076, *VHDL Language Reference Manual*.
- Podstawa programowa kształcenia ogólnego (informatyka) oraz kształcenia w zawodach technik informatyk i technik elektronik: układy logiczne i systemy liczbowe.

## Program na Windows, macOS i Linux

Gotowe wersje, które działają bez internetu i przeglądarki, są w [wydaniach](https://github.com/thecappiestsoft/CappySimLogic/releases/latest). Nie mają płatnego podpisu, więc przy pierwszym uruchomieniu system pokaże ostrzeżenie.

Buduje je GitHub Actions z folderu [`desktop/`](desktop): podnieś wersję w `desktop/package.json`, scal zmianę i dodaj tag z tym samym numerem, np. `v1.0.1`. Paczki trafią do szkicu wydania.

## Licencja

Kod: [MIT](LICENSE). © 2026 [CappySoft.pl](https://cappysoft.pl)

## Dostępność

Stan dostępności (WCAG 2.2 AA) opisuje [DOSTEPNOSC.md](DOSTEPNOSC.md).
