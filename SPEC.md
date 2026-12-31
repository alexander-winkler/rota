# Spezifikation: „rota“ – Glücksrad aus einer Klappliste

| Merkmal | Wert |
| --- | --- |
| Version | 1.4 (MVP + Werteliste + Mehrfachlöschung + Titel + Teilen-Link + Gezogene Werte entnehmen) |
| Datum | 2026-12-31 |
| Status | Umsetzungsreif |
| Oberfläche | Deutsch (`lang="de"`) |
| Technik | Statisches HTML, CSS und JavaScript (ES-Module), rein clientseitig |
| Arbeitsanweisungen | [AGENTS.md](./AGENTS.md) |

## 1. Ziel und Leitidee

„rota“ ist eine Single-Page-Web-App, die aus einer editierbaren Liste ein animiertes Glücksrad erzeugt. Jeder Listeneintrag entspricht genau einem Segment des Rads. Die Liste ist eine Klappliste: Eingeklappt zeigt ein Eintrag die wichtigsten Angaben, ausgeklappt lässt er sich bearbeiten. Jede gültige Änderung aktualisiert das Rad sofort. Ein Klick auf „Drehen“ ermittelt zufällig – bei unterschiedlichen Gewichten gewichtet – einen Gewinner. Der Titel des Rads ist editierbar; Titel und Begriffsliste lassen sich als kompakter Link teilen und per URL wieder laden. Über den Konfigurationsknopf kann die Funktion „Gezogene Werte entnehmen“ ein- und ausgeschaltet werden: Ist sie aktiv, verschwindet der Gewinner nach jeder Drehung vom Rad, bis nur noch ein Wert übrig ist.

Die App läuft vollständig im Browser. Es gibt keinen Server, keine Konten, keine Anmeldung und keine Netzwerkanfragen mit Nutzerdaten.

Leitprinzipien:

- **Eine Wahrheit:** Die Liste ist die einzige Quelle für die Segmente des Rads.
- **Sofortiges Feedback:** Bearbeiten, Umsortieren und Löschen wirken unmittelbar auf das Rad.
- **Nachvollziehbarkeit:** Der Gewinner wird vor der Animation gezogen; die Animation stellt nur sicher, dass der Zeiger im Gewinnersegment landet.
- **Barrierearm und robust:** Bedienung per Tastatur, reduzierte Bewegung, klare Fehlerzustände, kein Datenverlust durch Speicherfehler.
- **Datensparsam:** Alle Daten bleiben in `localStorage` des Browsers; eine Teilen-URL verlässt den Browser nur, wenn sie ausdrücklich kopiert und weitergegeben wird.

## 2. Annahmen

Diese Annahmen lösen bewusst mehrdeutige Formulierungen auf:

1. „Ein- und ausklappbare Liste“ bedeutet eine **Akkordeon-Liste**: Jeder Eintrag kann einzeln ein- und ausgeklappt werden.
2. Die **Listenreihenfolge** entspricht der Segmentreihenfolge auf dem Rad: Uhrzeigersinn, beginnend bei 12 Uhr.
3. Einträge haben ein **Gewicht** (positive ganze Zahl). Die Segmentgröße ist proportional zum Gewicht; die Gewinnwahrscheinlichkeit eines Eintrags ist `Gewicht / Summe aller Gewichte`.
4. Es gibt genau **eine Liste** und keine Kategorien oder mehrere Räder.
5. Die Oberfläche ist **deutschsprachig** und nicht für Internationalisierung ausgelegt.
6. „Werteliste einfügen“ importiert mehrere Bezeichnungen auf einmal aus einem mehrzeiligen Textfeld. Bestandteile werden durch Zeilenumbrüche, Kommas, Semikolons oder Tabs getrennt; leere Bestandteile werden ignoriert. Es gibt keine CSV-Anführungszeichen, Escape-Sequenzen oder Spaltenzuordnung.
7. „Einträge löschen“ ist ein zweistufiger Löschmodus: Der erste Klick markiert alle vorhandenen Einträge als Löschkandidaten (Standard), ein Klick auf einen Eintrag wechselt dessen Kandidatenstatus, und der zweite Klick auf „Einträge löschen“ löscht die verbliebenen Kandidaten. Der Modus und die Kandidatenmenge sind transient.
8. Der **Titel** ist ein editierbarer Text mit Standardwert „Glücksrad“, 1 bis 40 Unicode-Codepunkte, kanonisiert wie eine Bezeichnung (ohne Eindeutigkeitsprüfung). Er wird im Zustand persistiert und im Dokumenttitel sowie in der Radbeschreibung verwendet.
9. Der **Teilen-Link** kodiert Titel, Einträge (Bezeichnung, Gewicht, Farbe, Reihenfolge) und die Einstellung „Gezogene Werte entnehmen“ im URL-Hash `#rad=…`. Er enthält keine IDs, keinen Verlauf, kein Ergebnis und keine Rotation. Beim Öffnen eines gültigen Teilen-Links werden Titel, Einträge und Einstellung mit frischen IDs und leerem Verlauf übernommen, sofort gespeichert und der Hash aus der Adresszeile entfernt; ein ungültiger Teilen-Link wird verworfen, der Hash entfernt und mit einem generischen Hinweis der reguläre lokale Stand geladen.
10. Die Einstellung **„Gezogene Werte entnehmen“** ist ein persistierter Schalter (Standard: aus). Ist er aktiv, wird der Gewinner nach Abschluss einer Drehung aus der Eintragsliste entfernt; der letzte verbleibende Eintrag wird nie entfernt, sodass immer mindestens ein Wert übrig bleibt. Der abgeschlossene Gewinn bleibt als Ergebnis sichtbar und wird als Verlaufseintrag mit Momentaufnahme im sitzungsbezogenen Verlauf erfasst.
11. Der **Verlauf** ist sitzungsbezogen und wird nicht im Zustand persistiert und nicht im Teilen-Link übertragen. Nach dem Neuladen oder dem Laden eines Teilen-Links startet die App daher mit leerem Verlauf (frisches Glücksrad); Titel, Einträge und Einstellung werden gespeichert bzw. geteilt.

Änderungen an diesen Annahmen sind Produktentscheidungen und erfordern eine Aktualisierung dieser Spezifikation.

## 3. Umfang

### 3.1 MVP (MUSS)

- Klappliste mit 0 bis 24 Einträgen: hinzufügen, ein-/ausklappen, umbenennen, Gewicht ändern, Farbe wählen, nach oben/unten verschieben, löschen.
- Editierbarer Titel mit Bleistift-Button neben der Überschrift.
- Konfigurationsknopf mit Panel und Schalter „Gezogene Werte entnehmen“: zieht den Gewinner nach jeder Drehung vom Rad ab, bis nur noch ein Wert übrig ist; Einstellung wird gespeichert und im Teilen-Link übergeben.
- Teilen per Link: Titel, Begriffsliste und Einstellung kompakt kodiert in die Zwischenablage kopieren; gültige Teilen-Links laden das konfigurierte Rad.
- Werteliste einfügen: mehrere Bezeichnungen auf einmal aus einem Textfeld übernehmen (atomar, bis zur Höchstzahl 24).
- Mehrfachlöschung: „Einträge löschen“ markiert alle Einträge als Löschkandidaten mit rotem Punkt; Klicken auf einzelne Einträge ändert den Kandidatenstatus, erneutes Klicken löscht die verbliebenen Kandidaten.
- Live-Vorschau: Das Rad zeigt alle Einträge in Listenreihenfolge, mit proportionalen Segmenten und automatisch vergebenen, unterscheidbaren Farben.
- Gewichtete Zufallsziehung mit kryptografisch sicherer Zufallsquelle.
- Animiertes Drehen per Knopfdruck, Gewinneranzeige, Hervorhebung und Ansage.
- Verlauf der letzten 20 Ziehungen.
- Automatische Speicherung in `localStorage`, inklusive Wiederherstellung und Fehlerbehandlung.
- Tastaturbedienung, Screenreader-Unterstützung, reduzierte Bewegung, responsives Layout.
- Statische Auslieferung ohne Build-Schritt und ohne Laufzeitabhängigkeiten.

### 3.2 Nicht im MVP

- Backend, Benutzerkonten, Cloud-Synchronisation, Zusammenarbeit, serverseitiges Teilen.
- Quotiertes CSV/TSV mit Anführungszeichen, Escape-Sequenzen, Kopfzeilen oder Spaltenzuordnung.
- Allgemeiner URL-Zustand über den Teilen-Link hinaus, Import/Export, mehrere Listen oder Profile.
- Freie Farbwahl außerhalb der Palette, Bilder, Sounds, Konfetti.
- Drag-and-drop zum Sortieren oder Drehen per Wischgeste (Sortierung nur über Buttons).
- Turniermodus, Bestenlisten.
- Internationalisierung, Dark Mode, PWA/Offline-Installation, Analysen/Tracking.
- Bearbeiten während einer laufenden Drehung.
- Papierkorb, Rückgängig-Funktion oder Wiederherstellen gelöschter Einträge.

### 3.3 Spätere Erweiterungen (KANN)

Import/Export als JSON, eigene Farben, Mehrfachlisten, zusätzliche Teilen-Formate (z. B. QR-Code), Sound. Diese Punkte dürfen nur nach ausdrücklicher Beauftragung und Aktualisierung der Spezifikation umgesetzt werden.

## 4. Begriffe

| Begriff | Bedeutung |
| --- | --- |
| Eintrag | Ein Listenelement mit `id`, `label`, `weight`, `color`. Entspricht genau einem Radsegment. |
| Kanonische Bezeichnung | `label.trim().replace(/\s+/g, ' ')`; nur dieser Wert wird gespeichert und verglichen. |
| Gewicht | Positive ganze Zahl von 1 bis 100; Standard 1. |
| Anteil | Angezeigter Prozentwert `weight / Summe der Gewichte * 100`, auf eine Nachkommastelle gerundet. Nur Anzeige, nie Rechengrundlage für die Geometrie. |
| Klappliste | Liste, deren Einträge einzeln ein- und ausgeklappt werden können. |
| Aktive Drehung | Zeitraum zwischen Start einer Drehung und Anzeige des Ergebnisses. |
| Ergebnis | Der Gewinner der letzten Drehung, solange keine Listenänderung und keine neue Drehung erfolgt ist. |
| Verlauf | Gespeicherte Momentaufnahmen der letzten 20 Gewinner, neueste zuerst. |
| Werteliste | Mehrzeilige Texteingabe mit mehreren Bezeichnungen, getrennt durch Zeilenumbruch, Komma, Semikolon oder Tab. |
| Löschmodus | Temporärer Auswahlzustand nach dem ersten Klick auf „Einträge löschen“, in dem Einträge als Löschkandidaten markiert oder abgewählt werden. |
| Löschkandidat | Eintrag, der im Löschmodus durch einen roten Punkt markiert ist und beim erneuten Klick auf „Einträge löschen“ gelöscht wird. |
| Titel | Editierbarer Name des Rads, Standard „Glücksrad“, 1–40 Codepunkte, kanonisiert; Teil des gespeicherten Zustands. |
| Teilen-Link | URL mit Hash `#rad=<token>`, die Titel und Einträge kompakt kodiert enthält; enthält keine IDs, keinen Verlauf und keinen transienten Zustand. |
| Share-Payload | Dekodierte JSON-Struktur des Teilen-Links mit Version, Titel, Einstellung „Gezogene Werte entnehmen“ und Eintrags-Tripeln (Bezeichnung, Gewicht, Palettenindex). |
| Gezogene Werte entnehmen | Persistierte Einstellung; wenn aktiv, wird der Gewinner nach jeder Drehung vom Rad und aus der Liste entfernt, bis nur noch ein Eintrag übrig ist. |

## 5. Nutzererlebnis

### 5.1 Aufbau und Layout

Die Seite besteht aus vier Bereichen in dieser DOM-Reihenfolge:

1. **Kopfzeile:** Eyebrow „rota“, Titel (Standard „Glücksrad“) mit Bleistift-Button direkt daneben zum Bearbeiten des Titels, Konfigurationsknopf „Konfiguration“ mit aufklappbarem Panel und Schalter „Gezogene Werte entnehmen“, Share-Button „Teilen“ mit Statusmeldung und optionalem manuellem Kopierfeld bei Clipboard-Fehlern. Der Titel-Editor und das Konfigurationspanel erscheinen eingeklappt als Bereiche unter der Überschrift.
2. **Radbereich:** Rad, Zeiger, Button „Drehen“, Hinweis bei zu wenigen Einträgen, Ergebnisbereich, Statusmeldung für Screenreader.
3. **Listenbereich:** Überschrift „Einträge“ mit Anzahl, Aktionen „Eintrag hinzufügen“ und „Einträge löschen“, Bereich „Werteliste einfügen“ mit Textfeld und Button „Liste übernehmen“, Klappliste, Leerzustände. Im Löschmodus erscheint ein Hinweis zur Auswahl der Löschkandidaten.
4. **Verlaufsbereich:** Überschrift „Verlauf“, Button „Verlauf leeren“, Liste der letzten Gewinner, Leerzustand.

Hinweise zu Speicherproblemen erscheinen als nicht blockierender Banner direkt unter der Kopfzeile.

Layout:

- **Ab 900 px Breite:** zweispaltiges Raster. Links der Listenbereich, rechts oben der Radbereich und darunter der Verlaufsbereich. Der Listenbereich bleibt beim Scrollen sichtbar, solange er in das Fenster passt (`position: sticky`, maximal `100dvh` hoch, intern scrollbar).
- **Unter 900 px:** einspaltig in DOM-Reihenfolge: Rad, Liste, Verlauf.
- Kein horizontales Scrollen bei 320 px Breite. Das Rad skaliert mit der Breite und ist maximal etwa 520 px groß.

### 5.2 Eintrag: eingeklappt und ausgeklappt

**Eingeklappt** zeigt der Eintrag genau:

- einen Chevron, der den Klappzustand anzeigt,
- einen Farbpunkt der gewählten Farbe,
- die kanonische Bezeichnung (bei Platzmangel per CSS mit Ellipse gekürzt),
- den gerundeten Anteil, z. B. „33,3 %“.

Die gesamte eingeklappte Zeile ist ein einziger Toggle-Button. Er trägt `aria-expanded` und `aria-controls`; der zugehörige Bereich hat eine stabile `id`. Im eingeklappten Zustand ist der Bereich `hidden` und damit nicht fokussierbar oder sichtbar.

**Ausgeklappt** erscheint direkt unter der Zeile ein Formularbereich mit:

- **Bezeichnung:** Texteingabe, `autocomplete="off"`; die Längenbegrenzung auf 40 Codepunkte erfolgt über die Validierung (nicht über `maxlength`, damit Emoji als ein Zeichen zählen).
- **Gewicht:** Zahleneingabe, `min="1"`, `max="100"`, `step="1"`, `inputmode="numeric"`.
- **Anteil:** schreibgeschützte Anzeige des abgeleiteten Anteils, die sich live aktualisiert.
- **Farbe:** Fieldset „Farbe“ mit acht Radio-Inputs (genau eine Auswahl je Eintrag), beschriftet mit den deutschen Farbnamen. Die Auswahl ist nicht allein über Farbe erkennbar: Radio-Zustand plus Farbname.
- **Aktionen:** „Nach oben“, „Nach unten“ und „Löschen“ (destruktiv gestaltet). Die Verschieben-Buttons sind am jeweiligen Listenrand deaktiviert.

Aktionen zum Löschen und Verschieben stehen nur im ausgeklappten Bereich zur Verfügung, nicht in der eingeklappten Zeile.

Klappzustand:

- Beim Laden sind alle Einträge eingeklappt.
- Ein einzeln über „Eintrag hinzufügen“ neu angelegter Eintrag ist ausgeklappt; sein Bezeichnungsfeld erhält den Fokus, der Text ist ausgewählt.
- Über die Werteliste hinzugefügte Einträge sind eingeklappt; der Fokus liegt auf dem Toggle des ersten neu hinzugefügten Eintrags (siehe 5.4).
- Der Klappzustand wird nicht gespeichert (weder in `localStorage` noch in der URL).
- Beim Einklappen bleibt der Fokus auf dem Toggle-Button. Es gibt keine Fokusfallen.

### 5.3 Feldverhalten und Validierung

Das Datenmodell enthält ausschließlich gültige Werte. Ungültige Eingaben existieren nur als Eingabe-Entwurf im DOM.

**Bezeichnung:**

- Kanonisch: `trim()` und alle internen Whitespace-Folgen zu einem Leerzeichen zusammenfassen.
- Gültig: 1 bis 40 Zeichen (Unicode-Codepunkte) nach der Kanonisierung und eindeutig gegenüber allen anderen Einträgen, verglichen mit `toLocaleLowerCase('de-DE')`.
- Bei jedem `input`-Ereignis: Ist der kanonisierte Wert gültig, wird er sofort ins Modell übernommen (Rad und Zusammenfassung aktualisieren sich). Ist er ungültig, wird nichts übernommen; das Feld zeigt `aria-invalid="true"`, eine Fehlermeldung über `aria-describedby` und behält den Entwurf.
- Fehlermeldungen: „Bezeichnung darf nicht leer sein.“, „Bezeichnung darf höchstens 40 Zeichen lang sein.“ oder „Bezeichnung muss eindeutig sein.“
- Bei `blur` oder Enter: Ein ungültiger Entwurf wird auf den zuletzt gültigen gespeicherten Wert zurückgesetzt; Fehlermeldung und `aria-invalid` werden entfernt. Ein gültiger Entwurf wird auf die kanonische Form gebracht.

**Gewicht:**

- Gültig: ganze Zahl von 1 bis 100 (keine Dezimalstellen, kein leerer Wert, keine Exponentenschreibweise).
- Bei jedem `input`-Ereignis: gültiger Wert wird sofort übernommen; sonst gilt das Verhalten wie bei der Bezeichnung.
- Fehlermeldung: „Gewicht muss eine ganze Zahl von 1 bis 100 sein.“
- Bei `blur` oder Enter wird ein ungültiger Entwurf auf den gespeicherten Wert zurückgesetzt.

**Farbe:**

- Auswahl eines Palettenwerts wird sofort übernommen.
- Jede Farbe der Palette ist erlaubt, auch dieselbe wie bei einem Nachbareintrag oder die aktuelle Farbe (idempotent).

**Allgemein:**

- Bei jeder gültigen Änderung an Einträgen wird das aktuelle Ergebnis (Gewinner-Hervorhebung und Ergebnisbanner) gelöscht, der Verlauf bleibt unverändert. Eine Änderung des Titels oder der Einstellung „Gezogene Werte entnehmen“ löscht Ergebnis und Verlauf nicht. Eine laufende Drehung sperrt alle Listenänderungen und die Einstellung „Gezogene Werte entnehmen“ (siehe 5.6 und 5.12); Titelbearbeitung und Teilen bleiben während der Drehung möglich.
- Das Eingabefeld, in dem getippt wird, darf durch eine Modellaktualisierung nicht ersetzt oder neu fokussiert werden.

### 5.4 Hinzufügen, Löschen, Umsortieren

**Hinzufügen:**

- Nur erlaubt, solange weniger als 24 Einträge existieren. Bei 24 Einträgen ist „Eintrag hinzufügen“ deaktiviert und ein Hinweis „Maximal 24 Einträge.“ sichtbar.
- Neuer Eintrag: Standardbezeichnung „Eintrag n“ mit der kleinsten positiven ganzen Zahl `n`, für die diese Bezeichnung (case-insensitiv) noch nicht vergeben ist; Gewicht 1; automatisch vergebene Farbe nach Abschnitt 8.1; ans Ende der Liste angehängt.
- Der neue Eintrag wird ausgeklappt, ins Sichtfeld gescrollt (blockierend nur, wenn nötig: `block: 'nearest'`) und sein Bezeichnungsfeld fokussiert und markiert.

**Werteliste einfügen:**

- Zusätzlich zum einzelnen Hinzufügen enthält der Listenbereich ein mehrzeiliges Textfeld mit der Beschriftung „Werteliste einfügen“, einen Hilfetext und den Button „Liste übernehmen“. Feld und Fehlermeldung sind transient und nicht Teil der Klappliste oder des gespeicherten Zustands.
- Die Eingabe wird in Bestandteile zerlegt: Trennzeichen sind Zeilenumbrüche (`\r\n`, `\n`, `\r`), Kommas, Semikolons und Tabs. Leere Bestandteile (auch nur aus Leerzeichen) werden ignoriert. Jeder Bestandteil wird wie eine Bezeichnung nach Abschnitt 5.3 kanonisiert. Anführungszeichen sind gewöhnliche Zeichen; es gibt keine CSV-Syntax und keine Escape-Sequenzen.
- Die Übernahme ist atomar: Entweder werden alle Bestandteile als neue Einträge angehängt oder keiner. Sie ist nur gültig, wenn:
  - mindestens ein nicht leerer Bestandteil vorhanden ist,
  - die Gesamtzahl der Einträge nach der Übernahme höchstens 24 beträgt,
  - jede kanonisierte Bezeichnung 1 bis 40 Codepunkte lang ist und
  - jede Bezeichnung eindeutig gegenüber den bestehenden Einträgen und den vorherigen Bestandteilen derselben Eingabe ist (Vergleich wie in 5.3 mit `toLocaleLowerCase('de-DE')`).
- Bei ungültiger Eingabe bleibt die Liste unverändert, der Feldinhalt bleibt stehen, das Feld erhält `aria-invalid="true"` und eine über `aria-describedby` verknüpfte Fehlermeldung: „Bitte mindestens eine Bezeichnung einfügen.“ (leer), „Es können höchstens 24 Einträge angelegt werden.“ (zu viele), „Bezeichnung darf höchstens 40 Zeichen lang sein.“ (zu lang) oder „Bezeichnung muss eindeutig sein.“ (doppelt). Bei jeder Änderung im Feld werden Fehlermeldung und `aria-invalid` entfernt, bis erneut übernommen wird.
- Bei gültiger Eingabe werden die Einträge in der Reihenfolge der Bestandteile ans Listenende angehängt. Jeder neue Eintrag erhält Gewicht 1 und eine automatisch vergebene Farbe nach Abschnitt 8.1; die Farbvergabe berücksichtigt dabei jeweils die bereits bestehende Liste einschließlich der vorher im selben Vorgang angelegten Einträge. Neue Einträge sind eingeklappt. Das Textfeld wird geleert, Fehlermeldung und `aria-invalid` werden entfernt, das Ergebnis wird gelöscht, der Verlauf bleibt unverändert, und der Zustand wird sofort gespeichert. Der Fokus liegt danach auf dem Toggle des ersten neu hinzugefügten Eintrags.
- Bei 24 Einträgen sind Textfeld und Button „Liste übernehmen“ nativ deaktiviert; der Hinweis „Maximal 24 Einträge.“ ist sichtbar. Während einer aktiven Drehung sind beide ebenfalls nativ deaktiviert, und der Handler weist die Übernahme zusätzlich ab.

**Einträge löschen (Mehrfachauswahl):**

- Der Button „Einträge löschen“ steht im Listenbereich und ist destruktiv gestaltet. Bei 0 Einträgen und während einer aktiven Drehung ist er nativ deaktiviert; der Klick-Handler prüft den Zustand zusätzlich. Im Normalzustand trägt er `aria-pressed="false"` und verweist über `aria-describedby` auf den Modus-Hinweis.
- Erster Klick (außerhalb des Löschmodus): aktiviert den Löschmodus. Alle zu diesem Zeitpunkt vorhandenen Einträge sind standardmäßig Löschkandidaten; alle Einträge werden eingeklappt. Der Button erhält `aria-pressed="true"`, der Hinweis „Klicke auf einen Eintrag, um ihn als Löschkandidat ab- oder wieder auszuwählen. Erneutes Klicken auf „Einträge löschen“ löscht die Kandidaten.“ wird sichtbar. „Eintrag hinzufügen“, Werteliste-Feld und „Liste übernehmen“ sind deaktiviert; die Handler weisen Listenänderungen zusätzlich ab.
- Im Löschmodus zeigt jede Zeile statt des Chevrons einen roten Punkt (dekorativ, `aria-hidden="true"`), der genau dann sichtbar ist, wenn der Eintrag Löschkandidat ist. Die Zeile ist ein Button mit `aria-pressed` (`true` für Löschkandidat, `false` sonst) und zugänglichem Namen, der den Status enthält („Löschkandidat“ bzw. „nicht zum Löschen ausgewählt“). Die Formularbereiche sind eingeklappt und nicht bedienbar; die Zeile klappt im Löschmodus nicht auf.
- Ein Klick auf eine Zeile wechselt den Kandidatenstatus: Ein Löschkandidat verliert den roten Punkt, ein nicht markierter Eintrag wird wieder Löschkandidat. `aria-pressed` und zugänglicher Name werden aktualisiert; der Fokus bleibt auf der Zeile.
- Zweiter Klick auf „Einträge löschen“ (im Löschmodus): löscht alle aktuellen Löschkandidaten in einer Zustandsänderung, ohne Bestätigungsdialog. Der Verlauf bleibt unverändert, das Ergebnis wird gelöscht, die Rotation wird bei weniger als 2 verbleibenden Einträgen auf 0° zurückgesetzt, Rad und Liste werden aktualisiert und der Zustand sofort gespeichert. Der Löschmodus endet, die Kandidatenmenge wird geleert und alle verbleibenden Einträge sind eingeklappt. Fokus: Toggle des ersten verbleibenden Eintrags; bei leerer Liste „Eintrag hinzufügen“. Sind keine Kandidaten markiert, wird nichts gelöscht, der Modus endet und der Fokus bleibt auf „Einträge löschen“.
- Der Löschmodus und die Kandidatenmenge sind transient und werden nicht gespeichert. Beim Neuladen startet die Liste im Normalzustand. Wird während des Löschmodus gedreht, bleibt der Modus mit unveränderter Kandidatenmenge erhalten; während der aktiven Drehung sind auch „Einträge löschen“ und die Kandidaten-Zeilen deaktiviert, und die Handler weisen Änderungen ab.

**Löschen:**

- Entfernt den Eintrag sofort ohne Bestätigungsdialog (die Aktion ist nur im ausgeklappten Bereich erreichbar).
- Der Verlauf bleibt unverändert.
- Fokus nach dem Löschen: Toggle des nächsten Eintrags; falls keiner existiert, Toggle des vorherigen; falls die Liste leer ist, „Eintrag hinzufügen“.
- Sinkt die Anzahl unter 2, wird die Radrotation auf 0° zurückgesetzt.

**Umsortieren:**

- „Nach oben“ bzw. „Nach unten“ tauscht den Eintrag mit seinem direkten Nachbarn. Am ersten Eintrag ist „Nach oben“, am letzten „Nach unten“ deaktiviert.
- Die Reihenfolge im Rad folgt unmittelbar der Listenreihenfolge.
- Fokus nach dem Verschieben: Der gedrückte Button, sofern er noch aktiv ist; andernfalls der andere Verschieben-Button desselben Eintrags. Die neue Position („Position 2 von 4“) wird für Screenreader über den zugänglichen Namen oder eine Statusmeldung erkennbar.

**Grenz- und Leerzustände:**

| Einträge | Rad | Drehen-Button | Hinweis |
| --- | --- | --- | --- |
| 0 | Platzhalterkreis mit „Noch keine Einträge“; keine Segmente | deaktiviert | „Füge mindestens zwei Einträge hinzu.“; „Einträge löschen“ deaktiviert |
| 1 | Vollkreis in der Farbe des Eintrags, Bezeichnung mittig | deaktiviert | „Mindestens 2 Einträge zum Drehen.“ |
| 2–23 | Segmente nach Gewicht | aktiv (außer während Drehung) | – |
| 24 | Segmente nach Gewicht | aktiv (außer während Drehung) | „Maximal 24 Einträge.“; „Eintrag hinzufügen“ sowie Werteliste deaktiviert |

### 5.5 Rad

- Das Rad ist ein inline erzeugtes SVG mit `viewBox="0 0 500 500"`, Mittelpunkt `(250, 250)` und Radius 220. Der Zeiger sitzt fest bei 12 Uhr außerhalb des Kreises und zeigt nach innen. Der Zeiger ist dekorativ (`aria-hidden="true"`).
- Ein Eintrag belegt das Segment `[s_i, s_i + arc_i)` gemäß Abschnitt 8.3, beginnend bei 12 Uhr im Uhrzeigersinn. Die Segmente werden als SVG-Pfade mit der Eintragsfarbe gefüllt und mit einer dezenten Trennlinie versehen.
- Bei genau einem Eintrag wird ein Vollkreis statt eines Pfads gezeichnet; die Bezeichnung steht horizontal in der Mitte. Bei null Einträgen erscheint ein gestrichelter Platzhalterkreis ohne Segmente.
- Beschriftung der Segmente: dunkle Schrift `#172033`, radial ausgerichtet und so gedreht, dass kein Text auf dem Kopf steht. Angezeigt wird die auf 16 Unicode-Codepunkte gekürzte Bezeichnung (15 Zeichen + „…“, codepoint-sicher). Ist der Winkel eines Segments kleiner als 14°, wird die Beschriftung im Rad ausgeblendet; die Bezeichnung bleibt in der Liste und in der zugänglichen Beschreibung enthalten.
- Das SVG hat `role="img"` und eine deutschsprachige `aria-label`-Beschreibung, die mit dem aktuellen Titel beginnt, z. B. „Glücksrad mit 4 Einträgen: Pizza (25 %), Sushi (25 %), Burger (25 %), Salat (25 %).“ bzw. bei eigenem Titel „Mittagspause mit 4 Einträgen: …“. Bei 0 Einträgen lautet sie „{Titel} ohne Einträge.“, bei 1 Eintrag „{Titel} mit 1 Eintrag: …“.
- Die Segmente sind keine interaktiven Elemente. Das Rad ist nicht per Drag oder Klick auf Segmente bedienbar.
- Die aktuelle Rotation ist ein transienter Wert in Grad im Uhrzeigersinn. Bei weniger als 2 Einträgen ist sie 0. Sie wird nicht gespeichert. Die Rotation wird als SVG-Präsentationsattribut `transform="rotate(R 250 250)"` gesetzt, nicht als Inline-Style (CSP).
- Nach einer Drehung wird das Gewinnersegment zusätzlich zur Farbe durch eine dunkle Kontur/Kontrastlinie hervorgehoben.

### 5.6 Drehen, Ergebnis und Verlauf

Eine Drehung läuft so ab:

1. Der Button „Drehen“ ist nur auslösbar, wenn mindestens 2 Einträge existieren und keine aktive Drehung läuft. Voraussetzungen werden zusätzlich im Handler geprüft.
2. Die App erstellt eine Momentaufnahme der Einträge, wählt den Gewinner gewichtet aus (Abschnitt 8.2) und berechnet den Drehplan (Abschnitt 8.3).
3. Die aktive Drehung beginnt: Das bisherige Ergebnis und die Hervorhebung verschwinden, der Live-Bereich wird geleert. Der Fokus wird explizit auf „Drehen“ gesetzt, falls er nicht schon dort liegt. Der Button „Drehen“ erhält `aria-disabled="true"` (nicht das native `disabled`-Attribut, damit der Fokus erhalten bleibt) und das Rad `aria-busy="true"`. Alle Bedienelemente der Liste (Hinzufügen, „Einträge löschen“, Werteliste-Feld, „Liste übernehmen“, Klapp- bzw. Kandidaten-Zeilen, Eingabefelder, Farb-Radios, Verschieben, Löschen) werden nativ deaktiviert und die Befehle zusätzlich im Handler abgewiesen. Der Fokus bleibt auf „Drehen“.
4. Die Animation läuft gemäß Abschnitt 8.4. Währenddessen werden keine Gewinneransagen gemacht und der Live-Bereich nicht verändert.
5. Nach Abschluss: Die Rotation wird auf `R1 mod 360` normalisiert und das Rad neu gezeichnet. Das Gewinnersegment wird hervorgehoben. Der Ergebnisbereich zeigt „Gewonnen: {Bezeichnung}“ mit dem Farbpunkt des Gewinners. Die Ansage erfolgt genau einmal über den Live-Bereich, der dafür in einem folgenden Frame bzw. Task befüllt wird. Der Verlauf erhält einen neuen Eintrag aus der Momentaufnahme des Gewinners. Ist „Gezogene Werte entnehmen“ aktiv, wird der Gewinner anschließend aus `entries` entfernt (siehe 5.12); der letzte verbleibende Eintrag bleibt erhalten. Die Sperre wird aufgehoben; der Fokus bleibt auf „Drehen“.
6. Bei `prefers-reduced-motion: reduce` werden die Animationsschritte übersprungen; Schritt 5 tritt unmittelbar ein. Die Entscheidung wird bei jedem Start einer Drehung neu getroffen.

Ergebnis:

- Das Ergebnis bleibt sichtbar, bis eine Listenänderung erfolgt, eine neue Drehung startet oder die Seite neu geladen wird. Ein Neuladen stellt kein Ergebnis wieder her. Wurde der Gewinner durch „Gezogene Werte entnehmen“ entfernt, bleibt das Ergebnisbanner mit Bezeichnung und Farbe sichtbar; eine Hervorhebung im Rad entfällt, weil der Gewinner nicht mehr auf dem Rad liegt.
- Ein erneuter Gewinn desselben Eintrags muss erneut angesagt werden, weil der Live-Bereich zu Beginn jeder Drehung geleert und erst nach Abschluss wieder befüllt wird.

Verlauf:

- Jeder Verlaufseintrag ist eine Momentaufnahme: `{ id, entryId, label, color, at }` mit der Bezeichnung und Farbe zum Zeitpunkt der Ziehung und einem ISO-8601-Zeitstempel in UTC (Abschlusszeitpunkt der Drehung).
- Neueste Einträge stehen oben. Maximal 20 Einträge werden gehalten; ältere fallen heraus.
- Umbenennen, Umfärben oder Löschen eines Eintrags verändert bestehende Verlaufseinträge nicht.
- „Verlauf leeren“ entfernt alle Verlaufseinträge sofort ohne Bestätigung. Bei leerem Verlauf und während einer aktiven Drehung ist der Button über `aria-disabled="true"` deaktiviert (nicht nativ `disabled`, damit der Fokus auf dem Button bleiben kann); der Klick-Handler prüft den Zustand zusätzlich.
- Anzeige je Eintrag: Farbpunkt, Bezeichnung, lokalisierter Zeitstempel (`Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })`). Leerzustand: „Noch keine Ziehungen.“
- Der Verlauf wird nicht gespeichert und nicht im Teilen-Link übertragen. Beim Neuladen der Seite sowie beim Laden eines Teilen-Links startet er leer; die Verlaufseinträge der laufenden Sitzung bleiben bis dahin erhalten.

### 5.7 Persistenz und Fehlerfälle

Details zum Schema und zur Wiederherstellung stehen in Abschnitt 8.5. Nutzererlebnis:

- Bei fehlendem Speicherstand startet die App mit dem Titel „Glücksrad“, vier Demo-Einträgen (Pizza, Sushi, Burger, Salat), leerem Verlauf und deaktiviertem „Gezogene Werte entnehmen“.
- Der Verlauf wird nicht im Speicherstand geführt: Nach jedem Neuladen startet die App mit leerem Verlauf; gespeichert und wiederhergestellt werden nur Titel, Einträge und die Einstellung „Gezogene Werte entnehmen“. Ein alter v2-/v1-Verlauf wird bei der Migration verworfen.
- Ein gültiger Speicherstand der Version 2 (Schlüssel `rota.state.v2`) wird beim Laden auf Version 3 mit deaktiviertem „Gezogene Werte entnehmen“ migriert und gespeichert; der alte Schlüssel bleibt unangetastet. Ein gültiger v1-Stand (`rota.state.v1`) wird mit Titel „Glücksrad“ und deaktiviertem „Gezogene Werte entnehmen“ auf Version 3 migriert; auch der v1-Schlüssel bleibt unangetastet. Details in Abschnitt 8.5.
- Eine gültige gespeicherte leere Liste bleibt leer und wird nicht durch Demo-Daten ersetzt.
- Löschmodus und Kandidatenmenge werden nicht gespeichert; nach dem Neuladen ist die Liste im Normalzustand.
- Ist `localStorage` nicht verfügbar oder schlägt das Speichern fehl, bleibt die App voll funktionsfähig (nur für diese Sitzung). Ein nicht blockierender, schließbarer Banner erklärt: „Speichern in diesem Browser nicht verfügbar – Änderungen gehen beim Neuladen verloren.“ Der Banner erscheint höchstens einmal pro Sitzung.
- Ist der gespeicherte Stand beschädigt oder hat er ein unbekanntes Format, wird der Rohwert nach Möglichkeit als Backup gesichert, die App startet mit Demo-Daten und zeigt einen schließbaren Hinweis. Der Banner nennt keinen Rohinhalt.
- Speicherfehler führen nie zu einer unbehandelten Exception oder einem unbedienbaren Zustand.

### 5.8 Barrierefreiheit

Ziel ist WCAG 2.2 AA für die umgesetzten Funktionen.

- **Semantik:** `header`, `main`, Abschnitte mit `aria-labelledby`; Liste als `<ul>`/`<li>`; echte Buttons (im Löschmodus mit `aria-pressed`); Rad als `role="img"` mit Beschreibung; Rad-Zeiger dekorativ; Konfigurationsknopf als Disclosure mit `aria-expanded`/`aria-controls`, Einstellung als natives Checkbox-Steuerelement mit verknüpftem Hilfetext.
- **Tastatur:** Alle Funktionen sind per Tastatur erreichbar (Tab, Enter/Leertaste, native Radio-Pfeiltasten, Zahleneingabe). Keine globalen Tastenkürzel, die Eingaben abfangen. Keine Fokusfallen. Fokusreihenfolge folgt der DOM-Reihenfolge.
- **Fokus:** Immer sichtbarer Fokusring (`:focus-visible`) mit mindestens 3:1 Kontrast; Fokus wird nie durch ein `disabled`-Attribut des gerade fokussierten Elements verworfen. Fokusregeln nach Hinzufügen, Löschen und Verschieben siehe 5.4; nach der Übernahme einer Werteliste liegt der Fokus auf dem Toggle des ersten neu hinzugefügten Eintrags. Im Löschmodus bleibt der Fokus beim Umschalten eines Kandidaten auf der Zeile; nach der Mehrfachlöschung gilt die Fokusregel aus 5.4. Das Konfigurationspanel schließt per Escape und setzt den Fokus auf den Konfigurationsknopf zurück; das Umschalten der Einstellung lässt den Fokus auf der Checkbox.
- **Ansagen:** Genau ein persistenter Live-Bereich (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`) für Gewinneransagen. Er wird zu Beginn einer Drehung geleert und erst nach Abschluss genau einmal befüllt; keine Live-Updates während der Animation. Ein separater Statusbereich für Rückmeldungen des Share-Buttons ist zulässig und wird nicht für Gewinneransagen verwendet. Feldfehlermeldungen (Bezeichnung, Gewicht, Werteliste, Titel) sind über `aria-describedby` verknüpft; `aria-invalid` wird gesetzt. Der Kandidatenstatus wird über `aria-pressed` und den zugänglichen Namen vermittelt, nicht nur über den roten Punkt.
- **Farben:** Text und Hintergrund haben mindestens 4,5:1 Kontrast, Bedienelemente und Fokusindikatoren mindestens 3:1. Informationen hängen nie allein von der Farbe ab (Bezeichnung, Prozentwert, Radio-Zustand, Hervorhebung per Kontur; im Löschmodus zusätzlich `aria-pressed`, zugänglicher Name und sichtbare Anwesenheit des Punktes).
- **Bewegung:** `prefers-reduced-motion: reduce` überspringt die Radanimation vollständig. Klapp- und andere UI-Übergänge sind dann ebenfalls deaktiviert oder auf minimale Dauer reduziert. Es gibt keine automatisch startenden Bewegungen.
- **Ziele:** Interaktive Ziele sind mindestens 44 × 44 CSS-Pixel groß, sofern sie nicht in einer Zeile mit ausreichendem Abstand liegen (dann mindestens 24 × 24 px).
- **Zoom/Reflow:** Bei 200 % Textzoom und 320 px CSS-Breite gehen keine Inhalte verloren; Text wird nicht abgeschnitten (Ausnahme: visuelle Ellipse in der Listenzeile, voller Text im Feld). Die Seite ist ohne horizontales Scrollen nutzbar.
- **Sprache:** `<html lang="de">`; alle sichtbaren Texte, zugänglichen Namen und Fehlermeldungen sind deutsch.

### 5.9 Gestaltung und responsives Verhalten

- Ruhige, warme, verspielte Optik: heller Hintergrund, klare Kartenflächen, kräftige dunkle Schrift, die acht Radfarben als Akzente. Keine externen Schriften, Bilder oder Icons; Icons (Bleistift, Teilen) sind inline SVG und dekorativ (`aria-hidden="true"`), die Buttons tragen zugängliche Namen.
- Radfarben-Palette (alle mit Textfarbe `#172033`, Kontrast jeweils ≥ 7,1:1):

| ID | Name | Hex |
| --- | --- | --- |
| `coral` | Koralle | `#FF8A80` |
| `amber` | Bernstein | `#FFD166` |
| `teal` | Türkis | `#6ED6C8` |
| `sky` | Himmelblau | `#8ECDF7` |
| `lilac` | Flieder | `#C9B6F2` |
| `green` | Grün | `#A7DD8F` |
| `pink` | Rosé | `#F7A8C8` |
| `peach` | Pfirsich | `#FFB77A` |

- Systemschrift-Stack für Fließtext, größere fette Überschriften; Grundschrift mindestens 16 px. CSS-Custom-Properties bündeln Farben, Abstände, Radien und Schatten.
- Mobile first; Breakpoint 900 px. Touch-Ziele mindestens 44 px. Keine Hover-Abhängigkeit.
- Übergänge (z. B. Chevron, Klappbereich) dauern höchstens 200 ms und sind unter `prefers-reduced-motion` deaktiviert.

### 5.10 Titel bearbeiten

- Die Überschrift `<h1>` zeigt den aktuellen Titel aus dem Zustand. Direkt daneben steht ein runder Icon-Button mit Bleistift-Symbol, zugänglichem Namen „Titel bearbeiten“ und `aria-expanded`/`aria-controls`, der den Titel-Editor steuert.
- Der Titel-Editor ist ein eingeklappter Bereich unter der Überschrift mit sichtbarem Label „Titel“, Texteingabe (`autocomplete="off"`, ohne `maxlength`) und über `aria-describedby` verknüpfter Fehlermeldung. Beim Öffnen per Klick oder Enter/Leertaste auf den Bleistift-Button wird der Bereich sichtbar, `aria-expanded="true"` gesetzt und das Feld mit dem aktuellen Titel fokussiert und vollständig markiert.
- Validierung wie bei der Bezeichnung, jedoch ohne Eindeutigkeitsprüfung: Kanonisch ist `trim()` mit zusammengefassten Whitespace-Folgen; gültig sind 1 bis 40 Unicode-Codepunkte. Fehlermeldungen: „Titel darf nicht leer sein.“ und „Titel darf höchstens 40 Zeichen lang sein.“
- Bei jedem `input`-Ereignis: Ist der kanonisierte Wert gültig, wird er sofort ins Modell übernommen; Überschrift, Dokumenttitel (`{Titel} – rota`), Radbeschreibung und Speicherstand aktualisieren sich, ohne die Liste oder das Rad neu aufzubauen. Ist er ungültig, wird nichts übernommen, das Feld zeigt `aria-invalid="true"` und die passende Meldung und behält den Entwurf. Ergebnis und Verlauf bleiben unverändert.
- Enter bestätigt: Ein gültiger Entwurf wird kanonisiert, ein ungültiger auf den gespeicherten Titel zurückgesetzt; Fehlermeldung und `aria-invalid` werden entfernt, der Editor schließt und der Fokus liegt wieder auf dem Bleistift-Button. Escape verwirft einen ungültigen Entwurf gleichermaßen, schließt den Editor und setzt den Fokus auf den Bleistift-Button; ein bereits gültig übernommener Titel bleibt bestehen. Verlässt der Fokus Editor und Bleistift-Button, wird ein ungültiger Entwurf auf den gespeicherten Titel zurückgesetzt, der Editor schließt und der Fokus bleibt beim neu fokussierten Element.
- Ein erneuter Klick auf den Bleistift-Button bei geöffnetem Editor schließt ihn ohne Titeländerung (ungültiger Entwurf wird verworfen) und belässt den Fokus auf dem Button. Der Editorzustand und ungültige Entwürfe sind transient und werden nicht gespeichert.

### 5.11 Teilen per Link

- In der Kopfzeile steht ein Button „Teilen“. Er erzeugt aus dem aktuellen Titel, der aktuellen Begriffsliste (Reihenfolge, Bezeichnung, Gewicht, Farbe) und der Einstellung „Gezogene Werte entnehmen“ einen kompakten Teilen-Link und kopiert ihn in die Zwischenablage. Verlauf, Ergebnis, Rotation, Klappzustand, Löschmodus, offene Panels und IDs sind nicht Bestandteil des Links.
- Kodierung: kanonische Payload `{ v: 2, t: Titel, e: [[Bezeichnung, Gewicht, Palettenindex], …], d: removeDrawn }` als UTF-8-JSON, per `CompressionStream('deflate-raw')` komprimiert und als Base64URL (ohne Padding) mit Präfix `z` im URL-Hash `#rad=…` abgelegt. Steht `CompressionStream` nicht zur Verfügung, wird dasselbe JSON unkomprimiert als Base64URL mit Präfix `j` verwendet. Der Link verwendet die aktuelle Origin und den aktuellen Pfad (ohne bestehenden Hash) und enthält keine unnötigen Parameter.
- Die Erzeugung validiert den Zustand vor dem Kodieren (einschließlich booleschem `removeDrawn`), begrenzt die Token-Länge (höchstens 8192 Zeichen) und die dekomprimierte JSON-Größe (höchstens 32768 Bytes). Ist die Erzeugung nicht möglich, wird kein Link kopiert und der Fehlerstatus angezeigt.
- Rückmeldung: Ein sichtbarer Statusbereich (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`) meldet „Link in die Zwischenablage kopiert.“ bzw. bei Fehlern „Link konnte nicht kopiert werden. Kopiere ihn bitte aus dem Feld.“. Schlägt das Kopieren fehl (Clipboard-API nicht verfügbar oder abgelehnt), wird der erzeugte Link zusätzlich in einem schreibgeschützten Eingabefeld „Link zum Teilen“ angezeigt, fokussiert und markiert, damit er manuell kopiert werden kann. Der Button bleibt während des asynchronen Vorgangs fokussierbar und ignoriert Doppelauslösungen; der Fokus wechselt nicht ungefragt.
- Beim Laden der Seite wird ein Hash `#rad=<token>` vor dem lokalen Speicherstand ausgewertet:
  - Ist der Token gültig (siehe 8.8; Version 1 ohne `d` wird als `removeDrawn: false` gelesen), werden Titel, Einträge mit frischen IDs und die Einstellung „Gezogene Werte entnehmen“ als Zustand mit leerem Verlauf (frisches Glücksrad) übernommen, sofort gespeichert und der Hash per `history.replaceState` aus der Adresszeile entfernt (Pfad und Query bleiben erhalten). Klappzustand, Rotation, Ergebnis und Löschmodus sind zurückgesetzt; alle Einträge sind eingeklappt.
  - Ist der Token ungültig (falsches Format, Dekompressionsfehler, Größenüberschreitung, ungültige Payload, falsche Version, ungültige Bezeichnung/Doppelung/Gewicht/Farbe/Einstellung oder ID-Erzeugungsfehler), wird der Hash ebenfalls entfernt, ein schließbarer Banner mit generischem Hinweis „Der geteilte Link konnte nicht gelesen werden. Es wurde der gespeicherte Stand geladen.“ gezeigt und anschließend der reguläre lokale Stand (bzw. Demo-Daten) geladen. Der Banner enthält keinen Rohinhalt. Andere Hashes (z. B. `#main` des Skip-Links) werden ignoriert.
  - Ein gültiger Teilen-Link mit leerer Eintragsliste bleibt eine leere Liste und wird nicht durch Demo-Daten ersetzt.

### 5.12 Konfiguration „Gezogene Werte entnehmen“

- In der Kopfzeile steht ein Konfigurationsknopf „Konfiguration“ mit Zahnrad-Symbol, `aria-expanded` und `aria-controls`. Er klappt ein Panel unter der Kopfzeile ein und aus; das Panel bleibt standardmäßig geschlossen. Ein Klick schaltet das Panel um, ohne den Fokus vom Button zu nehmen. Escape innerhalb des Panels schließt es und setzt den Fokus auf den Konfigurationsknopf.
- Das Panel enthält die Überschrift „Konfiguration“, eine native Checkbox „Gezogene Werte entnehmen“ und den über `aria-describedby` verknüpften Hilfetext „Gezogene Werte verschwinden nach jeder Drehung vom Rad, bis nur noch ein Wert übrig ist.“
- Umschalten der Checkbox übernimmt den booleschen Wert sofort in den Zustand, speichert ihn und aktualisiert die Checkbox. Ergebnis und Verlauf bleiben unverändert, Rad und Liste werden nicht neu aufgebaut. Die Einstellung ist nicht transient und wird weder beim Neuladen noch durch einen Teilen-Link zurückgesetzt; sie ist Bestandteil des gespeicherten Zustands und des Teilen-Links.
- Während einer aktiven Drehung ist die Checkbox nativ deaktiviert und der Änderungs-Handler weist Änderungen zusätzlich ab. Das Panel selbst darf während der Drehung geöffnet und geschlossen werden.
- Ist die Einstellung aktiv, wird nach Abschluss einer Drehung zuerst der Verlaufseintrag aus der Momentaufnahme des Gewinners erstellt und danach der Gewinner aus der Eintragsliste entfernt. Der letzte verbleibende Eintrag wird nie entfernt (die Entfernung erfolgt nur, solange mehr als ein Eintrag existiert). Die übrigen Einträge behalten Reihenfolge, IDs, Bezeichnungen, Gewichte und Farben; `expandedIds` und `deleteCandidates` werden um die entfernte ID bereinigt. Das Ergebnisbanner bleibt sichtbar, der Verlauf bleibt für die laufende Sitzung erhalten, die Rotation wird bei weniger als 2 verbleibenden Einträgen auf 0° gesetzt. Einträge und Einstellung werden sofort gespeichert (der Verlauf nicht); der Fokus bleibt auf „Drehen“.
- Ein Ausschalten der Einstellung stellt bereits entfernte Einträge nicht wieder her. Ein erneutes Aktivieren wirkt erst wieder bei folgenden Drehungen.

## 6. Funktionale und nicht-funktionale Anforderungen

Legende: **MUSS** = verpflichtend für das MVP; **SOLL** = verpflichtend, sofern kein nachvollziehbarer technischer Hinderungsgrund besteht.

### 6.1 Liste

| ID | Priorität | Anforderung |
| --- | --- | --- |
| FR-L-01 | MUSS | Einträge können bis zu einer Gesamtzahl von 24 hinzugefügt werden; neue Einträge werden angehängt und ausgeklappt. |
| FR-L-02 | MUSS | Jeder Eintrag kann ein- und ausgeklappt werden; `aria-expanded` und `hidden` sind synchron; der Klappzustand wird nicht persistiert. |
| FR-L-03 | MUSS | Die Bezeichnung wird gemäß Abschnitt 5.3 validiert; das Modell enthält nur kanonische, eindeutige Werte mit 1–40 Codepunkten. |
| FR-L-04 | MUSS | Das Gewicht ist eine ganze Zahl von 1 bis 100; Anteile werden aus dem Verhältnis der Gewichte berechnet und mit höchstens einer Nachkommastelle angezeigt. |
| FR-L-05 | MUSS | Die Farbe ist einer der acht Palettenwerte; neue Einträge erhalten automatisch eine Farbe nach Abschnitt 8.1. |
| FR-L-06 | MUSS | Einträge können über Buttons um eine Position nach oben oder unten verschoben werden; die Radreihenfolge entspricht der Listenreihenfolge. |
| FR-L-07 | MUSS | Einträge können im ausgeklappten Zustand gelöscht werden; der Fokus wird gemäß 5.4 gesetzt. |
| FR-L-08 | MUSS | Die Zustände mit 0, 1 und 24 Einträgen entsprechen der Tabelle in 5.4. |
| FR-L-09 | MUSS | Eine Werteliste kann in ein mehrzeiliges Textfeld eingefügt und atomar als Einträge übernommen werden; Trennzeichen, Validierung, Farbreihenfolge, Fokus und Sperren entsprechen Abschnitt 5.4. |
| FR-L-10 | MUSS | „Einträge löschen“ aktiviert einen Löschmodus, in dem alle vorhandenen Einträge standardmäßig Löschkandidaten mit rotem Punkt sind; Klicken auf einzelne Einträge ändert den Kandidatenstatus, erneutes Klicken auf „Einträge löschen“ löscht die verbliebenen Kandidaten gemäß Abschnitt 5.4. |
| FR-L-11 | MUSS | Der Konfigurationsknopf öffnet ein Panel mit der Checkbox „Gezogene Werte entnehmen“; die Einstellung wird im Zustand persistiert, im Teilen-Link übergeben und ist während einer aktiven Drehung gesperrt. |
| FR-L-12 | MUSS | Ist „Gezogene Werte entnehmen“ aktiv, wird der Gewinner nach jeder Drehung nach dem Verlaufseintrag aus der Eintragsliste entfernt, bis nur noch ein Wert übrig ist; der letzte Eintrag wird nie entfernt, das Ergebnisbanner bleibt sichtbar. |

### 6.2 Rad, Zufall und Ergebnis

| ID | Priorität | Anforderung |
| --- | --- | --- |
| FR-W-01 | MUSS | Das Rad wird als SVG mit Segmenten proportional zum Gewicht, in Listenreihenfolge ab 12 Uhr im Uhrzeigersinn, dargestellt. |
| FR-W-02 | MUSS | Jede gültige Listenänderung aktualisiert die Radsegmente unmittelbar und löscht das aktuelle Ergebnis. |
| FR-W-03 | MUSS | „Drehen“ ist nur bei mindestens 2 Einträgen und nicht während einer aktiven Drehung auslösbar. |
| FR-W-04 | MUSS | Die Gewinnerermittlung nutzt `crypto.getRandomValues` mit Rejection Sampling; die Wahrscheinlichkeit eines Eintrags beträgt exakt `weight / Summe der Gewichte`. |
| FR-W-05 | MUSS | Der Zeiger landet nach der Animation sicher innerhalb des zuvor gezogenen Gewinnersegments; die Animation ist rein visuell und beeinflusst den Gewinner nicht. |
| FR-W-06 | MUSS | Bei `prefers-reduced-motion: reduce` wird die Animation übersprungen und das Ergebnis sofort angezeigt. |
| FR-W-07 | MUSS | Während der aktiven Drehung sind Listenänderungen gesperrt; der Fokus bleibt auf „Drehen“; das Ergebnis wird genau einmal angesagt und das Gewinnersegment hervorgehoben. |

### 6.3 Verlauf

| ID | Priorität | Anforderung |
| --- | --- | --- |
| FR-H-01 | MUSS | Jede abgeschlossene Drehung fügt oben einen Verlaufseintrag mit Momentaufnahme von Bezeichnung und Farbe sowie UTC-Zeitstempel ein; maximal 20 Einträge. Der Verlauf ist sitzungsbezogen und wird weder in `localStorage` noch im Teilen-Link gespeichert. |
| FR-H-02 | MUSS | Listenänderungen verändern den Verlauf nicht; „Verlauf leeren“ entfernt ihn vollständig. Nach Neuladen oder Laden eines Teilen-Links ist der Verlauf leer. |

### 6.4 Persistenz

| ID | Priorität | Anforderung |
| --- | --- | --- |
| FR-P-01 | MUSS | Der Zustand wird nach jeder Zustandsänderung unter `rota.state.v3` als JSON gespeichert und beim Laden wiederhergestellt; der Verlauf ist nicht Teil des gespeicherten Zustands. |
| FR-P-02 | MUSS | Gespeicherte Daten werden vor der Übernahme vollständig validiert; bei ungültigen Daten wird nach Möglichkeit ein Backup angelegt und mit Demo-Daten gestartet. |
| FR-P-03 | MUSS | Fehlende oder fehlschlagende Speicherzugriffe führen zu einem In-Memory-Betrieb mit einmaligem, schließbarem Hinweis; die App bleibt bedienbar. |
| FR-P-04 | MUSS | Eine gültige leere Liste (`entries: []`) wird wiederhergestellt und nicht durch Demo-Daten ersetzt. |
| FR-P-05 | MUSS | Der Zustand wird ab Version 3 unter `rota.state.v3` als `{ version: 3, title, entries, removeDrawn }` (ohne `history`) gespeichert; gültige v2- und v1-Stände werden mit `removeDrawn: false` (und bei v1 mit Titel „Glücksrad“) migriert, ihr Verlauf wird verworfen, ohne die alten Schlüssel zu verändern. |

### 6.5 Titel und Teilen

| ID | Priorität | Anforderung |
| --- | --- | --- |
| FR-T-01 | MUSS | Der Titel ist editierbar (1–40 Codepunkte, kanonisiert) und wird in `localStorage`, Überschrift, Dokumenttitel und Radbeschreibung geführt; der Bleistift-Button steht direkt neben der Überschrift. |
| FR-T-02 | MUSS | Der Titel-Editor folgt dem in 5.10 beschriebenen Live-Validierungs-, Fokus- und Schließen-Verhalten; Ergebnis und Verlauf bleiben bei Titeländerungen unverändert. |
| FR-T-03 | MUSS | Der Share-Button erzeugt einen kompakten Link aus Titel, Einträgen und Einstellung „Gezogene Werte entnehmen“ (ohne Verlauf/IDs/transienten Zustand) und kopiert ihn in die Zwischenablage; bei Clipboard-Fehlern erscheint ein manuelles Kopierfeld mit Statusmeldung. |
| FR-T-04 | MUSS | Ein gültiger Teilen-Link wird beim Laden vor dem lokalen Stand übernommen (frische IDs, leerer Verlauf, übernommene Einstellung, sofort gespeichert, Hash entfernt); ein ungültiger Link wird verworfen, der Hash entfernt und ein generischer Hinweis gezeigt. |

### 6.6 Nicht-funktionale Anforderungen

| ID | Priorität | Anforderung |
| --- | --- | --- |
| NFR-01 | MUSS | Keine Laufzeitabhängigkeiten, kein Build-Schritt, keine externen Netzwerkanfragen; Auslieferung als statische Dateien über HTTP(S). |
| NFR-02 | MUSS | Strikte Content-Security-Policy ohne Inline-Skripte/-Styles; Nutzereingaben werden ausschließlich über DOM-APIs und `textContent` eingesetzt. |
| NFR-03 | MUSS | Alle Funktionen sind per Tastatur bedienbar; die Barrierefreiheitsanforderungen aus 5.8 sind erfüllt. |
| NFR-04 | MUSS | Flüssige Animation (Ziel 60 fps bei ≤ 24 Einträgen), keine Speicherlecks durch mehrere parallele Animationsschleifen, keine Konsolenfehler. |
| NFR-05 | SOLL | Aktuelle Evergreen-Browser (Chrome, Edge, Firefox, Safari) sowie iOS Safari und Android Chrome in den jeweils letzten zwei Hauptversionen. |
| NFR-06 | MUSS | Die App enthält keine Telemetrie, keine Analyse, keine Secrets und protokolliert keine Nutzereingaben in der Konsole. |

## 7. Datenmodell und Konstanten

### 7.1 Gespeicherter Zustand

```json
{
  "version": 3,
  "title": "Glücksrad",
  "entries": [
    { "id": "0b6f1a5e-3a0e-4d66-9a8d-6f6f2c1c9a10", "label": "Pizza", "weight": 1, "color": "coral" },
    { "id": "d2f4c0a8-6f6e-4d1e-8f3a-2a7b9c0d1e2f", "label": "Sushi", "weight": 1, "color": "amber" }
  ],
  "removeDrawn": true
}
```

Nicht persistiert (transient): Verlauf (sitzungsbezogen, maximal 20 Momentaufnahmen), Rotation in Grad, Menge der ausgeklappten Einträge, aktive Drehung, aktuelles Ergebnis, Löschmodus und Kandidatenmenge, Titel-Editorzustand und -entwurf, Konfigurationspanel-Zustand, Share-Status und manuelles Kopierfeld, Speicherbanner, Entwurf und Fehlermeldung der Werteliste, ungültige Feld-Entwürfe. Abgeleitet und nie gespeichert: Gesamtgewicht, Anteile, Segmente, Drehplan.

Invarianten:

- `version === 3`.
- `removeDrawn` ist ein boolescher Wert (Standard `false`).
- `title` ist kanonisch (wie `entries[].label`) und 1–40 Unicode-Codepunkte lang; keine Eindeutigkeitsprüfung.
- `entries.length` ∈ [0, 24].
- `entries[].id` ist ein String, der dem Muster `^[A-Za-z0-9_-]{1,128}$` entspricht (DOM-sicher für ARIA-IDs); IDs sind innerhalb der Liste eindeutig.
- `entries[].label` ist kanonisch, 1–40 Codepunkte lang; Bezeichnungen sind case-insensitiv eindeutig.
- `entries[].weight` ist eine ganze Zahl ∈ [1, 100].
- `entries[].color` ist eine Paletten-ID.
- `history` ist kein Bestandteil des gespeicherten Zustands und wird beim Laden immer als leer initialisiert; ein etwaiges altes `history`-Feld in gespeicherten Daten wird ignoriert und beim nächsten Speichern verworfen. Für den sitzungsbezogenen Laufzeitverlauf gelten weiterhin: `history.length` ∈ [0, 20], `history[].id` und `history[].entryId` nach demselben ID-Muster, `history[].label` als Momentaufnahme, `history[].color` als Paletten-ID, `history[].at` als gültiger ISO-8601-Zeitstempel und absteigende Sortierung nach `at`.
- Die Reihenfolge von `entries` bestimmt die Reihenfolge in Liste und Rad; der Verlauf ist davon unabhängig und chronologisch.

Demo-Startzustand (wenn kein gültiger Speichereintrag existiert):

| Bezeichnung | Gewicht | Farbe |
| --- | --- | --- |
| Pizza | 1 | `coral` |
| Sushi | 1 | `amber` |
| Burger | 1 | `teal` |
| Salat | 1 | `sky` |

Zusätzlich gilt im Demo-Startzustand `title: DEFAULT_TITLE`, `history: []` (Laufzeit, nicht persistiert) und `removeDrawn: false`.

### 7.2 Konstanten

Alle Konstanten leben zentral in `src/constants.js` und werden nicht im Code dupliziert.

| Konstante | Wert |
| --- | --- |
| `MAX_ENTRIES` | 24 |
| `MIN_ENTRIES_TO_SPIN` | 2 |
| `LABEL_MAX_LENGTH` | 40 |
| `WHEEL_LABEL_MAX_LENGTH` | 16 |
| `TITLE_MAX_LENGTH` | 40 |
| `DEFAULT_TITLE` | `Glücksrad` |
| `WHEEL_LABEL_MIN_ARC_DEG` | 14 |
| `WEIGHT_MIN` / `WEIGHT_MAX` / `WEIGHT_DEFAULT` | 1 / 100 / 1 |
| `HISTORY_MAX` | 20 |
| `REMOVE_DRAWN_DEFAULT` | `false` |
| `SPIN_DURATION_MS` | 4500 |
| `SPIN_FULL_TURNS` | 5 |
| `SPIN_TARGET_MIN_FRACTION` / `MAX_FRACTION` | 0,10 / 0,90 |
| `STORAGE_KEY` | `rota.state.v3` |
| `STORAGE_VERSION` | 3 |
| `V2_STORAGE_KEY` / `V2_STORAGE_VERSION` | `rota.state.v2` / 2 |
| `LEGACY_STORAGE_KEY` / `LEGACY_STORAGE_VERSION` | `rota.state.v1` / 1 |
| `SHARE_VERSION` | 2 |
| `SHARE_LEGACY_VERSION` | 1 |
| `SHARE_HASH_PREFIX` | `#rad=` |
| `SHARE_TOKEN_PREFIX_DEFLATE` / `PLAIN` | `z` / `j` |
| `SHARE_TOKEN_MAX_LENGTH` / `SHARE_JSON_MAX_BYTES` | 8192 / 32768 |
| `WHEEL_VIEWBOX` / Mittelpunkt / Radius | 500 × 500 / (250, 250) / 220 |
| `WHEEL_INK` | `#172033` |
| `COLOR_PALETTE` | acht Einträge gemäß 5.9 |

## 8. Algorithmen

### 8.1 Automatische Farbvergabe

Beim Hinzufügen eines Eintrags:

1. Zähle für jede Palettenfarbe, wie oft sie in den bestehenden Einträgen vorkommt.
2. Bestimme die zyklischen Nachbarn des neuen Eintrags am Listenende: den bisher letzten Eintrag und den ersten Eintrag. (Bei genau einem bestehenden Eintrag sind beide identisch; bei leerer Liste gibt es keine Nachbarn.)
3. Wähle unter den Farben, die nicht der Farbe eines Nachbarn entsprechen, die Farbe mit der geringsten Nutzungshäufigkeit. Bei Gleichstand gewinnt die frühere Position in der Palette.
4. Bei leerer Liste wird `coral` (Palettenposition 0) gewählt.

Die Regel verhindert gleiche Farben aneinandergrenzender Segmente, solange der Nutzer nicht manuell etwas anderes wählt. Manuell gewählte Farben werden nie automatisch überschrieben.

### 8.2 Zufall und gewichtete Auswahl

- Zufallszahlen kommen ausschließlich aus `crypto.getRandomValues(new Uint32Array(1))`; `Math.random()` ist verboten.
- `randomInt(maxExclusive)` für `maxExclusive > 0`: `limit = 2^32 - (2^32 % maxExclusive)`; ziehe so lange 32-Bit-Werte, bis `value < limit`; gib `value % maxExclusive` zurück. Das ist Rejection Sampling ohne Modulo-Verzerrung.
- Gewinner: `W = Σ w_i`; `r = randomInt(W)`. Der Gewinner ist der erste Index `k` (aufsteigend ab 0), für den `r < Σ_{j=0..k} w_j` gilt.
- Die Ziehung ist uniform über die Gewichte, unabhängig von der Segmentgeometrie. Jede Drehung ist unabhängig von vorherigen.
- Für Tests werden Zufallsfunktion und Zeit injizierbar gemacht; die Produktion verwendet die Crypto-Implementierung.

### 8.3 Geometrie und Drehplan

Winkel werden in Grad im Uhrzeigersinn gemessen, 0° = 12 Uhr. Die lokale Segmentgrenze von Eintrag `i` ist:

```
arc_i = 360 * w_i / W
s_0   = 0
s_i   = Σ_{j < i} arc_j
Segment i = [s_i, s_i + arc_i)
```

Die Radgruppe wird um `R` Grad im Uhrzeigersinn gedreht. Ein lokaler Punkt mit Winkel `α` erscheint dann bei `α + R`. Der Zeiger steht bei 0°, also liegt unter dem Zeiger der lokale Winkel:

```
α(R) = (-R) mod 360
```

Drehplan für Gewinner `k`:

1. Wähle die Zielposition innerhalb des Gewinnersegments:
   `f = (10 + randomInt(81)) / 100`, also `f ∈ [0,10; 0,90]` (10-%- bis 90-%-Punkt).
   `α* = s_k + f * arc_k`.
2. `delta = mod(-α* - R0, 360)` mit `mod(x, 360) = ((x % 360) + 360) % 360`.
3. `R1 = R0 + SPIN_FULL_TURNS * 360 + delta`.
4. Nach Abschluss wird die gespeicherte Rotation auf `mod(R1, 360)` normalisiert.

Damit gilt `R1 > R0`, die Animation dreht sich ausschließlich vorwärts (im Uhrzeigersinn), es werden mindestens fünf volle Umdrehungen absolviert, und der Zeiger liegt am Ende bei `α*` innerhalb des Gewinnersegments. Auch wenn `R0` bereits beliebig oft gedreht oder normiert wurde, funktioniert die Formel. `f` wird nur für die Optik verwendet und verändert die Gewinnwahrscheinlichkeit nicht.

Sonderfall genau ein Eintrag: Es wird kein Drehplan erzeugt; das Rad zeigt einen Vollkreis und `R = 0`.

### 8.4 Animation

- Dauer `D = SPIN_DURATION_MS` (4500 ms), reine Zeitmessung über die Zeitstempel von `requestAnimationFrame` bzw. `performance.now()`.
- Fortschritt `t = clamp(elapsed / D, 0, 1)`; Easing `easeOutQuart(t) = 1 - (1 - t)^4`.
- Rotation im Frame: `R(t) = R0 + (R1 - R0) * easeOutQuart(t)`.
- Bei `elapsed >= D` wird exakt `R1` gesetzt, die Schleife beendet und der Abschluss genau einmal ausgeführt. Es läuft höchstens eine Animationsschleife gleichzeitig.
- Bei `D = 0` (reduzierte Bewegung) wird sofort `R1` gesetzt und abgeschlossen, ohne `requestAnimationFrame`-Schleife.
- Wird der Tab während der Animation in den Hintergrund geschaltet, läuft die Animation nach der Rückkehr anhand der verstrichenen Zeit zu Ende; das Ergebnis ist identisch.
- Die Animation darf das DOM nicht neu aufbauen; sie aktualisiert nur das `transform`-Attribut der Radgruppe. Erst der Abschluss löst Neuzeichnen (Hervorhebung), Ergebnisanzeige, Ansage und Verlaufseintrag aus.

### 8.5 Speicherung und Wiederherstellung

- Schlüssel: `rota.state.v3`; Wert: JSON nach Abschnitt 7.1 (ohne `history`). `localStorage` wird über eine injizierbare Storage-Abstraktion angesprochen, damit Fehler und Tests kontrollierbar sind.
- **Laden:**
  1. Schlüssel `rota.state.v3` vorhanden und gültig (inklusive booleschem `removeDrawn`) → übernehmen, Laufzeitverlauf leer starten; ein etwaiges altes `history`-Feld wird ignoriert.
  2. `rota.state.v3` fehlt, aber `rota.state.v2` vorhanden und gültig gemäß v2-Schema (inklusive gültiger v2-`history`; ohne `removeDrawn`) → mit `removeDrawn: REMOVE_DRAWN_DEFAULT`, `version: 3` und leerem Laufzeitverlauf migrieren (v2-Verlauf wird verworfen), als `loaded` mit `migrated: true` zurückgeben; die App speichert sofort unter `rota.state.v3`. Der v2-Schlüssel bleibt unangetastet.
  3. `rota.state.v3` und `rota.state.v2` fehlen, aber `rota.state.v1` vorhanden und gültig gemäß v1-Schema (inklusive gültiger v1-`history`; ohne `title` und `removeDrawn`) → mit `title: DEFAULT_TITLE`, `removeDrawn: REMOVE_DRAWN_DEFAULT`, `version: 3` und leerem Laufzeitverlauf migrieren (v1-Verlauf wird verworfen), als `loaded` mit `migrated: true` zurückgeben; die App speichert sofort unter `rota.state.v3`. Der v1-Schlüssel bleibt unangetastet.
  4. Schlüssel fehlen → Demo-Zustand (7.1) mit Titel `DEFAULT_TITLE`, leerem Laufzeitverlauf und `removeDrawn: false` erzeugen und sofort speichern.
  5. JSON parsebar und vollständig gültig gemäß 7.1 → übernehmen.
  6. Parsefehler, ungültiges Schema oder unbekannte Version (im v3-, v2- oder v1-Schlüssel) → Rohwert nach Möglichkeit unter `rota.state.v3.backup.<timestamp>` sichern, Demo-Zustand starten, Hinweis anzeigen. Der neue Stand überschreibt den Hauptschlüssel erst bei der nächsten Speicherung; alte v2-/v1-Schlüssel werden nicht verändert.
- **Validierung:** Alle Felder des v3-Schemas werden strikt geprüft (Typen, ID-Muster, Grenzen, Paletten-IDs, kanonischer Titel, boolesches `removeDrawn`, Eindeutigkeit). Unbekannte zusätzliche Felder wie ein altes `history` werden ignoriert und beim nächsten Speichern verworfen. Ist ein Pflichtfeld oder ein Eintrag ungültig, gilt der gesamte Stand als ungültig (keine stillschweigende Übernahme). Die Legacy-Schemata v2 und v1 validieren ihre `history` weiterhin strikt, bevor sie migriert und verworfen wird.
- **Speichern:** Nach jeder Zustandsänderung (Hinzufügen, Bearbeiten, Titel ändern, Einstellung umschalten, Löschen, Verschieben, Verlaufseintrag, Verlauf leeren, Übernahme eines Teilen-Links) wird der vollständige persistierte Zustand `{ version, title, entries, removeDrawn }` synchron gespeichert; `history` wird nie geschrieben. Schlägt `setItem` fehl (Quota, Sicherheitsfehler), bleibt der Zustand im Speicher aktuell; die App schaltet auf In-Memory-Betrieb und zeigt den Hinweis gemäß 5.7.
- **Nicht verfügbar:** Wirft schon der Zugriff auf `localStorage` oder `getItem`, startet die App mit Demo-Daten im In-Memory-Betrieb und zeigt den Hinweis.
- **IDs:** `crypto.randomUUID()`, sofern verfügbar; sonst 16 Zufallsbytes aus `crypto.getRandomValues` als Hex-String. Beide Formen erfüllen das ID-Muster aus Abschnitt 7.1. IDs werden für Einträge und Verlaufseinträge verwendet; ARIA-IDs werden daraus mit festen Suffixen abgeleitet.

### 8.6 Werteliste einfügen

1. Zerlege die Eingabe an `\r\n`, `\n`, `\r`, `,`, `;` und `\t` in Bestandteile; leere Bestandteile werden verworfen.
2. Kanonisiere jeden Bestandteil mit `canonicalizeLabel` aus Abschnitt 5.3.
3. Prüfe in dieser Reihenfolge: keine Bestandteile → Fehler `empty`; `entries.length + Bestandteile.length > MAX_ENTRIES` → Fehler `too_many`; dann jeden Bestandteil in Reihenfolge mit den Regeln aus Abschnitt 5.3 gegen die wachsende Gesamtliste (bestehende Einträge plus frühere Bestandteile) → Fehler `too_long` oder `duplicate`. Bei einem Fehler wird nichts übernommen.
4. Erzeuge für jeden Bestandteil in Reihenfolge eine ID nach Abschnitt 8.5 und einen Eintrag `{ id, label, weight: WEIGHT_DEFAULT, color: pickAutoColor(bisherigeEinträge) }`; füge ihn der wachsenden Eintragsliste hinzu. Das Ergebnis ist die neue Eintragsliste; `history` bleibt unverändert. Eine ungültige oder bereits verwendete ID bricht die Übernahme ab, ohne den Zustand zu ändern.

### 8.7 Mehrfachlöschung

1. Beim Aktivieren des Löschmodus enthält die Kandidatenmenge alle aktuellen Eintrags-IDs; alle Einträge werden eingeklappt. Das aktuelle Ergebnis bleibt bis zur eigentlichen Löschung erhalten.
2. Ein Klick auf eine Zeile entfernt ihre ID aus der Kandidatenmenge, falls sie enthalten ist; andernfalls fügt er sie wieder hinzu. Die Kandidatenmenge wird nur im UI-Zustand gehalten.
3. Beim zweiten Klick werden alle Einträge entfernt, deren ID in der Kandidatenmenge liegt (`deleteEntries`). Die verbleibenden Einträge behalten ihre Reihenfolge, IDs, Bezeichnungen, Gewichte und Farben; `history` bleibt unverändert. Ist die Kandidatenmenge leer oder enthält sie keine passende ID, bleibt der Zustand unverändert.

### 8.8 Titel und Teilen-Link

**Titel:** `canonicalizeLabel(raw)` (trim, Whitespace-Folgen zu einem Leerzeichen); gültig bei 1 bis `TITLE_MAX_LENGTH` Unicode-Codepunkten. `updateTitle(state, raw)` liefert bei ungültigem oder unverändertem Wert denselben Zustand, sonst `{ ...state, title: kanonisch }` und lässt `entries`/`history` unverändert.

**Teilen-Link:**

1. **Payload:** `{ v: SHARE_VERSION, t: state.title, e: state.entries.map(([label, weight, colorIndex])), d: state.removeDrawn }`; `colorIndex` ist der Index der Farbe in `COLOR_PALETTE` (0-basiert). Eintrags-IDs, Verlauf, Ergebnis und Rotation werden nicht aufgenommen. Der Zustand wird vor dem Kodieren validiert (Titel, boolesches `removeDrawn`, 0–24 Einträge, kanonische eindeutige Bezeichnungen, Gewichte, Palettenfarben).
2. **Kodierung:** Payload als UTF-8-JSON serialisieren. Wenn `CompressionStream` verfügbar ist, mit `CompressionStream('deflate-raw')` komprimieren; sonst unkomprimiert lassen. Bytes als Base64URL ohne Padding kodieren (`+`→`-`, `/`→`_`, `=` entfernen). Token = `SHARE_TOKEN_PREFIX_DEFLATE` + Base64URL bzw. `SHARE_TOKEN_PREFIX_PLAIN` + Base64URL. Link = aktuelle Origin + Pfad + `SHARE_HASH_PREFIX` + Token; Token-Länge ≤ `SHARE_TOKEN_MAX_LENGTH`. Fehler werden als `{ ok: false }` zurückgegeben.
3. **Dekodierung:** Token nach Präfix `z`/`j` und Base64URL-Zeichen prüfen, Gesamtlänge ≤ `SHARE_TOKEN_MAX_LENGTH`. Base64URL dekodieren. Bei `z`: `DecompressionStream('deflate-raw')` streamend lesen und abbrechen, sobald die Ausgabe `SHARE_JSON_MAX_BYTES` überschreitet. Bei `j`: Rohbytes auf `SHARE_JSON_MAX_BYTES` prüfen. UTF-8 dekodieren, JSON parsen (Fehler abfangen), strikt validieren: Objekt, `v === SHARE_VERSION` (mit booleschem `d`) oder `v === SHARE_LEGACY_VERSION` (ohne `d`, wird als `removeDrawn: false` gelesen), `t` kanonisch 1–`TITLE_MAX_LENGTH` Codepunkte, `e` Array mit 0–`MAX_ENTRIES` Einträgen; jeder Eintrag ein Array `[label, weight, colorIndex]` mit kanonischer, eindeutiger (case-insensitiv) Bezeichnung 1–`LABEL_MAX_LENGTH` Codepunkte, ganzzahligem `weight` ∈ [`WEIGHT_MIN`,`WEIGHT_MAX`] und ganzzahligem `colorIndex` ∈ [0, `COLOR_PALETTE.length - 1`]. Für jeden Eintrag eine ID über die injizierte ID-Fabrik erzeugen und auf Muster/Eindeutigkeit prüfen; Ergebnis `{ version: STORAGE_VERSION, title, entries, history: [], removeDrawn }`. Jeder Fehler liefert `{ ok: false }` ohne Exception.
4. **Grenzen:** Die Dekodierung ist rein clientseitig, begrenzt Eingabe- und Ausgabegröße und gibt niemals Rohinhalt in Hinweisen oder Konsole aus.

### 8.9 Gezogene Werte entnehmen

1. `updateRemoveDrawn(state, enabled)` prüft `typeof enabled === 'boolean'`; bei ungültigem oder unverändertem Wert wird derselbe Zustand zurückgegeben, sonst `{ ...state, removeDrawn: enabled }` ohne Änderung an `entries` oder `history`.
2. Nach einer Drehung erstellt `recordSpinResult(state, winnerId, { id, at })` zuerst den Verlaufseintrag über `addHistory` (Momentaufnahme aus dem noch vorhandenen Gewinner). Schlägt die Verlaufsvalidierung fehl, bleibt der Zustand unverändert.
3. Ist `state.removeDrawn === true` und `entries.length > 1`, wird der Gewinner anschließend aus `entries` gefiltert; die Reihenfolge der übrigen Einträge bleibt erhalten. Bei `entries.length <= 1` wird nichts entfernt. Der letzte Wert bleibt also immer bestehen.
4. `history` bleibt für die laufende Sitzung erhalten und wird nie persistiert; die Entfernung des Gewinners ist Teil derselben Zustandsänderung und wird sofort gespeichert.

## 9. Technische Rahmenbedingungen

### 9.1 Stack und Auslieferung

- HTML5, CSS3, JavaScript ES2022 als native ES-Module. Kein Framework, kein TypeScript, kein Bundler, kein Transpiler, keine Laufzeitabhängigkeiten.
- Die Seite muss über HTTP(S) ausgeliefert werden (z. B. static Hosting oder lokaler Entwicklungsserver); ein direkter Aufruf per `file://` ist nicht unterstützt, weil Browser ES-Module dort einschränken.
- `package.json` enthält nur Metadaten und Skripte (`"type": "module"`, `npm start`, `npm test`), keine `dependencies`/`devDependencies`. Node ≥ 20 wird nur für Tests benötigt.
- Das Rad wird als inline SVG mit `document.createElementNS` aufgebaut, nicht als Canvas und nicht über HTML-Strings.

### 9.2 Zielstruktur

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

Abhängigkeitsrichtung: `constants` ← alle Module; `state`, `random`, `wheel-math`, `share`, `storage` sind DOM-frei; `share` darf Validierungsfunktionen aus `state` nutzen, alle übrigen nutzen untereinander nur `constants`; `wheel-view` nutzt `wheel-math` und `constants`; nur `app.js` kennt alle Module und das DOM. Kein Modul importiert `app.js`.

### 9.3 Sicherheit und Datenschutz

- Content-Security-Policy als `<meta http-equiv="Content-Security-Policy">` vor allen Ressourcen im `<head>`:

  ```
  default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'
  ```

- Keine Inline-Skripte, keine Inline-Style-Attribute, keine `on*`-Attribute, kein `eval`, kein `new Function`. Das dynamische Rad-`transform` ist ein SVG-Präsentationsattribut.
- Nutzereingaben und Daten aus `localStorage` sind nicht vertrauenswürdig. Sie werden validiert und ausschließlich über `textContent`, `setAttribute` mit geprüften Werten oder DOM-Eigenschaften verwendet. `innerHTML`, `outerHTML`, `insertAdjacentHTML` und `document.write` sind mit Nutzerdaten verboten.
- Keine Netzwerkanfragen zur Laufzeit (außer dem Laden der eigenen statischen Dateien), keine externen Schriften, Bibliotheken, Bilder oder APIs. Keine Cookies, keine Telemetrie, keine Tracker, keine Secrets im Repository.
- Keine Ausgabe von Nutzereingaben in Konsole, URL oder Fehlermeldungen. Fehlermeldungen an Nutzer sind generisch und deutschsprachig. Ausnahme ist der ausdrücklich per Share-Button erzeugte, kodierte Teilen-Link im URL-Hash (nur Titel, Einträge und Einstellung, keine IDs/kein Verlauf); er wird nicht an den Server übertragen (Hash), vor der Verwendung strikt validiert und nie roh in Hinweisen oder Konsole ausgegeben.

### 9.4 Kompatibilität und Performance

- Zielbrowser: aktuelle Evergreen-Browser (Chrome, Edge, Firefox, Safari) sowie iOS Safari und Android Chrome, jeweils die letzten zwei Hauptversionen. Kein Internet Explorer.
- 24 Einträge sind der Lastfall: Rendern und Zustandsänderungen sollen ohne wahrnehmbare Verzögerung erfolgen; die Animation soll 60 fps erreichen.
- Beim Bearbeiten von Bezeichnung oder Gewicht werden nur Rad, Zusammenfassung und Anteilsanzeige aktualisiert; die Liste wird nicht vollständig neu aufgebaut, damit das fokussierte Eingabefeld stabil bleibt.
- Bei strukturellen Listenänderungen (Hinzufügen, Mehrfachlöschen, Löschen, Verschieben) darf neu gerendert werden; der Fokus wird anschließend gezielt gemäß 5.4 wiederhergestellt. Das Umschalten eines Löschkandidaten aktualisiert nur die betroffene Zeile, damit der Fokus erhalten bleibt.
- Alle Event-Listener werden genau einmal registriert (Delegation oder gezieltes Binden); es entstehen keine Listener- oder Timer-Lecks.

## 10. Abnahmekriterien

| ID | Szenario | Erwartetes Verhalten |
| --- | --- | --- |
| AC-01 | Erststart ohne Speicherstand | Vier Demo-Einträge (Pizza, Sushi, Burger, Salat), Gewicht 1, Farben `coral`, `amber`, `teal`, `sky`; alle eingeklappt; vier gleich große Segmente; Verlauf leer; Zustand gespeichert. |
| AC-02 | „Eintrag hinzufügen“ | Eintrag „Eintrag 1“ (oder nächste freie Nummer) wird angehängt, ausgeklappt, ins Sichtfeld gescrollt; Bezeichnungsfeld fokussiert und markiert; Rad zeigt fünf Segmente. |
| AC-03 | Eintrag ein-/ausklappen | Toggle wechselt `aria-expanded` und `hidden`; eingeklappt sind keine Formularfelder fokussierbar; nach Neuladen sind alle Einträge eingeklappt. |
| AC-04 | Ungültige Bezeichnung | Leeres Feld, zu lange Bezeichnung (über 40 Codepunkte) oder Duplikat (auch andere Groß-/Kleinschreibung) wird nicht übernommen; `aria-invalid="true"` und passende Meldung; bei Blur wird der letzte gültige Wert wiederhergestellt. |
| AC-05 | Gewicht ändern | Gültige ganze Zahl 1–100 aktualisiert Segmentwinkel und Anteile sofort; „1,5“, „0“, „101“ oder leer werden nicht übernommen und bei Blur zurückgesetzt. Anteile werden mit höchstens einer Nachkommastelle und Dezimalkomma angezeigt. |
| AC-06 | Farbe | Radio-Auswahl ändert Farbe von Segment, Farbpunkt und Zusammenfassung sofort; ein neuer Eintrag erhält eine Farbe nach Abschnitt 8.1, die sich von beiden zyklischen Nachbarn unterscheidet. |
| AC-07 | Umsortieren | „Nach oben“/„Nach unten“ ändert Listen- und Radreihenfolge sofort; Buttons sind am Rand deaktiviert; Fokus bleibt gemäß 5.4 beim verschobenen Eintrag. |
| AC-08 | Löschen | Eintrag verschwindet aus Liste und Rad; Verlauf bleibt; Fokus gemäß 5.4; bei < 2 Einträgen ist die Rotation 0. |
| AC-09 | Grenzen und Leerzustände | Bei 0 Einträgen Platzhalter und deaktiviertes Drehen; bei 1 Eintrag Vollkreis und deaktiviertes Drehen; bei 24 Einträgen ist Hinzufügen deaktiviert und ein Hinweis sichtbar. Eine gespeicherte leere Liste bleibt nach Neuladen leer. |
| AC-10 | Drehung | Bei ≥ 2 Einträgen startet „Drehen“ die Animation; nach Abschluss zeigt der Zeiger auf das zuvor gezogene Gewinnersegment; Ergebnis „Gewonnen: …“, Hervorhebung, Ansage und Verlaufseintrag stimmen mit dem Gewinner überein. |
| AC-11 | Gewichtete Zufallsauswahl | Mit injizierter Zufallsfunktion wird jeder Wert `r ∈ [0, W-1]` genau dem erwarteten Eintrag gemäß kumulativer Gewichte zugeordnet; `randomInt` verwirft Werte oberhalb der Rejection-Grenze. |
| AC-12 | Sperre während der Drehung | Während der aktiven Drehung sind Listenänderungen wirkungslos, „Drehen“ ist `aria-disabled="true"`, das Rad `aria-busy="true"`, der Fokus bleibt auf „Drehen“; die Ansage erfolgt erst nach Abschluss und genau einmal. |
| AC-13 | Verlauf | 21 Ziehungen ergeben 20 Verlaufseinträge, neueste zuerst; Umbenennen, Umfärben oder Löschen eines Eintrags verändert alte Einträge nicht; „Verlauf leeren“ leert sofort; der Verlauf wird nicht gespeichert und startet nach Neuladen leer. |
| AC-14 | Persistenz | Einträge, Farben, Gewichte, Reihenfolge und Einstellung bleiben nach Neuladen erhalten; Verlauf, Rotation, Klappzustand und aktuelles Ergebnis nicht; fehlender Schlüssel erzeugt Demo-Daten, vorhandener leerer Zustand nicht; im `localStorage`-Wert ist kein `history`-Feld enthalten. |
| AC-15 | Speicherfehler | Ungültiges JSON/Schema/Version: Rohwert wird nach Möglichkeit gesichert, Demo-Zustand geladen, Hinweis sichtbar. Nicht verfügbarer oder voller Speicher: App bleibt bedienbar, Hinweis erscheint einmal, keine unbehandelte Exception. |
| AC-16 | Reduzierte Bewegung | Bei `prefers-reduced-motion: reduce` wird keine Animationsschleife gestartet; Ergebnis, Hervorhebung, Ansage und Verlauf erscheinen unmittelbar nach Auslösen. |
| AC-17 | Tastatur und Screenreader | Alle Bedienelemente sind in DOM-Reihenfolge per Tab erreichbar; Radios nutzen Pfeiltasten; Fokus ist sichtbar; Fehlermeldungen sind verknüpft; wiederholte identische Gewinner werden erneut angesagt; das SVG hat eine vollständige Beschreibung. |
| AC-18 | Sicherheit, Netzwerk, Layout | Keine CSP-Verstöße, keine Konsolenfehler, keine Netzwerkanfragen außer den eigenen Dateien; kein `innerHTML` mit Nutzerdaten; bei 320 px, 375 px, 900 px und 1440 px kein horizontales Scrollen und keine überlappenden Bedienelemente. |
| AC-19 | Werteliste einfügen | Eine gemischte Liste aus Zeilenumbrüchen, Kommas, Semikolons und Tabs (mit Leerraum und leeren Teilen) wird in Reihenfolge angehängt: Gewicht 1, automatische Farben nach 8.1, alle neu eingeklappt, Textfeld geleert, Fokus auf dem Toggle des ersten neuen Eintrags, Ergebnis gelöscht, Verlauf unverändert, sofort gespeichert. |
| AC-20 | Werteliste ungültig/gesperrt | Leere Eingabe, zu viele Werte, zu lange Werte sowie Duplikate (bestehend oder innerhalb der Liste) werden atomar abgelehnt: Liste unverändert, Entwurf bleibt, `aria-invalid="true"` und verknüpfte Meldung. Während der Drehung und bei 24 Einträgen sind Textfeld und Button deaktiviert und die Übernahme wird im Handler abgewiesen. |
| AC-21 | Löschmodus | Erster Klick auf „Einträge löschen“ klappt alle Einträge ein, markiert alle als Löschkandidaten mit rotem Punkt (`aria-pressed="true"`), zeigt den Hinweis, deaktiviert Hinzufügen/Werteliste und setzt den Button auf `aria-pressed="true"`. Klicken auf eine Zeile entfernt den Punkt und setzt `aria-pressed="false"`; erneutes Klicken auf dieselbe Zeile stellt den Kandidatenstatus wieder her. |
| AC-22 | Mehrfachlöschung | Zweiter Klick löscht genau die markierten Kandidaten in einem Schritt; nicht markierte Einträge behalten Reihenfolge, IDs, Gewicht und Farbe; Verlauf bleibt, Ergebnis wird gelöscht, Rotation bei < 2 Einträgen 0, sofort gespeichert. Modus endet, Fokus auf erstem verbleibenden Toggle bzw. „Eintrag hinzufügen“. Ohne Kandidaten wird nichts gelöscht und der Fokus bleibt auf „Einträge löschen“. Während der Drehung sind Button und Kandidaten-Zeilen deaktiviert und die Handler weisen Änderungen ab; nach Neuladen ist kein Löschmodus aktiv. |
| AC-23 | Titel bearbeiten | Bleistift-Button neben dem Titel öffnet den Editor mit fokussiertem, markiertem Feld (`aria-expanded="true"`); gültige Eingabe aktualisiert Überschrift, Dokumenttitel, Radbeschreibung und Speicherung live, ohne Liste/Rad neu zu rendern oder Ergebnis/Verlauf zu löschen. Leer/zu lang zeigt `aria-invalid` und verknüpfte Meldung; Enter/Escape/Blur setzen ungültige Entwürfe zurück, schließen den Editor und führen den Fokus zurück zum Bleistift bzw. beim Blur zum neuen Fokusziel. |
| AC-24 | Teilen-Link erzeugen | Share-Button kodiert Titel, Einträge und Einstellung „Gezogene Werte entnehmen“ (ohne IDs/Verlauf/Ergebnis/Rotation) kompakt in `#rad=…`, kopiert den Link in die Zwischenablage und meldet „Link in die Zwischenablage kopiert.“. Bei Clipboard-Fehler erscheint die Fehlermeldung und ein fokussiertes, markiertes, schreibgeschütztes Kopierfeld mit dem Link; Doppelklicks erzeugen keine parallelen Vorgänge. |
| AC-25 | Teilen-Link laden/ungültig | Öffnen eines gültigen Links übernimmt Titel, Reihenfolge, Bezeichnungen, Gewichte, Farben und die Einstellung „Gezogene Werte entnehmen“ mit frischen IDs und leerem Verlauf, klappt alle Einträge ein, setzt Rotation/Ergebnis/Löschmodus zurück, speichert sofort und entfernt den Hash per `replaceState`; eine geteilte leere Liste bleibt leer; ein v1-Link ohne Einstellung lädt mit „Gezogene Werte entnehmen“ aus. Ein manipulierter/ungültiger/zu großer Token wird verworfen, der Hash entfernt, ein generischer Hinweis gezeigt und der lokale Stand geladen; andere Hashes bleiben unberührt. |
| AC-26 | Speicher-Migration v1/v2→v3 | Ein gültiger v2-Stand unter `rota.state.v2` wird mit `removeDrawn: false` und leerem Verlauf nach `rota.state.v3` migriert und gespeichert; ein gültiger v1-Stand unter `rota.state.v1` wird mit Titel „Glücksrad“, `removeDrawn: false` und leerem Verlauf nach v3 migriert; alte Schlüssel bleiben unverändert. Ein ungültiger v1-, v2- oder v3-Stand wird nach Backup unter `rota.state.v3.backup.<timestamp>` mit Demo-Daten ersetzt und gemeldet. |
| AC-27 | Gezogene Werte entnehmen | Der Konfigurationsknopf klappt das Panel mit der Checkbox „Gezogene Werte entnehmen“ ein/aus (`aria-expanded` synchron, Escape schließt und fokussiert den Button). Umschalten speichert sofort, löscht weder Ergebnis noch Verlauf und überlebt Neuladen sowie Teilen-Link. Während einer Drehung ist die Checkbox deaktiviert und der Handler weist Änderungen ab. |
| AC-28 | Entfernen nach Drehung | Bei aktiver Einstellung wird der Gewinner nach Abschluss der Drehung aus Liste und Rad entfernt, während Ergebnisbanner und Verlaufseintrag erhalten bleiben; die übrigen Einträge behalten Reihenfolge, Werte und Farben; bei 2 Einträgen bleibt genau 1 Eintrag übrig, der bei weiteren Drehungen nicht entfernt wird und „Drehen“ deaktiviert; Fokus bleibt auf „Drehen“, Speicherung erfolgt sofort. Bei deaktivierter Einstellung bleibt der Gewinner erhalten. |

## 11. Teststrategie

- **Unit-Tests (Node, `node --test`, keine Abhängigkeiten):** alle DOM-freien Module.
  - `state`: Label-Kanonisierung und -Validierung (leer, Whitespace, 40/41 Codepunkte, Emoji, Duplikate mit Groß-/Kleinschreibung), Titel-Kanonisierung/-Validierung und `updateTitle` (leer, 40/41 Codepunkte, Emoji, unverändert, Verlauf/Ergebnis bleiben), Einstellung „Gezogene Werte entnehmen“ (`updateRemoveDrawn` inkl. Typ/Idempotenz/Immutabilität), `recordSpinResult` (Einstellung aus/an, Entfernung des Gewinners, Verlauf bleibt, letzter Wert bleibt, ungültige Eingaben), Gewichtsgrenzen und -typen, maximale Eintragszahl, Standardbezeichnung, Unveränderlichkeit, Reihenfolge, Verlaufskapazität und Momentaufnahmen, Löschen/Ändern ohne Verlaufsänderung; Werteliste (Trennzeichen, Kanonisierung, leere Teile, Atomarität, Kapazität, Duplikate bestehend/intern, sequenzielle Farbvergabe, ID-Fehler); Mehrfachlöschung (Kandidatenauswahl, Reihenfolge, Verlauf, leere/ungültige Eingaben, Immutabilität).
  - `random`: Rejection Sampling mit injizierten Rohwerten und Grenzwerten, `pickWeighted` für alle `r` bei unterschiedlichen Gewichten, Fehler bei leerer Liste/nicht-positivem Maximum, ID-Fallback.
  - `wheel-math`: Segmentgrenzen und Summe 360, Start bei 12 Uhr, Vollkreis-Sonderfall, Drehplan für beliebige `R0` (auch negativ/größer als 360), Zielwinkel liegt für alle erlaubten `f` im Gewinnersegment, `R1 > R0`, mindestens 5 volle Umdrehungen, Normalisierung, Easing-Endpunkte.
  - `storage`: Roundtrip mit Titel und `removeDrawn` ohne gespeicherten Verlauf, fehlender Schlüssel, gültige leere Liste, v2→v3- und v1→v3-Migration (gültig, ungültig, alter Verlauf wird verworfen, alte Schlüssel bleiben erhalten), ungültiges JSON, falsche Version, fehlende/ungültige Felder inkl. Titel und `removeDrawn`, ignoriertes `history`-Feld in v3, strikte v2-/v1-Verlaufsvalidierung, unbekannte Farbe, doppelte IDs/Bezeichnungen, zu lange Listen, Backup-Aufruf, Backup-Fehler, `getItem`-/`setItem`-Ausnahmen.
  - `share`: Encode/Decode-Roundtrip für Titel, Einstellung und Einträge (inkl. Unicode/Emoji, 0, 1 und 24 Einträge, Gewichte, Palettenindizes, Fallback ohne `CompressionStream`), Legacy-v1-Token ohne Einstellung, Hash-Token-Präfixe, zu lange Tokens, ungültiges Base64URL, Dekompressionsfehler, Größenüberschreitung (komprimiert und unkomprimiert), ungültiges JSON/Schema/Version, nicht-kanonische/zu lange/doppelte Bezeichnungen, ungültige Gewichte/Farbindizes/Einstellung, ID-Fehler, leere Eingaben und Unveränderlichkeit.
- **Browser-Prüfung (manuell, sofern kein Browser-Automationstool ausdrücklich beauftragt wurde):** Abnahmekriterien AC-01 bis AC-28 in aktuellen Browsern, Tastaturbedienung, Emulation von `prefers-reduced-motion`, Viewports 320/375/900/1440 px, Speicherfehler sowie v2-/v1-Migration (z. B. Speicher in den DevTools blockieren, beschädigten Wert setzen, `rota.state.v2`/`rota.state.v1` anlegen), Teilen-Link in neuem Tab/Inkognito sowie mit manipuliertem Hash, Clipboard-Fehlerfall, Netzwerk-Tab und CSP-Konsole.
- **Statische Prüfung:** Suche nach verbotenen APIs (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `Math.random`, `console.log`) im Produktivcode; CSP-Meta-Tag vorhanden; keine externen URLs in `index.html`, `styles.css` oder `src/`.
- Tests, die Zufall oder Zeit benötigen, sind deterministisch (injizierte Funktionen, feste Zeitpunkte) und dürfen nicht flaky sein.
