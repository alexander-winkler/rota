# AGENTS.md – Arbeitsanweisungen für Coding-Agents

## 1. Projektüberblick

**rota** ist eine rein clientseitige Single-Page-Web-App: Aus einer ein- und ausklappbaren Liste wird ein animiertes, gewichtetes Glücksrad gebaut. Die Oberfläche ist deutsch, die App benötigt kein Backend, keinen Build-Schritt und keine externen Abhängigkeiten und läuft vollständig im Browser. Der aktuelle Speicherstand liegt in `localStorage`.

**Aktueller Stand:** Die MVP-Implementierung liegt in `index.html`, `styles.css`, `src/` und `tests/`; die Befehle unten stehen zur Verfügung. Die folgenden Pfade und die `package.json` beschreiben diesen umgesetzten Stand.

## 2. Verbindliche Quellen und Rangfolge

1. **`SPEC.md`** ist die fachliche und technische Wahrheit: Verhalten, Konstanten, Datenmodell, Algorithmen, Abnahmekriterien.
2. **`AGENTS.md`** (diese Datei) regelt, *wie* gearbeitet wird: Architektur, Konventionen, Prüfungen, Definition of Done.
3. Der bestehende Code und die Tests zeigen den umgesetzten Stand.

Bei Widersprüchen nicht raten und nicht stillschweigend abweichen. Wenn eine Anforderung mehrdeutig ist, die kleinste mit `SPEC.md` vereinbare Lösung wählen und die Annahme im Abschlussbericht nennen. Wenn sichtbares Verhalten, Datenmodell, Konstanten oder Abnahmekriterien geändert werden müssten, zuerst `SPEC.md` aktualisieren oder beim Nutzer nachfragen. `AGENTS.md` bei geänderten Arbeitsregeln ebenfalls aktualisieren.

## 3. Nicht verhandelbare Leitplanken

### 3.1 Stack und Abhängigkeiten

- HTML5, CSS3 und JavaScript ES2022 als native ES-Module. **Kein Framework, kein TypeScript, kein Bundler, kein Transpiler.**
- Keine Laufzeitabhängigkeiten. `package.json` enthält nur Metadaten und Skripte, keine `dependencies`/`devDependencies`. Neue Abhängigkeiten – auch reine Dev-Abhängigkeiten wie Playwright oder ESLint – nur nach ausdrücklicher Zustimmung des Nutzers.
- Kein Build-Schritt. Die Seite wird statisch über HTTP(S) ausgeliefert; `file://` ist nicht unterstützt.
- Das Rad ist ein inline aufgebautes SVG (`document.createElementNS`), kein Canvas, kein HTML-String.
- Konstanten und Palettenwerte leben ausschließlich in `src/constants.js`; keine duplizierten Zahlen im Code.

### 3.2 Sicherheit und Datenschutz

- Rein clientseitig: keine Telemetrie, keine Analyse, keine Secrets und keine Netzwerkanfragen außer dem Laden der eigenen statischen Dateien. Der URL-Hash mit dem Teilen-Link wird nicht an den Server übertragen; Titel-, Eintrags- und Einstellungsdaten gelangen nur durch den ausdrücklichen Share-Klick in die Zwischenablage/URL und nie in Konsole oder Fehlermeldungen.
- Die CSP aus `SPEC.md` (Abschnitt 9.3) steht als `<meta>`-Tag vor allen Ressourcen im `<head>`. Keine Inline-Skripte, keine Inline-Styles, keine `on*`-Attribute, kein `eval`, kein `new Function`.
- Radrotation ausschließlich über das SVG-Präsentationsattribut `transform="rotate(R 250 250)"`, nicht über `style.transform`.
- Nutzereingaben und `localStorage`-Daten sind nicht vertrauenswürdig: erst validieren, dann verwenden. Niemals `innerHTML`, `outerHTML`, `insertAdjacentHTML` oder `document.write` mit Nutzerdaten. Texte über `textContent` setzen, Attribute nur mit geprüften Werten.
- Keine Nutzereingaben in Konsole, URL oder Fehlermeldungen ausgeben; einzige Ausnahme ist der ausdrücklich per Share-Button erzeugte, kodierte Teilen-Link im URL-Hash (nur Titel, Einträge und Einstellung, niemals Verlauf/IDs). Beim Laden werden Teilen-Links strikt validiert, größenbegrenzt und nie roh ausgegeben. Fehlermeldungen an Nutzer sind generisch, deutsch und enthalten keinen Rohinhalt gespeicherter Daten.
- Keine `console.log`-Ausgaben im Produktivcode.

### 3.3 Korrektheit des Glücksrads

- Zufall ausschließlich über `crypto.getRandomValues` mit Rejection Sampling (`SPEC.md` 8.2). **`Math.random()` ist verboten.**
- Der Gewinner wird **vor** der Animation gezogen. Die Animation ist rein visuell und darf das Ergebnis nicht bestimmen. Ist „Gezogene Werte entnehmen“ aktiv, wird der Gewinner nach dem Verlaufseintrag aus der Eintragsliste entfernt; der letzte verbleibende Eintrag wird nie entfernt. Ergebnisbanner und Verlauf bleiben dabei erhalten.
- Anteile werden für Geometrie und Wahrscheinlichkeit aus den Rohgewichten berechnet; gerundete Prozentanzeigen nie weiterverrechnen.
- Der Drehplan folgt exakt `SPEC.md` 8.3/8.4: `α* = s_k + f * arc_k`, `delta = mod(-α* - R0, 360)`, `R1 = R0 + 5 * 360 + delta`, Easing `1 - (1 - t)^4`, Dauer 4500 ms, danach Normalisierung auf `mod(R1, 360)`.
- Sonderfälle sind Pflicht: 0 Einträge (Platzhalter), 1 Eintrag (Vollkreis, kein Spin, Rotation 0), 24 Einträge (Maximum), beliebiges/negatives `R0`, Hintergrund-Tab, `prefers-reduced-motion`.
- Während einer aktiven Drehung sind listenverändernde Befehle im Handler abzuweisen, nicht nur optisch zu sperren. Der Spin-Button nutzt `aria-disabled="true"` statt `disabled`, damit er den Fokus nicht verliert. Vor dem Deaktivieren der Listen-Bedienelemente wird der Fokus explizit auf „Drehen“ gesetzt.
- Reduzierte Bewegung wird bei jedem Spin-Start neu geprüft (`matchMedia('(prefers-reduced-motion: reduce)')`); dann keine `requestAnimationFrame`-Schleife.
- Der Live-Bereich wird zu Beginn einer Drehung geleert und nach Abschluss genau einmal befüllt – nicht pro Frame und nicht bei jedem Tastendruck. Gleiche Gewinner hintereinander werden dadurch erneut angesagt.

### 3.4 DOM, Fokus und Barrierefreiheit

- Fokussierte Elemente dürfen nicht ersetzt werden. Beim Tippen in Bezeichnung oder Gewicht nur Rad, Zusammenfassung und Anteilsanzeige gezielt aktualisieren; die Liste **nicht** neu rendern. Ein ungültiger Entwurf bleibt im Eingabefeld und wird bei `blur`/Enter auf den gespeicherten Wert zurückgesetzt.
- Strukturelle Änderungen (Hinzufügen, Werteliste übernehmen, Löschen, Mehrfachlöschen, Verschieben) dürfen die Liste neu rendern. Fokus danach gezielt wiederherstellen:
  - Hinzufügen: Bezeichnungsfeld des neuen Eintrags, Text markiert.
  - Werteliste übernehmen: Toggle des ersten neu hinzugefügten Eintrags.
  - Löschen: Toggle des nächsten Eintrags, sonst des vorherigen, sonst „Eintrag hinzufügen“.
  - Mehrfachlöschen: Toggle des ersten verbleibenden Eintrags, sonst „Eintrag hinzufügen“; ohne Löschung Fokus auf „Einträge löschen“.
  - Verschieben: gedrückter Button, falls noch aktiv, sonst der andere Verschieben-Button desselben Eintrags.
- Klappzustand: Toggle-Button mit `aria-expanded`, gesteuerter Bereich mit `hidden`; beim Laden alles eingeklappt; einzeln neu angelegter Eintrag ausgeklappt, über die Werteliste hinzugefügte Einträge eingeklappt; nicht persistieren. Im Löschmodus sind alle Bereiche eingeklappt und die Zeilen sind Kandidaten-Buttons mit `aria-pressed`; Umschalten aktualisiert nur die Zeile, nicht die Liste.
- Barrierefreiheit ist Teil jeder Änderung, nicht Nacharbeit: semantisches HTML, sichtbarer Fokus, 44-px-Ziele, Kontraste gemäß `SPEC.md`, deutsche zugängliche Namen, keine Information nur über Farbe, keine Fokusfallen, keine globalen Tastenkürzel.
- Titel: Bleistift-Button neben dem `<h1>` mit `aria-expanded`/`aria-controls`; Editor öffnet mit Fokus und markiertem Text, gültige Eingaben werden live übernommen, Enter/Escape/Blur folgen `SPEC.md` 5.10. Fehler über `aria-describedby`/`aria-invalid`. Titeländerungen rendern die Liste nicht neu und löschen weder Ergebnis noch Verlauf.
- Teilen: Share-Button kopiert den Link asynchron; Doppelklicks ignorieren, Fokus nicht ungefragt verschieben. Erfolg/Fehler über eigenen Statusbereich (`role="status"`), bei Clipboard-Fehlern schreibgeschütztes, fokussiertes Kopierfeld. Der Gewinner-Live-Bereich bleibt ausschließlich für Gewinneransagen.
- Konfiguration: Konfigurationsknopf mit `aria-expanded`/`aria-controls`, Panel mit nativer Checkbox „Gezogene Werte entnehmen“ und `aria-describedby`-Hilfetext; Escape schließt das Panel und fokussiert den Knopf. Die Checkbox ist während einer aktiven Drehung deaktiviert und der Handler weist Änderungen zusätzlich ab. Umschalten ändert weder Ergebnis noch Verlauf und rendert die Liste nicht neu.
- Übergänge und Klapp-Animationen unter `prefers-reduced-motion` deaktivieren.

### 3.5 Persistenz und Fehlerverhalten

- Persistiert wird nur `{ version: 3, title, entries, removeDrawn }` unter `rota.state.v3`. Verlauf (sitzungsbezogen, maximal 20 Einträge), Rotation, Klappzustand, Ergebnis, Löschmodus und Kandidatenmenge, Titel-Editorzustand und -entwurf, Konfigurationspanel-Zustand, Share-Status/Kopierfeld, Banner und Entwürfe sind transient; Anteile und Segmente sind abgeleitet.
- Jede Zustandsänderung wird sofort gespeichert (einschließlich Titeländerung, Umschalten der Einstellung und Übernahme eines Teilen-Links). Schlägt `setItem` fehl oder ist `localStorage` nicht verfügbar, läuft die App im In-Memory-Betrieb weiter und zeigt den Hinweis aus `SPEC.md` 5.7 genau einmal pro Sitzung. Keine unbehandelten Exceptions.
- Beim Laden strikt validieren. Ein gültiger v2-Stand unter `rota.state.v2` wird mit `removeDrawn: false` nach v3 migriert und gespeichert; ein gültiger v1-Stand unter `rota.state.v1` mit Titel „Glücksrad“ und `removeDrawn: false` nach v3 (alte Schlüssel bleiben unangetastet). Ein alter v2-/v1-Verlauf wird dabei wie jeder `history`-Eintrag verworfen; der Laufzeitverlauf startet immer leer. Ungültiges JSON/Schema/unbekannte Version: Rohwert nach Möglichkeit unter `rota.state.v3.backup.<timestamp>` sichern, Demo-Zustand starten, Hinweis zeigen und den Hauptschlüssel nicht vor der nächsten regulären Speicherung überschreiben.
- Ein gültiger Teilen-Link (`#rad=…`) hat Vorrang vor dem lokalen Speicherstand: Titel, Einträge und Einstellung werden mit frischen IDs und leerem Verlauf (frisches Glücksrad) übernommen, sofort gespeichert und der Hash entfernt. Legacy-v1-Links ohne Einstellung laden mit „Gezogene Werte entnehmen“ aus. Ungültige Teilen-Links werden verworfen, der Hash entfernt und generisch gemeldet; andere Hashes bleiben unberührt.
- Ein gültiger gespeicherter Stand stellt den Verlauf nie wieder her; der Verlauf wird in `localStorage` nicht geschrieben und nach jedem Neuladen leer angezeigt.
- Eine gültige gespeicherte leere Liste bleibt leer. Demo-Daten werden **nur** erzeugt, wenn der Schlüssel fehlt (oder der Stand ungültig ist), niemals bei `entries.length === 0`.
- Schemaänderungen nur mit neuer Version/Migration und Tests; keine stillschweigende Inkompatibilität. Unbekannte Zusatzfelder werden ignoriert und beim Speichern verworfen.
- Verlaufseinträge sind Momentaufnahmen (`label`, `color`, `at`); Umbenennen, Umfärben oder Löschen von Einträgen darf sie nicht verändern.

## 4. Zielstruktur und Modulgrenzen

```
/
├── index.html
├── styles.css
├── package.json
├── SPEC.md
├── AGENTS.md
├── src/
│   ├── app.js           Kompositionswurzel: DOM-Verdrahtung, transienter UI-Zustand, Ablaufsteuerung
│   ├── constants.js     Konstanten, Palette, UI-Texte
│   ├── state.js         reine Zustands- und Validierungsfunktionen
│   ├── random.js        randomInt, pickWeighted, ID-Erzeugung
│   ├── wheel-math.js    Segmente, Drehplan, Normalisierung, Easing (ohne DOM)
│   ├── wheel-view.js    SVG-Aufbau, Rendering, Animationsschleife
│   ├── share.js         Teilen-Link kodieren/dekodieren, Base64URL, Kompression, Validierung (ohne DOM)
│   └── storage.js       Laden/Speichern, Schema-Prüfung, Migration, Backup, Fehlerobjekte
└── tests/
    ├── state.test.js
    ├── random.test.js
    ├── wheel-math.test.js
    ├── storage.test.js
    └── share.test.js
```

Regeln:

- `state.js`, `random.js`, `wheel-math.js`, `share.js` und `storage.js` sind DOM-frei und untereinander nur von `constants.js` abhängig (Ausnahme: `share.js` darf reine Zustands-/Titelvalidierung aus `state.js` nutzen). Sie sind vollständig per Node testbar.
- `wheel-view.js` kennt nur `wheel-math.js`, `constants.js` und das DOM; es enthält keine Geschäftsregeln (keine Gewichtsvalidierung, keine Farbvergabe, keine Persistenz).
- `share.js` nutzt ausschließlich Web-Standard-APIs (`CompressionStream`/`DecompressionStream` mit Fallback, `btoa`/`atob`, `TextEncoder`/`TextDecoder`) und erhält die ID-Erzeugung injiziert; es kennt weder DOM noch `location`/`navigator`. URL-Aufbau, Clipboard und Hash-Entfernung liegen in `app.js`.
- Nur `app.js` kennt alle Module und das DOM. Kein anderes Modul importiert `app.js`.
- `storage.js` bekommt die Storage-Instanz injiziert (oder eine gleichwertige Abstraktion), damit Fehlerfälle testbar sind. Zufallsfunktionen in `random.js` sowie Zeit- und ID-Erzeugung (z. B. für Verlaufseinträge) sind als Parameter injizierbar, damit Tests deterministisch bleiben.
- Tests spiegeln die DOM-freien Module. DOM-Verhalten wird über die Browser-Prüfung (Abschnitt 7) abgesichert, solange kein Browser-Automationstool beauftragt ist.

Datenfluss: `DOM-Ereignis → Guard (z. B. aktive Drehung) → reine Zustandsfunktion → speichern → betroffene Darstellung aktualisieren`. Der Zustand wird immutabel aktualisiert und nie direkt von Render-Code verändert. Es gibt keine globalen veränderlichen Singleton-Zustände außerhalb der Kompositionswurzel `app.js`.

## 5. Befehle

Voraussetzung: Node ≥ 20 für Tests, Python 3 für den lokalen Server.

| Zweck | Befehl |
| --- | --- |
| Abhängigkeiten | keine – `npm install` ist nicht nötig |
| Dev-Server | `npm start` (führt `python3 -m http.server 4173` aus) |
| Aufruf im Browser | `http://localhost:4173` |
| Alle Unit-Tests | `npm test` (führt `node --test` aus) |
| Einzelne Testdatei | `node --test tests/state.test.js` |
| Gezielte Tests | `node --test --test-name-pattern="…"` |

Verwendete `package.json` ohne Abhängigkeiten:

```json
{
  "name": "rota",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "python3 -m http.server 4173",
    "test": "node --test"
  }
}
```

Es gibt bewusst keinen Lint-, Typecheck- oder Build-Befehl, solange keine entsprechenden Werkzeuge genehmigt wurden. Erfinde keine Skripte, die nicht existieren; aktualisiere diese Tabelle, wenn Skripte hinzukommen.

## 6. Arbeitsweise

1. **Kontext lesen:** `SPEC.md` (insbesondere die betroffenen Abschnitte und Abnahmekriterien), diese Datei und den relevanten Code/die Tests lesen.
2. **Klein schneiden:** In vertikalen, testbaren Scheiben arbeiten. Keine Drive-by-Refactorings, keine Umbenennungen ohne Anlass, keine ungefragten Extras.
3. **Spezifikationstreue:** Nichts aus „Nicht im MVP“ oder „Spätere Erweiterungen“ umsetzen, ohne den Nutzer zu fragen und `SPEC.md` zu aktualisieren. Keine neuen UI-Texte, Konstanten oder Verhaltensweisen erfinden, die der Spezifikation widersprechen.
4. **Testen:** Jede Änderung an Logik braucht Unit-Tests. Randfälle und Fehlerpfade gehören dazu, nicht nur der Happy Path. Keine Tests mit echtem Zufall oder echter Wanduhr; deterministisch arbeiten.
5. **Browser prüfen:** Bei Änderungen an UI, DOM, CSS, Fokus oder Animation die betroffenen Abnahmekriterien im Browser durchspielen (Abschnitt 7). Ehrlich berichten, was geprüft wurde und was nicht; „fertig“ ohne ausgeführte Tests ist unzulässig.
6. **Dokumentation pflegen:** Ändern sich Verhalten, Konstanten, Schema, Struktur oder Arbeitsregeln, `SPEC.md` und/oder `AGENTS.md` im selben Arbeitsschritt aktualisieren. Die Spezifikation ist kein nachträgliches Protokoll.
7. **Kein Git-Eingriff ohne Auftrag:** Kein `git init`, keine Commits, keine Branches, keine Remotes anlegen, solange der Nutzer das nicht verlangt.

## 7. Prüfung im Browser

Die App über `http://localhost:4173` laden. Mindestens prüfen, soweit betroffen:

- **Konsole/Netzwerk:** keine Fehler, keine CSP-Verstöße, keine externen Requests.
- **Kernablauf:** Demo-Einträge, Hinzufügen (Fokus im Bezeichnungsfeld), Werteliste übernehmen (Trenner, Fehlermeldungen, Fokus), Einklappen, Bearbeiten, Umsortieren, Löschen, Mehrfachlöschen (Aktivieren, Abwählen, Löschen, Fokus), Drehen, Ergebnis, Verlauf, Neuladen.
- **Konfiguration:** Knopf öffnet/schließt Panel mit synchronem `aria-expanded`; Checkbox „Gezogene Werte entnehmen“ schaltet sofort um und speichert; Escape schließt und fokussiert den Knopf; während der Drehung ist die Checkbox deaktiviert. Mit aktiver Einstellung Gewinner nach jeder Drehung entfernen lassen, bis nur noch ein Wert übrig ist; Ergebnisbanner und Verlauf bleiben erhalten, der letzte Eintrag wird nicht entfernt, die Einstellung überlebt Neuladen und Teilen-Link.
- **Titel:** Bleistift öffnet Editor mit fokussiertem, markiertem Text; gültige Eingabe aktualisiert Überschrift, Dokumenttitel, Radbeschreibung und Speicherung live; leer/zu lang zeigt Fehler und wird bei Enter/Escape/Blur verworfen; Fokus kehrt zum Bleistift zurück; Ergebnis und Verlauf bleiben.
- **Teilen:** Share-Button kopiert Link; Link in neuem Tab/Inkognito öffnen und prüfen, dass Titel, Einstellung, Reihenfolge, Bezeichnungen, Gewichte und Farben übereinstimmen, Verlauf leer ist, alle Einträge eingeklappt sind und der Hash aus der Adresszeile verschwindet; manipulierten/ungültigen Hash prüfen (Hinweis, lokaler Stand, Hash weg); Clipboard-Fehler (z. B. Berechtigung verweigern) prüfen und manuelles Kopierfeld testen.
- **Sperre:** Während der Drehung sind Listenänderungen und ein erneutes Drehen nicht auslösbar; Fokus bleibt auf „Drehen“; Ansage erst am Ende.
- **Reduzierte Bewegung:** In den DevTools `prefers-reduced-motion: reduce` emulieren; Ergebnis erscheint ohne Animation.
- **Tastatur:** Kompletter Durchlauf nur mit Tab/Shift+Tab/Enter/Leertaste/Pfeiltasten; Fokus immer sichtbar; nach Hinzufügen/Werteliste/Löschen/Mehrfachlöschen/Verschieben gemäß `SPEC.md` 5.4.
- **Screenreader-Struktur:** `aria-expanded`/`hidden` synchron, `aria-pressed` im Löschmodus, SVG-Beschreibung vorhanden, Fehlermeldungen verknüpft, Live-Bereich vorhanden.
- **Layout:** Viewports 320 px, 375 px, 900 px und 1440 px; kein horizontales Scrollen, keine überlappenden Elemente, Rad vollständig sichtbar.
- **Speicher:** Einträge, Einstellung und Titel anlegen und neu laden; Verlauf nach Neuladen leer; `localStorage` in den DevTools blockieren bzw. `rota.state.v3` beschädigen und Verhalten gemäß `SPEC.md` 5.7/8.5 prüfen; v2-Stand unter `rota.state.v2` und v1-Stand unter `rota.state.v1` anlegen und Migration auf v3 mit `removeDrawn: false`, leerem Verlauf (v1 zusätzlich Titel „Glücksrad“) prüfen; prüfen, dass im gespeicherten JSON kein `history` enthalten ist.

## 8. Code-Konventionen

- **Sprache:** Code, Identifier, Kommentare und Testnamen auf Englisch; sichtbare UI-Texte, `aria-label`, Fehlermeldungen und Dokumentation auf Deutsch. `Intl`-Formatierung mit `de-DE` (Prozente mit Dezimalkomma, Datum/Zeit lokal).
- **JavaScript:** ES2022-Module, 2 Leerzeichen Einrückung, einfache Anführungszeichen, Semikolons, abschließende Kommas; `const` als Standard, `===`/`!==`, kein `var`, keine IIFEs, keine globalen Variablen. Benannte Exporte bevorzugen. Funktionen klein und fokussiert halten; Kommentare erklären Gründe und Fallstricke (Geometrie, CSP, Fokus), nicht den Code.
- **DOM:** Ereignisse über `addEventListener` (Delegation oder gezieltes Binden), keine Inline-Handler. Stabile `data-entry-id`-Attribute für Fokus und Zuordnung. ARIA-IDs aus der Eintrags-ID plus festem Suffix ableiten. Keine `id`-Kollisionen.
- **Zustand:** Reine Funktionen liefern neue Objekte/Arrays zurück, keine Mutation von Eingaben. Das Modell enthält nur gültige Werte. Abgeleitete Werte werden bei Bedarf berechnet, nicht gespeichert. Guards (z. B. aktive Drehung, Maximalzahl) stehen an einer Stelle und werden nicht über die UI verstreut dupliziert.
- **CSS:** Eigene Datei `styles.css`, Custom Properties in `:root` für Farben, Abstände, Radien und Schatten; sprechende Komponentenklassen (z. B. `.wheel`, `.entry`, `.entry__toggle`, `.history`), kein Utility-Framework. Mobile first, Breakpoint 900 px. `rem` für Schrift, `:focus-visible`, `[hidden] { display: none !important; }`, `prefers-reduced-motion`. Keine externen Ressourcen, keine Inline-Styles.
- **Barrierefreiheit:** Deutsche UI-Texte in `constants.js` oder den UI-Modulen bündeln, keine verstreuten Literale für dieselbe Meldung. Prozentanzeige: `Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })`. Radbeschriftung codepoint-sicher mit `Array.from(label)` kürzen.
- **Fehlerbehandlung:** Keine leeren `catch`-Blöcke. Speicher-, Share- und Validierungsfehler werden in erwartete Ergebnisse/Fehlerobjekte übersetzt und an einer Stelle in nutzbare Hinweise umgesetzt.
- **Teilen-Kodierung:** Nur `SHARE_*`-Konstanten aus `constants.js` verwenden (Hash-Präfix, Version, Größenlimits). Payload enthält ausschließlich Titel, Eintrags-Tripel und boolesches `removeDrawn`; IDs, Verlauf, Ergebnis und Rotation sind verboten. Dekodieren prüft Format, Base64URL, Größenlimit vor dem Parsen, Version (inkl. Legacy-v1 ohne Einstellung), kanonische Titel/Bezeichnungen, 1–40-Codepunkt-Grenze, Eindeutigkeit, Gewichte, Palettenindizes, boolesche Einstellung und ID-Erzeugung; jeder Fehler führt zu einem generischen Fehlerergebnis, nie zu einer Exception nach außen.

## 9. Verbotene Muster (häufige Fehlerquellen)

- `Math.random()` für Zufall oder IDs; Gewinner aus dem Endwinkel der Animation ableiten.
- Gesamte Liste bei jedem Tastendruck neu rendern und dadurch Fokus verlieren.
- Den Spin-Button während der Drehung nativ deaktivieren und dadurch Fokus verlieren.
- Gerundete Prozentwerte für `arc_i`, Wahrscheinlichkeiten oder Tests verwenden.
- `R1` ohne die vollen Umläufe oder ohne Modulo-Normalisierung berechnen; `R0` als 0 annehmen.
- Bei einem Eintrag einen 360°-SVG-Bogen mit identischem Start- und Endpunkt zeichnen (statt Vollkreis).
- Demo-Daten bei `entries.length === 0` neu einsetzen oder Klappzustand/Rotation/Ergebnis persistieren.
- Beschädigten Speicherstand vor dem Backup überschreiben; Storage-Fehler ungefangen lassen.
- `innerHTML` mit Labels, Farben oder anderen Nutzerdaten; Inline-Styles oder Inline-Skripte wegen CSP.
- Live-Bereich pro Animationsframe oder für jeden Tastendruck aktualisieren.
- Farbe als einziges Unterscheidungsmerkmal; Fehlermeldung ohne `aria-describedby`; Fokus nach Löschen/Hinzufügen/Verschieben verlieren.
- Auto-Farbwahl ohne Berücksichtigung beider zyklischer Nachbarn (erstes und letztes Segment).
- Konstanten oder UI-Texte an mehreren Stellen duplizieren.
- Titeländerung mit vollständigem Listen-Rerender oder Löschen von Ergebnis/Verlauf verbinden; Titel-Editor ohne Fokusrückgabe schließen.
- IDs, Verlauf, Ergebnis oder Rotation in den Share-Payload aufnehmen; Teilen-Payload ungeprüft oder ohne Größenlimit dekomprimieren; Share-URL in Konsole/Fehlermeldungen ausgeben; Clipboard-Erfolg ohne `await`/Fehlerbehandlung melden.
- v1-/v2-Speicherstand beim Migrieren löschen oder v3-Schema ohne Migration/Version ändern; den letzten verbleibenden Eintrag beim Entnehmen entfernen oder Ergebnis/Verlauf dabei löschen.

## 10. Definition of Done

Eine Aufgabe ist fertig, wenn:

- [ ] die Umsetzung `SPEC.md` inklusive der betroffenen Abnahmekriterien erfüllt und keine „Nicht im MVP“-Funktion enthält,
- [ ] Unit-Tests für alle geänderten DOM-freien Regeln und Randfälle ergänzt/angepasst sind und `npm test` grün ist,
- [ ] die betroffenen Browser-Prüfungen aus Abschnitt 7 durchgeführt wurden (oder transparent dokumentiert ist, was nicht möglich war),
- [ ] Tastaturbedienung, Fokusführung, `aria`-Zustände, Kontraste und reduzierte Bewegung für die Änderung geprüft sind,
- [ ] keine CSP-Verstöße, keine Konsolenfehler, keine externen Requests und keine verbotenen APIs im Produktivcode vorhanden sind,
- [ ] Speicherfehler, beschädigte Daten und v1/v2→v3-Migration bei betroffenen Änderungen berücksichtigt und getestet sind,
- [ ] Teilen-Links nur validierte Titel-/Eintrags-/Einstellungsdaten enthalten, größenbegrenzt dekodiert und ungültige Links generisch behandelt werden,
- [ ] `SPEC.md`/`AGENTS.md` bei geändertem Verhalten, Konstanten, Schema oder Struktur aktualisiert wurden,
- [ ] keine neuen Abhängigkeiten, Secrets, generierten Artefakte oder ungefragten Extras enthalten sind,
- [ ] der Abschlussbericht knapp nennt: was geändert wurde, welche Tests/Prüfungen liefen und welche Annahmen oder offenen Punkte es gibt.
