# rota – Glücksrad aus einer Liste

**rota** baut aus einer editierbaren Liste ein animiertes, gewichtetes Glücksrad – vollständig im Browser, ohne Backend, Build-Schritt oder externe Abhängigkeiten.

## Funktionsweise

- **Liste bearbeiten:** 0 bis 24 Einträge mit Bezeichnung, Gewicht (1–100) und Farbe aus einer festen Palette verwalten, umsortieren und einzeln löschen.
- **Werteliste einfügen:** mehrere Bezeichnungen auf einmal aus einem Textfeld übernehmen – getrennt durch Zeilenumbrüche, Kommas, Semikolons oder Tabs.
- **Mehrfach löschen:** Mit „Einträge löschen“ alle Einträge als Löschkandidaten markieren, einzelne per Klick abwählen und mit einem zweiten Klick die verbliebenen Kandidaten entfernen.
- **Live-Vorschau:** Das Rad zeigt alle Einträge in Listenreihenfolge mit proportionalen Segmenten und automatisch vergebenen Farben.
- **Faires Drehen:** Der Gewinner wird vor der Animation per `crypto.getRandomValues` gewichtet gezogen; die 4,5-sekündige Animation ist rein visuell. Bei `prefers-reduced-motion` erscheint das Ergebnis ohne Animation.
- **Ergebnis & Verlauf:** Gewinneranzeige mit Hervorhebung und die letzten 20 Ziehungen; der Verlauf bleibt auch beim Umbenennen, Umfärben oder Löschen von Einträgen erhalten.
- **Lokale Speicherung:** Einträge und Verlauf bleiben in `localStorage` des Browsers. Es gibt keine Konten, keine Telemetrie und keine Netzwerkanfragen über die eigenen Dateien hinaus.
- **Barrierefrei & responsiv:** Tastaturbedienung, Fokusführung, Screenreader-Unterstützung, sichtbare Fokuszustände und Layouts ab 320 px Breite.

## Lokal starten

Voraussetzung: Python 3 für den statischen Server, Node.js ≥ 20 für die Tests.

```bash
npm start
```

Die App läuft anschließend unter `http://localhost:4173`.

```bash
npm test
```

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `index.html` | statische Oberfläche mit CSP |
| `styles.css` | Gestaltung und responsive Layouts |
| `src/` | ES-Module für Zustand, Zufall, Radmathematik, SVG-Rad, Speicherung und Ablaufsteuerung |
| `tests/` | Unit-Tests der DOM-freien Module |
| `SPEC.md` | fachliche und technische Spezifikation |
| `AGENTS.md` | Arbeits- und Prüfregeln für die Weiterentwicklung |

Da die App aus rein statischen Dateien besteht, kann sie direkt über GitHub Pages oder einen anderen Static-Host ausgeliefert werden.

## Herkunft & Umsetzung

- **Konzeption und Prompting:** Alexander Winkler ([winkler@zib.de](mailto:winkler@zib.de))
- **Umsetzung:** KI-Modell `zib/konrad-1.3` (basierend auf DeepSeek-V4.1-Flash-1214)

## Lizenz

Veröffentlicht unter der [MIT-Lizenz](./LICENSE).
