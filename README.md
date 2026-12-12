# TMOS sys db Explorer – iApps LX Paket (v1.0.0)

> **For lab / debug use only.** Community tool - not an F5 product and not supported by F5. Authored by Markus Jupe.

## 1.0.0

- Erstes Release (Stand von 0.3.0)
- Hinweis geaendert auf "For lab / debug use only"

## Neu in 0.3.0

- Demo-Modus entfernt; die Seite nutzt die bestehende BIG-IP-GUI-Session und laedt beim Oeffnen automatisch (kein eigener Login, kein Token)
- Klare Meldung bei fehlender/abgelaufener Session (401) oder fehlender Berechtigung (403)
- Button "Reload from device"; Import bleibt fuer Offline-Analysen (Schreiben dort deaktiviert)
- Info-Feld "For lab / debug use only" und "Authored by Markus Jupe" (auch in Exporten)

## Neu in 0.2.2

- Kein endloses Scrollen mehr im Applications-LX-iFrame (keine vh-Hoehen), Dialoge oben positioniert, Button "Open in new tab" im eingebetteten Modus

## Neu in 0.2.1

- Seite ist reines ASCII (HTML-Entities / JS-Escapes): korrekte Anzeige auch wenn die BIG-IP ohne charset=UTF-8 ausliefert

## Neu in 0.2.0

- **Export** (Tab „Export“): JSON (re-importierbar), CSV (Excel, Semikolon, mit Schutz gegen Formel-Injection), tmsh-Skript der Nicht-Default-Werte (Baseline), Markdown-Report
  - Scope: alle Variablen, aktueller Filter, nur Nicht-Default-Werte, nur dokumentierte Variablen
  - Optionen: KB-Inhalte, Metadaten (Hostname, Version, Zeitstempel), Maskierung von Werten per Regex
- **Look & Feel** an die BIG-IP-GUI angepasst (Farben, Breadcrumb-Leiste, Sub-Tabs)
- **Eintrag unter Applications LX**: Der Worker registriert beim Start einen iApps-LX-Block „TMOS sys db Explorer“ (noop-Processor, verlinkt nur auf die UI)
- Hostname und Version werden im Live-Modus angezeigt und in Exporte übernommen

## Inhalt

| Pfad im RPM | Zweck |
|---|---|
| `/var/config/rest/iapps/f5-sysdb-explorer/presentation/index.html` | Web-UI (CSS/JS eingebettet) |
| `/var/config/rest/iapps/f5-sysdb-explorer/nodejs/sysdbExplorerWorker.js` | Worker `/mgmt/shared/sysdb-explorer`: GET = Status, POST = Audit-Log, DELETE = Applications-LX-Eintrag entfernen |

## Build

```bash
./build.sh   # dist/f5-sysdb-explorer-1.0.0-1.noarch.rpm + SHA256SUMS
```

## Update auf 1.0.0 (auf der BIG-IP, bash)

```bash
# 1. alte Version entfernen
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"UNINSTALL","packageName":"<installierte-version, z. B. f5-sysdb-explorer-0.2.0-1.noarch>"}'

# 2. neue Version nach /var/config/rest/downloads/ kopieren (scp) und installieren
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"INSTALL","packageFilePath":"/var/config/rest/downloads/f5-sysdb-explorer-1.0.0-1.noarch.rpm"}'

# 3. Status (id aus Antwort) und Registrierung prüfen (nach ca. 10 s)
curl -sku admin https://localhost/mgmt/shared/iapp/package-management-tasks/<id>
curl -sku admin https://localhost/mgmt/shared/sysdb-explorer
```

Die GET-Antwort enthält `applicationsLx.blockId` (registriert) oder `applicationsLx.error` (Grund des Fehlschlags).
Log: `grep sysdb-explorer /var/log/restnoded/restnoded.log`

## Deinstallation

```bash
# zuerst Applications-LX-Eintrag entfernen
curl -sku admin -X DELETE https://localhost/mgmt/shared/sysdb-explorer
# dann Paket entfernen
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"UNINSTALL","packageName":"f5-sysdb-explorer-1.0.0-1.noarch"}'
```

## Hinweise / Restrisiken

- Kein F5-supporteter Code; Code-Review und Test im Lab vor Produktiveinsatz.
- Block-Registrierung nutzt die interne iApps-LX-API (`/mgmt/shared/iapp/blocks`, noop-Processor) – Verhalten je TMOS-Version prüfen (getestet: noch nicht auf 21.1).
- Nach Upgrade/UCS-Restore Paket prüfen und ggf. neu installieren (Bug ID 726872).
- Exporte enthalten Konfigurationsinformationen – entsprechend der Datenklassifizierung ablegen.
- KB-Einträge sind Entwürfe; vor Nutzung je Key gegen K-Artikel der Zielversion prüfen.
- Restart-Bedarf und HA-Sync-Verhalten pro Variable prüfen; Paket je HA-Peer separat installieren.
