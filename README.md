# TMOS sys db Explorer – iApps LX Paket (v0.1.0)

## Inhalt

| Pfad im RPM | Zweck |
|---|---|
| `/var/config/rest/iapps/f5-sysdb-explorer/presentation/index.html` | Web-UI (CSS/JS eingebettet) |
| `/var/config/rest/iapps/f5-sysdb-explorer/nodejs/sysdbExplorerWorker.js` | iControl LX Worker `/mgmt/shared/sysdb-explorer` (nur Audit-Logging, ändert nichts) |

## Funktionen der UI

- Modi: Demo (fiktive Daten), Import (REST-JSON oder `tmsh list sys db all-properties`), Live (gleiche Origin auf der BIG-IP)
- Suche, Präfix-Filter, „non-default only“, „documented only“
- Knowledge Base (EN) mit Description, Best Practice, Risk, Restart, Related – Status **draft**
- Validierung gegen `valueRange`, Staging, Export von tmsh-Apply/Verify/Rollback und Change-Record (Markdown)
- Write-Mode nur im Live-Modus, mit doppelter Bestätigung; Schreiben per `PATCH /mgmt/tm/sys/db/<name>` mit dem Token des angemeldeten Users
- Token nur im Speicher, Logout löscht Token per `DELETE /mgmt/shared/authz/tokens/<token>`

## Build

```bash
./build.sh          # erzeugt dist/f5-sysdb-explorer-0.1.0-1.noarch.rpm + SHA256SUMS
```

## Installation (Lab zuerst)

GUI: *iApps › Package Management LX › Import*. Falls das Menü fehlt, einmalig auf der BIG-IP:

```bash
touch /var/config/rest/iapps/enable
```

REST (Datei nach `/var/config/rest/downloads/` hochladen, dann installieren):

```bash
F=f5-sysdb-explorer-0.1.0-1.noarch.rpm
LEN=$(stat -c%s "$F")
curl -sku "$USER" -H "Content-Type: application/octet-stream" \
  -H "Content-Range: 0-$((LEN-1))/$LEN" --data-binary @"$F" \
  https://<bigip>/mgmt/shared/file-transfer/uploads/$F

curl -sku "$USER" -H "Content-Type: application/json" \
  -d "{\"operation\":\"INSTALL\",\"packageFilePath\":\"/var/config/rest/downloads/$F\"}" \
  https://<bigip>/mgmt/shared/iapp/package-management-tasks
```

Prüfen:

```bash
curl -sku "$USER" https://<bigip>/mgmt/shared/sysdb-explorer        # Worker
tail -f /var/log/restnoded/restnoded.log | grep sysdb-explorer      # Audit
```

UI aufrufen (**Annahme, im Lab verifizieren**): `https://<bigip>/iapps/f5-sysdb-explorer/index.html`

## Deinstallation

```bash
curl -sku "$USER" -H "Content-Type: application/json" \
  -d '{"operation":"UNINSTALL","packageName":"f5-sysdb-explorer-0.1.0-1.noarch"}' \
  https://<bigip>/mgmt/shared/iapp/package-management-tasks
```

## Hinweise / Restrisiken

- Kein F5-supporteter Code; Betrieb auf eigene Verantwortung, Code-Review vor Produktiveinsatz.
- Nach Upgrade/UCS-Restore Paket prüfen und ggf. neu installieren (bekanntes Verhalten: Bug ID 726872).
- Knowledge-Base-Einträge sind Entwürfe; vor Nutzung je Key gegen K-Artikel der Ziel-Version prüfen.
- Schreibrechte ergeben sich aus der Rolle des angemeldeten Users; für Lesezugriff reicht eine Rolle mit Lesezugriff auf `sys db` (prüfen).
- Restart-Bedarf und HA-Sync-Verhalten pro Variable prüfen.
