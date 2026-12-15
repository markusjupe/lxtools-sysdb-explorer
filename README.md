# lxtools sys db Explorer

**Web UI to read, evaluate, change and export the BigDB variables (`sys db`) of an F5 BIG-IP – as an iApps LX package installed directly on the device.**

> **For lab / debug use only.** Community tool – not an F5 product and not supported by F5.
> **Important: do not change sys db variables without F5 Support.** Many of these variables are internal or undocumented, and a wrong value can affect traffic, stability or supportability of the system. Use sys db Explorer first of all to look, search and document. Change a value only when F5 Support or an F5 K-article for your TMOS version tells you to, in a lab first, with an approved change, a current UCS backup and a rollback plan.

## About

lxtools sys db Explorer is a web UI that runs on the BIG-IP itself. It shows every `sys db` variable with its current value, default, valid range and a short explanation, and lets you stage, review and apply changes, or export the settings as JSON, CSV, tmsh or Markdown.

- **Runs on:** BIG-IP 21.1 and 17.5.1 as an iApps LX package, opened from *Applications LX*
- **Uses:** the existing GUI session of an administrator. No separate login, no stored credentials
- Community project, not an F5 product and not supported by F5

![Variables view](docs/lxtools_sys_db_explorer_iAppsLX_Variables.png)

| | |
|---|---|
| Version | 1.0.4 |
| Package | `lxtools-sysdb-explorer-1.0.4-1.noarch.rpm` |
| Type | iApps LX / iControl LX extension (presentation + Node.js worker) |
| User interface | English, embedded in the BIG-IP GUI (iApps › Application Services › Applications LX) |
| Authentication | existing session of the BIG-IP GUI (no separate login) |

---

## Contents

1. [Features](#features)
2. [Requirements](#requirements)
3. [Installation](#installation)
4. [Update and uninstall](#update-and-uninstall)
5. [Usage](#usage)
6. [Export formats](#export-formats)
7. [Knowledge base](#knowledge-base)
8. [Security](#security)
9. [Troubleshooting](#troubleshooting)
10. [Build from source](#build-from-source)
11. [Project structure](#project-structure)
12. [Disclaimer](#disclaimer)

---

## Features

- **Live view of all `sys db` variables** via iControl REST (`GET /mgmt/tm/sys/db`), including `defaultValue`, `valueRange` and `scfConfig`
- **Search and filter:** free text (name, value, description), prefix (e.g. `tm`, `ui`, `restjavad`), "non-default only", "documented only"
- **Knowledge base (English)** for selected variables: description, best practice, risk (low/medium/high), restart hint, related variables
- **Controlled changes:**
  - Validation against `valueRange` (integer min/max, enum selection, string)
  - Staging with diff (old → new); applied only in *write mode* and after confirmation
  - Generation of tmsh apply, verify and rollback commands, plus a change record (Markdown)
- **Audit log:** every applied change is logged by the worker to `/var/log/restnoded/restnoded.log` (user, variable, old value, new value, time)
- **Export** of settings as JSON, CSV, tmsh script or Markdown report, optionally with KB content, metadata and masked values
- **Import** of exports (`GET /mgmt/tm/sys/db` JSON, this tool's JSON export, `tmsh list sys db all-properties`) for offline analysis; writing is disabled there
- **Integration into the BIG-IP GUI:** entry under Applications LX, color scheme of the Configuration utility, "Open in new tab" button
- Hostname and TMOS version are displayed and included in exports

## Requirements

- BIG-IP with iControl LX / iApps LX (restnoded)
- Admin access (Bash/SSH) for installation via CLI, or access to *Package Management LX* in the GUI
- An administrator login (BIG-IP *Administrator* role) is required

Tested by the author in a lab on TMOS 21.1.0.4 and 17.5.1. Compatibility with other TMOS versions must be verified before use.

## Installation

### Option A – GUI

1. Enable the menu once (Bash on the BIG-IP):
   ```bash
   touch /var/config/rest/iapps/enable
   ```
2. **iApps › Package Management LX › Import** → select the RPM → **Upload**
3. After about 10 seconds, **iApps › Application Services › Applications LX › LXTools sys db explorer** appears

### Option B – CLI (recommended)

```bash
# 1. Copy the RPM to the BIG-IP
scp lxtools-sysdb-explorer-1.0.4-1.noarch.rpm root@<bigip>:/var/config/rest/downloads/

# 2. Install on the BIG-IP (curl prompts for the password)
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"INSTALL","packageFilePath":"/var/config/rest/downloads/lxtools-sysdb-explorer-1.0.4-1.noarch.rpm"}'

# 3. Check the status (id from the response) – expected: "status": "FINISHED"
curl -sku admin https://localhost/mgmt/shared/iapp/package-management-tasks/<id>

# 4. Check the worker and the Applications LX registration
curl -sku admin https://localhost/mgmt/shared/lxtools-sysdb-explorer
```

> Note: on newer TMOS versions, `restcurl` without `-u` sends no authentication (401). Therefore use `curl -u` against `localhost`.

Open it via GUI → *Applications LX* → **LXTools sys db explorer**, or directly at `https://<bigip>/iapps/lxtools-sysdb-explorer/index.html`.

## Update and uninstall

**Update:** uninstall the installed version, install the new RPM, and reload the page with Ctrl+F5.

The worker reuses an existing *LXTools sys db explorer* entry only if its page link matches the installed version. An entry left by an older version is not reused, and a new one is created next to it. Such an older entry is in state `BOUND`, which the API cannot remove (see [Troubleshooting](#troubleshooting)).

```bash
# 1. Remove the Applications LX entry (may return 500 "state BOUND" for entries from older versions; continue anyway)
curl -sku admin -X DELETE https://localhost/mgmt/shared/lxtools-sysdb-explorer

# 2. Uninstall the installed version (use the name shown by installed-packages, e.g. lxtools-sysdb-explorer-1.0.3-1.noarch)
curl -sku admin -H "Content-Type: application/json" -X POST \
  https://localhost/mgmt/shared/iapp/package-management-tasks \
  -d '{"operation":"UNINSTALL","packageName":"<installed version>"}'

# 3. Install the new RPM (see Installation, Option B, step 2)
```

**Uninstall:** the same as steps 1 and 2 above, with `lxtools-sysdb-explorer-1.0.4-1.noarch` as the package name.

**HA:** the package is not distributed by config sync. Install it separately on each peer.

## Usage

### Variables

| Element | Function |
|---|---|
| Filter field, prefix | search over name, value and KB text |
| non-default only | only variables with `value ≠ defaultValue` |
| documented only | only variables with a KB entry |
| Table | click a column header to sort, click a row to open the details |
| Details | values, value range, KB description, best practice, risk, restart, related variables |
| Stage / Default / Unstage | stage a change, set the default value, discard a staged change |
| write mode | enables "Apply to device" (only with live data). While changes are staged and write mode is off, a hint below the buttons says so |
| tmsh / rollback | apply, verify and rollback commands for the staged changes |
| Change record | Markdown template for the change process (checklist: approval, UCS, maintenance window, HA) |
| Reload from device | reload data (discards staged changes after confirmation) |
| Import | analyze an export file or tmsh output offline |
| Open in new tab | only visible when embedded in the GUI; opens the page as its own page |
| Info | lab/debug notice and author |

**Recommended workflow for changes:** create a UCS backup → stage the change → export the change record and rollback → approval → *write mode* → *Apply to device* → observe the KB restart hint → verify with `tmsh list sys db <name> all-properties`.

## Export formats

![Export view](docs/lxtools_sys_db_explorer_iAppsLX_Export_Settings.png)

| Format | File | Content | Use |
|---|---|---|---|
| JSON | `sysdb_<host>_<date>.json` | `items[]` in REST format, optionally `meta` and `kb` | archive, comparison, re-import |
| CSV | `.csv` (UTF-8 with BOM, semicolon) | one row per variable, optionally KB columns | Excel, analysis |
| tmsh | `.sh` | `tmsh modify sys db …` for all non-default values, commented | baseline, documentation |
| Markdown | `.md` | metadata, non-default table with best practice, full list | report, wiki |

Options:
- **Scope:** all variables, current filter, non-default values only, documented variables only
- **Include KB** and **Include metadata** (host, version, timestamp, author, notice)
- **Mask values:** values of variables whose name matches a regex are replaced by `********` (default: `password|secret|key|token|community`)
- CSV cells are protected against formula injection (leading `=`, `+`, `@`, `-` …)

> tmsh scripts are intended for review and baselining. Values are device-specific, so check every line before running it on another system.

## Knowledge base

Curated entries (status **draft**) for 21 variables:

`ui.advisory.enabled`, `ui.advisory.text`, `ui.advisory.color`, `ui.system.preferences.recordsperscreen`, `bigpipe.displayservicenames`, `setup.run`, `dhclient.mgmt`, `systemauth.disablerootlogin`, `systemauth.primaryadminuser`, `config.auditing`, `liveinstall.saveconfig`, `liveinstall.moveconfig`, `tm.rejectunmatched`, `tm.maxrejectrate`, `connection.vlankeyed`, `tm.tcpsegmentationoffload`, `provision.extramb`, `restjavad.useextramb`, `icrd.timeout`, `restjavad.timeout`, `restnoded.timeout`

- The content is draft material without warranty. Check it against the F5 K-articles and manuals for the TMOS version in use before any decision.
- Default values always come live from the device (`defaultValue`) and are not stored in the KB.
- Variables without an entry are considered *undocumented*: change them only with F5 documentation or after consulting F5 Support.
- Extending it: the `KB` object in `src/presentation/index.html`.

## Security

| Topic | Implementation |
|---|---|
| Authentication | only the existing GUI session (same origin); no passwords or tokens in the page |
| Authorization | rights come from the user's BIG-IP role; 401 and 403 are shown clearly |
| Write protection | read-only by default; writing only in *write mode*, with double confirmation and only with live data |
| Traceability | audit entry per change in the restnoded log; change record and rollback export |
| Input validation | value range checked client-side; the worker checks variable names and limits field lengths |
| Exports | masking option, protection against CSV injection, notice on data classification |
| Code on the control plane | not F5-supported code: code review and lab testing before every use |

Relevant control references, e.g. ISO/IEC 27001:2022 A.8.9 (configuration management), A.8.15 (logging), A.8.32 (change management).

## Troubleshooting

| Symptom | Cause / solution |
|---|---|
| `401 … no user authentication header` with `restcurl` | use `curl -sku admin https://localhost/mgmt/...` |
| Two "LXTools sys db explorer" entries under *Applications LX*, one opens a missing page | the older entry is in state `BOUND` (check `GET /mgmt/shared/iapp/blocks`). The API cannot change or delete it and the worker does not touch it. Remove it on the device with root access, or ask F5 Support |
| `DELETE /mgmt/shared/lxtools-sysdb-explorer` returns 500 "state BOUND" | an entry created by an older version. Continue with the uninstall; the entry stays listed as described above |
| Package not shown under *Applications LX* | wait about 10 s; check `applicationsLx.error` in `GET /mgmt/shared/lxtools-sysdb-explorer`; log: `grep lxtools-sysdb-explorer /var/log/restnoded/restnoded.log` |
| Red notice "Not authenticated" | GUI session expired → log in again in the Configuration utility → *Reload from device* |
| "Not authorized" (403) | the user's role does not allow the action |
| Garbled characters (`â€º`) | fixed in v0.2.1 (page is pure ASCII); clear the browser cache (Ctrl+F5) |
| Page scrolls endlessly in the GUI frame | fixed in v0.2.2; Ctrl+F5 |
| Package gone after upgrade or UCS restore | known behavior (Bug ID 726872): reinstall the package |
| Change has no effect | observe the KB *restart* hint (e.g. `bigstart restart restjavad`) – only in a maintenance window |

## Build from source

Requirement: `rpmbuild` (Linux).

```bash
./build.sh
# Result: dist/lxtools-sysdb-explorer-1.0.4-1.noarch.rpm and dist/SHA256SUMS
```

The RPM is built with a gzip payload so that older rpm versions on TMOS can read it. The files are installed under `/var/config/rest/iapps/lxtools-sysdb-explorer/` owned by `restnoded`.

## Project structure

```
lxtools-sysdb-explorer/
├── src/
│   ├── presentation/index.html            # UI (HTML/CSS/JS embedded, pure ASCII)
│   └── nodejs/lxtools-sysdb-explorer-worker.js   # iControl LX worker
├── docs/                                  # screenshots from a lab device
├── lxtools-sysdb-explorer.spec            # RPM spec
├── build.sh                               # build script
└── README.md
```

## Disclaimer

This project is a private community tool and has no connection to F5, Inc. F5, BIG-IP, TMOS and iControl are trademarks of F5, Inc. Use at your own risk, exclusively for lab and debug purposes. The knowledge base content replaces neither the official F5 documentation nor F5 Support.

**License:** not yet determined.

---

Authored by **Markus Jupe**
