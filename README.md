# TMOS sys db Explorer

**Web-UI zum Lesen, Bewerten, Ändern und Exportieren der BigDB-Variablen (`sys db`) einer F5 BIG-IP – als iApps-LX-Paket direkt auf dem Gerät.**

> **For lab / debug use only.** Community tool – not an F5 product and not supported by F5.
> Authored by **Markus Jupe**.

![Variables view](docs/screenshot-variables.png)

| | |
|---|---|
| Version | 1.0.0 |
| Paket | `f5-sysdb-explorer-1.0.0-1.noarch.rpm` |
| Typ | iApps LX / iControl LX Extension (Presentation + Node.js Worker) |
| Oberfläche | Englisch, eingebettet in die BIG-IP-GUI (iApps › Application Services › Applications LX) |
| Authentifizierung | bestehende Session der BIG-IP-GUI (kein eigener Login) |

---

## Inhalt

1. [Funktionen](#funktionen)
2. [Architektur](#architektur)
3. [Voraussetzungen](#voraussetzungen)
4. [Installation](#installation)
5. [Update und Deinstallation](#update-und-deinstallation)
6. [Bedienung](#bedienung)
7. [Export-Formate](#export-formate)
8. [Knowledge Base](#knowledge-base)
9. [Sicherheit](#sicherheit)
10. [Troubleshooting](#troubleshooting)
11. [Build aus dem Quellcode](#build-aus-dem-quellcode)
12. [Projektstruktur](#projektstruktur)
13. [Changelog](#changelog)
14. [Haftungsausschluss](#haftungsausschluss)

---

## Funktionen

- **Live-Ansicht aller `sys db`-Variablen** über iControl REST (`GET /mgmt/tm/sys/db`) inklusive `defaultValue`, `valueRange` und `scfConfig`
- **Suche und Filter:** Freitext (Name, Wert, Beschreibung), Präfix (z. B. `tm`, `ui`, `restjavad`), „non-default only“, „documented only“
- **Knowledge Base (Englisch)** für ausgewählte Variablen: Description, Best Practice, Risiko (low/medium/high), Restart-Hinweis, verwandte Variablen
- **Kontrollierte Änderungen:**
  - Validierung gegen `valueRange` (Integer min/max, Enum-Auswahl, String)
  - Staging mit Diff (alt → neu), Übernahme nur im *Write Mode* und nach Bestätigung
  - Generierung von tmsh-Apply-, Verify- und Rollback-Befehlen sowie eines Change Records (Markdown)
- **Audit-Log:** Jede angewendete Änderung wird vom Worker in `/var/log/restnoded/restnoded.log` protokolliert (User, Variable, alt, neu, Zeit)
- **Export** der Einstellungen als JSON, CSV, tmsh-Skript oder Markdown-Report, wahlweise mit KB-Inhalten, Metadaten und maskierten Werten
- **Import** von Exporten (`GET /mgmt/tm/sys/db`-JSON, eigener JSON-Export, `tmsh list sys db all-properties`) für Offline-Analysen; Schreiben ist dort gesperrt
- **Integration in die BIG-IP-GUI:** Eintrag unter Applications LX, Farbschema der Configuration utility, Button „Open in new tab“
- Hostname und TMOS-Version werden angezeigt und in Exporte übernommen

## Architektur

```
Browser (BIG-IP GUI-Session)
   │  same origin, Session-Cookie
   ▼
https://<bigip>/iapps/f5-sysdb-explorer/index.html      ← Presentation (statisches HTML/CSS/JS)
   │
   ├── GET    /mgmt/tm/sys/db                            ← Variablen lesen
   ├── PATCH  /mgmt/tm/sys/db/<name>  {"value": "..."}   ← Variable ändern (Rolle des Users)
   ├── GET    /mgmt/tm/sys/global-settings, /sys/version ← Hostname, Version
   └── /mgmt/shared/sysdb-explorer                       ← eigener iControl LX Worker
          GET    Status / Registrierung
          POST   Audit-Eintrag → restnoded.log
          DELETE Applications-LX-Eintrag entfernen
```

- Der Worker **ändert selbst keine Konfiguration.** Alle Änderungen laufen über die Standard-REST-API mit der Session und Rolle des angemeldeten Users.
- Beim Start registriert der Worker einen iApps-LX-Block „TMOS sys db Explorer“ (noop-Processor), damit die UI unter *Applications LX* erscheint.

## Voraussetzungen

- BIG-IP mit iControl LX / iApps LX (restnoded)
- Admin-Zugang (Bash/SSH) für die Installation per CLI oder Zugriff auf *Package Management LX* in der GUI
- Rolle mit Lesezugriff für die Anzeige, Administrator für Änderungen

Getestet vom Autor im Lab. Die Kompatibilität mit weiteren TMOS-Versionen ist vor dem Einsatz zu prüfen.

## Installation

### Variante A – GUI

1. Menü einmalig freischalten (Bash auf der BIG-IP):
   ```bash
   touch /var/config/rest/iapps/enable
   ```
2. **iApps › Package Management LX › Import** → RPM auswählen → **Upload**
3. Nach ca. 10 Sekunden erscheint **iApps › Application Services › Applications LX › TMOS sys db Explorer**

### Variante B – CLI (empfohlen)

```bash
# 1. RPM auf die BIG-IP kopieren
scp f5-sysdb-explorer-1.0.0-1.noarch.rpm root@<bigip>:/var/config/rest/downloads/

# 2. Auf der BIG-IP installieren (curl fragt nach dem Passwort)
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"INSTALL","packageFilePath":"/var/config/rest/downloads/f5-sysdb-explorer-1.0.0-1.noarch.rpm"}'

# 3. Status prüfen (id aus der Antwort) – erwartet: "status": "FINISHED"
curl -sku admin https://localhost/mgmt/shared/iapp/package-management-tasks/<id>

# 4. Worker und Applications-LX-Registrierung prüfen
curl -sku admin https://localhost/mgmt/shared/sysdb-explorer
```

> Hinweis: Auf neueren TMOS-Versionen sendet `restcurl` ohne `-u` keine Authentifizierung mehr (401). Daher `curl -u` gegen `localhost` verwenden.

Aufruf: GUI → *Applications LX* → **TMOS sys db Explorer**, oder direkt `https://<bigip>/iapps/f5-sysdb-explorer/index.html`.

## Update und Deinstallation

**Update:** alte Version deinstallieren, neue installieren, Seite mit Strg+F5 neu laden. Der Applications-LX-Eintrag bleibt erhalten und wird nicht doppelt angelegt.

```bash
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"UNINSTALL","packageName":"<installierte Version, z. B. f5-sysdb-explorer-0.3.0-1.noarch>"}'
```

**Deinstallation:**

```bash
# 1. Applications-LX-Eintrag entfernen
curl -sku admin -X DELETE https://localhost/mgmt/shared/sysdb-explorer

# 2. Paket entfernen
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"UNINSTALL","packageName":"f5-sysdb-explorer-1.0.0-1.noarch"}'
```

**HA:** Das Paket wird nicht per Config Sync verteilt. Auf jedem Peer separat installieren.

## Bedienung

### Variables

| Element | Funktion |
|---|---|
| Filterfeld, Präfix | Suche über Name, Wert und KB-Text |
| non-default only | nur Variablen mit `value ≠ defaultValue` |
| documented only | nur Variablen mit KB-Eintrag |
| Tabelle | Klick auf eine Spalte sortiert, Klick auf eine Zeile öffnet die Details |
| Details | Werte, Wertebereich, KB-Beschreibung, Best Practice, Risiko, Restart, verwandte Variablen |
| Stage / Default / Unstage | Änderung vormerken, Default-Wert einsetzen, Vormerkung verwerfen |
| write mode | aktiviert „Apply to device“ (nur mit Live-Daten) |
| tmsh / rollback | Apply-, Verify- und Rollback-Befehle für die vorgemerkten Änderungen |
| Change record | Markdown-Vorlage für den Change-Prozess (Checkliste: Freigabe, UCS, Wartungsfenster, HA) |
| Reload from device | Daten neu laden (verwirft vorgemerkte Änderungen nach Rückfrage) |
| Import | Export-Datei oder tmsh-Ausgabe offline analysieren |
| Open in new tab | nur in der GUI eingebettet sichtbar; öffnet die Seite als eigene Seite |

**Empfohlener Ablauf für Änderungen:** UCS-Backup erstellen → Änderung vormerken → Change Record und Rollback exportieren → Freigabe → *write mode* → *Apply to device* → Restart-Hinweis der KB beachten → mit `tmsh list sys db <name> all-properties` prüfen.

## Export-Formate

![Export view](docs/screenshot-export.png)

| Format | Datei | Inhalt | Einsatz |
|---|---|---|---|
| JSON | `sysdb_<host>_<datum>.json` | `items[]` im REST-Format, optional `meta` und `kb` | Archiv, Vergleich, Re-Import |
| CSV | `.csv` (UTF-8 mit BOM, Semikolon) | eine Zeile pro Variable, optional KB-Spalten | Excel, Auswertung |
| tmsh | `.sh` | `tmsh modify sys db …` für alle Nicht-Default-Werte, kommentiert | Baseline, Dokumentation |
| Markdown | `.md` | Metadaten, Nicht-Default-Tabelle mit Best Practice, Gesamtliste | Bericht, Wiki |

Optionen:
- **Scope:** alle Variablen, aktueller Filter, nur Nicht-Default-Werte, nur dokumentierte Variablen
- **Include KB** und **Include metadata** (Host, Version, Zeitstempel, Autor, Hinweis)
- **Mask values:** Werte von Variablen, deren Name auf ein Regex passt, werden durch `********` ersetzt (Standard: `password|secret|key|token|community`)
- CSV-Zellen werden gegen Formel-Injection geschützt (führende `=`, `+`, `@`, `-` …)

> tmsh-Skripte sind für Review und Baselining gedacht. Werte sind gerätespezifisch, deshalb jede Zeile prüfen, bevor sie auf einem anderen System ausgeführt wird.

## Knowledge Base

Kuratierte Einträge (Status **draft**) für 21 Variablen:

`ui.advisory.enabled`, `ui.advisory.text`, `ui.advisory.color`, `ui.system.preferences.recordsperscreen`, `bigpipe.displayservicenames`, `setup.run`, `dhclient.mgmt`, `systemauth.disablerootlogin`, `systemauth.primaryadminuser`, `config.auditing`, `liveinstall.saveconfig`, `liveinstall.moveconfig`, `tm.rejectunmatched`, `tm.maxrejectrate`, `connection.vlankeyed`, `tm.tcpsegmentationoffload`, `provision.extramb`, `restjavad.useextramb`, `icrd.timeout`, `restjavad.timeout`, `restnoded.timeout`

- Die Inhalte sind Entwürfe ohne Gewähr. Vor jeder Entscheidung gegen die F5-K-Artikel und Manuals der eingesetzten TMOS-Version prüfen.
- Default-Werte stammen immer live vom Gerät (`defaultValue`) und sind nicht in der KB hinterlegt.
- Variablen ohne Eintrag gelten als *undocumented*: nur mit F5-Dokumentation oder nach Rücksprache mit dem F5 Support ändern.
- Erweiterung: Objekt `KB` in `src/presentation/index.html`.

## Sicherheit

| Thema | Umsetzung |
|---|---|
| Authentifizierung | ausschließlich bestehende GUI-Session (same origin); keine Passwörter oder Tokens in der Seite |
| Autorisierung | Rechte ergeben sich aus der BIG-IP-Rolle des Users; 401 und 403 werden klar angezeigt |
| Schreibschutz | Standard read-only; Schreiben nur im *write mode*, mit doppelter Bestätigung und nur mit Live-Daten |
| Nachvollziehbarkeit | Audit-Eintrag pro Änderung im restnoded-Log; Change Record und Rollback-Export |
| Eingabevalidierung | Wertebereich clientseitig; Worker prüft Variablennamen und begrenzt Feldlängen |
| Exporte | Maskierungsoption, Schutz gegen CSV-Injection, Hinweis auf Datenklassifizierung |
| Code auf der Control Plane | kein F5-supporteter Code: Code-Review und Lab-Test vor jedem Einsatz |

Relevante Prüfpunkte, z. B. ISO/IEC 27001:2022 A.8.9 (Configuration management), A.8.15 (Logging), A.8.32 (Change management).

## Troubleshooting

| Symptom | Ursache / Lösung |
|---|---|
| `401 … no user authentication header` bei `restcurl` | `curl -sku admin https://localhost/mgmt/...` verwenden |
| Paket nicht unter *Applications LX* | ca. 10 s warten; `GET /mgmt/shared/sysdb-explorer` → `applicationsLx.error` prüfen; Log: `grep sysdb-explorer /var/log/restnoded/restnoded.log` |
| Roter Hinweis „Not authenticated“ | GUI-Session abgelaufen → in der Configuration utility neu anmelden → *Reload from device* |
| „Not authorized“ (403) | Rolle des Users erlaubt die Aktion nicht |
| Zeichensalat (`â€º`) | in v0.2.1 behoben (Seite ist reines ASCII); Browser-Cache leeren (Strg+F5) |
| Seite scrollt endlos im GUI-Frame | in v0.2.2 behoben; Strg+F5 |
| Paket nach Upgrade oder UCS-Restore weg | bekanntes Verhalten (Bug ID 726872): Paket neu installieren |
| Änderung wirkt nicht | KB-Hinweis *restart* beachten (z. B. `bigstart restart restjavad`) – nur im Wartungsfenster |

## Build aus dem Quellcode

Voraussetzung: `rpmbuild` (Linux).

```bash
./build.sh
# Ergebnis: dist/f5-sysdb-explorer-1.0.0-1.noarch.rpm und dist/SHA256SUMS
```

Das RPM wird mit gzip-Payload gebaut, damit auch ältere rpm-Versionen auf TMOS es lesen können. Die Dateien landen unter `/var/config/rest/iapps/f5-sysdb-explorer/` mit Eigentümer `restnoded`.

## Projektstruktur

```
f5-sysdb-explorer/
├── src/
│   ├── presentation/index.html          # UI (HTML/CSS/JS eingebettet, reines ASCII)
│   └── nodejs/sysdbExplorerWorker.js    # iControl LX Worker
├── docs/                                # Screenshots (Testdaten)
├── f5-sysdb-explorer.spec               # RPM-Spec
├── build.sh                             # Build-Skript
└── README.md
```

## Changelog

| Version | Änderungen |
|---|---|
| **1.0.0** | Erstes Release; Hinweis „For lab / debug use only“ |
| 0.3.0 | Demo-Modus entfernt; Nutzung der bestehenden GUI-Session statt eigenem Login; Meldungen für 401/403; „Reload from device“; Info-Feld mit Autor; Autor und Hinweis in Exporten |
| 0.2.2 | Fix für endloses Scrollen im Applications-LX-iFrame (keine `vh`-Höhen); Dialoge oben positioniert; „Open in new tab“ |
| 0.2.1 | Zeichensatz-Fix: Seite als reines ASCII (HTML-Entities, JS-Escapes) |
| 0.2.0 | Export (JSON/CSV/tmsh/Markdown); Farbschema der BIG-IP-GUI; Registrierung unter Applications LX; Anzeige von Host und Version |
| 0.1.0 | Erste Version: Anzeige, Filter, KB, Staging, Apply per REST, Audit-Worker, Import |

## Haftungsausschluss

Dieses Projekt ist ein privates Community-Tool und steht in keiner Verbindung zu F5, Inc. F5, BIG-IP, TMOS und iControl sind Marken von F5, Inc. Nutzung auf eigene Verantwortung, ausschließlich für Lab- und Debug-Zwecke. Die Knowledge-Base-Inhalte ersetzen weder die offizielle F5-Dokumentation noch den F5 Support.

**Lizenz:** noch nicht festgelegt.

---

Authored by **Markus Jupe**
