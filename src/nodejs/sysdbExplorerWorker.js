/*
 * TMOS sys db Explorer - iControl LX worker
 *
 * Endpoint: /mgmt/shared/sysdb-explorer
 *   GET  -> package info (used by the UI to detect the extension)
 *   POST -> audit entry {name, oldValue, newValue, ts}; written to the
 *           restnoded log (/var/log/restnoded/restnoded.log)
 *
 * The worker does NOT change any configuration itself. sys db changes are
 * made by the UI through the standard iControl REST endpoint
 * /mgmt/tm/sys/db/<name> with the caller's own token/role.
 */
"use strict";

var VERSION = "0.1.0";
var MAX_LEN = 1024;

function SysdbExplorerWorker() {
    this.state = {};
}

SysdbExplorerWorker.prototype.WORKER_URI_PATH = "shared/sysdb-explorer";
SysdbExplorerWorker.prototype.isPublic = true;

SysdbExplorerWorker.prototype.onStart = function (success) {
    this.logger.info("[sysdb-explorer] worker started, version " + VERSION);
    success();
};

SysdbExplorerWorker.prototype.onGet = function (restOperation) {
    restOperation.setBody({
        name: "sysdb-explorer",
        version: VERSION,
        audit: true
    });
    this.completeRestOperation(restOperation);
};

function clean(v) {
    if (v === undefined || v === null) { return ""; }
    return String(v).replace(/[\r\n\t]/g, " ").substring(0, MAX_LEN);
}

SysdbExplorerWorker.prototype.onPost = function (restOperation) {
    var body = restOperation.getBody() || {};
    var name = clean(body.name);

    if (!/^[A-Za-z0-9._\-]{1,200}$/.test(name)) {
        restOperation.setStatusCode(400);
        restOperation.setBody({ code: 400, message: "invalid variable name" });
        this.completeRestOperation(restOperation);
        return;
    }

    var user = "unknown";
    try {
        if (restOperation.getAuthUsername) { user = restOperation.getAuthUsername() || user; }
        else if (restOperation.remoteSender) { user = restOperation.remoteSender; }
    } catch (e) { /* ignore */ }

    var entry = {
        ts: new Date().toISOString(),
        user: clean(user),
        name: name,
        oldValue: clean(body.oldValue),
        newValue: clean(body.newValue)
    };

    this.logger.info("[sysdb-explorer][AUDIT] " + JSON.stringify(entry));

    restOperation.setBody({ code: 200, logged: entry });
    this.completeRestOperation(restOperation);
};

module.exports = SysdbExplorerWorker;
